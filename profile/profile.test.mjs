import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import sharp from 'sharp';
import { dates, featured, languageGrid, publicCalendar, readJSON, root, streaks } from './model.mjs';

test('a public calendar requires exact daily counts, not approximations from shade', () => {
  const days = dates('2024-03-01', 2);
  const html = `
    <td data-date="2024-02-29" id="leap" data-level="4"></td>
    <tool-tip for="leap">12 contributions on February 29th.</tool-tip>
    <td data-date="2024-03-01" id="today" data-level="0"></td>
    <tool-tip for="today">No contributions on March 1st.</tool-tip>`;
  assert.deepEqual(publicCalendar(html, days), [{ date: days[0], count: 12 }, { date: days[1], count: 0 }]);
  assert.throws(() => publicCalendar(html.split('<tool-tip for="today"')[0], days), /2024-03-01/);
});

test('UTC streaks allow an empty today and outline the most recent longest run', () => {
  const days = [1, 2, 0, 4, 1, 0].map((count) => ({ count }));
  assert.deepEqual(streaks(days), { total: 8, longest: 2, current: 2, start: 3, finish: 4 });
  assert.equal(streaks([...days, { count: 0 }]).current, 0);
  assert.equal(streaks([{ count: 1 }, { count: 1 }]).current, 2);
  assert.equal(streaks([]).current, 0);
});

test('largest remainders allocate exactly 100 squares without altering raw shares', () => {
  const rows = languageGrid([{ name: 'C', bytes: 1 }, { name: 'A', bytes: 1 }, { name: 'B', bytes: 1 }]);
  assert.deepEqual(rows.map(({ name, cells }) => [name, cells]), [['A', 34], ['B', 33], ['C', 33]]);
  assert.equal(rows[0].value.toFixed(2), '33.33');
  assert.deepEqual(languageGrid([{ name: 'A', bytes: 0 }]), []);
});

test('featured entries require public evidence, dedupe variants, and use a real fallback', () => {
  const config = { login: 'Owner', featured: [{ name: 'A' }, { name: 'a-alt', group: 'a' }, { name: 'Private' }] };
  const snapshot = { repos: [{ name: 'A' }, { name: 'a-alt' }, { name: 'Other', description: 'From GitHub' }] };
  assert.deepEqual(featured(config, snapshot).map(({ name }) => name), ['A', 'Other']);
});

test('all generated SVGs render in both themes, and README/preview link the real files', async () => {
  const config = await readJSON('config.json'), snapshot = await readJSON('data/github.json');
  const projects = featured(config, snapshot);
  const fileNames = (await readdir(new URL('cards/', root))).filter((file) => file.endsWith('.svg'));
  assert.equal(fileNames.length, (7 + config.socials.length + projects.length) * 2);
  for (const file of fileNames) {
    const source = await readFile(new URL(`cards/${file}`, root), 'utf8');
    assert.match(source, /prefers-reduced-motion:no-preference/);
    assert.match(source, /12s;animation-iteration-count:infinite/);
    assert.match(source, /data:font\/woff2;base64,/);
    assert.doesNotMatch(source, /<script|<foreignObject|<image|\b(?:href|xlink:href)=/i);
    await sharp(Buffer.from(source)).resize({ width: 320 }).png().toBuffer();
    if (file.startsWith('hero-')) assert.equal([...source.matchAll(/class="portrait"/g)].length, 1600);
  }
  const readme = await readFile(new URL('../README.md', root), 'utf8');
  const preview = await readFile(new URL('preview.html', root), 'utf8');
  const readmeImages = [...new Set([...readme.matchAll(/(?:src|srcset)="\.\/profile\/cards\/([^"]+)"/g)].map(([, file]) => file))].sort();
  assert.deepEqual(readmeImages, fileNames.sort());
  assert.equal([...readme.matchAll(/<picture><source media="\(prefers-color-scheme: light\)" srcset="[^"]+"><source media="\(prefers-color-scheme: dark\)" srcset="[^"]+"><img src="[^"]+" alt="[^"]+" width="\d+"><\/picture>/g)].length, fileNames.length / 2);
  for (const project of projects) assert.ok(readme.includes(`<a href="${project.url}"><picture>`));
  for (const theme of ['auto', 'dark', 'light']) assert.match(preview, new RegExp(`section id="${theme}"`));
  if (snapshot.status === 'verified') {
    assert.deepEqual(snapshot.calendar.map(({ date }) => date), dates(snapshot.asOf));
    assert.equal(snapshot.repos.length, snapshot.metrics.repositories);
    assert.equal(snapshot.repos.reduce((sum, repo) => sum + repo.stars, 0), snapshot.metrics.stars);
    assert.ok(snapshot.languages.every(({ bytes }) => Number.isSafeInteger(bytes) && bytes > 0));
  }
});
