import * as icons from 'simple-icons';
import { dates, languageGrid, streaks } from './model.mjs';

export const themes = {
  dark: { bg: '#140A0B', border: '#2E1A1C', ink: '#FBF3EC', sub: '#A98F8B', accent: '#E1141A', bright: '#FF5A5E', panel: '#211013', levels: ['#2E1A1C', '#651F2C', '#A32A42', '#DA3552', '#FF697D'] },
  light: { bg: '#FBF3EC', border: '#EAD3CC', ink: '#1E0B0C', sub: '#7A5E5A', accent: '#E1141A', bright: '#B4101C', panel: '#F5E4DD', levels: ['#EAD3CC', '#F2ABB4', '#E77689', '#CE3D58', '#A61232'] }
};
export const escape = (value) => String(value).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const number = (value) => value == null ? '—' : new Intl.NumberFormat('en').format(value);
const color = (value, fallback) => /^#[a-f\d]{6}$/i.test(value ?? '') ? value : fallback;
const rect = (x, y, w, h, fill, r = 0, extra = '') =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const line = (x1, y1, x2, y2, stroke, extra = '') =>
  `<path d="M${x1} ${y1}L${x2} ${y2}" fill="none" stroke="${stroke}" ${extra}/>`;
const text = (x, y, value, size, fill, extra = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${escape(value)}</text>`;
const wrap = (value, limit) => String(value).split(/\s+/).reduce((rows, word) => {
  if (!rows.length || rows.at(-1).length + word.length + 1 > limit) rows.push(word);
  else rows[rows.length - 1] += ` ${word}`;
  return rows;
}, []);
const block = (x, y, value, size, fill, limit, leading = size * 1.35) =>
  wrap(value, limit).map((row, i) => text(x, y + i * leading, row, size, fill)).join('');
const stage = (seed, style = 'square') => `class="${style}" style="--phase:${(seed % 100) / 100}"`;
const mix = (i) => ((Math.imul(i + 19, 2654435761) >>> 0) % 100);
const panel = (x, y, w, h, p, r = 10) => rect(x, y, w, h, p.panel, r, `stroke="${p.border}"`);
const marker = (x, y, p, i) => Array.from({ length: 5 }, (_, j) =>
  rect(x + j * 12, y, 8, 8, p.levels[(j + i) % 5], 2, stage(i * 11 + j * 8))).join('');
const head = (width, idx, label, title, p) =>
  text(29, 34, `${idx}  /  ${label}`, 12, p.sub, 'letter-spacing="1.4"') + marker(width - 92, 24, p, Number(idx)) +
  text(29, 69, title, 27, p.ink, 'class="strong"') + line(29, 86, width - 29, 86, p.border);

function icon(key, fallback, x, y, size, p) {
  const brand = key ? icons[key] : null;
  return brand?.path
    ? `<path d="${escape(brand.path)}" transform="translate(${x} ${y}) scale(${size / 24})" fill="${p.bright}"/>`
    : text(x + size / 2, y + size * .76, fallback, size * .64, p.bright, 'text-anchor="middle" class="strong"');
}

const letters = Object.fromEntries(Object.entries({
  O: '01110 11011 10001 10001 10001 11011 01110',
  T: '11111 11111 00100 00100 00100 00100 00100',
  H: '10001 10001 10001 11111 11111 10001 10001',
  M: '10001 11011 11111 10101 10001 10001 10001',
  A: '01110 11011 10001 11111 11111 10001 10001',
  N: '10001 11001 11001 10101 10011 10011 10001',
  E: '11111 10000 10000 11110 10000 10000 11111'
}).map(([letter, bits]) => [letter, bits.replaceAll(' ', '')]));

export function hero(config, pixels, p) {
  const { displayName, name, title, location } = config;
  const width = 840, height = 354;
  let dots = '', points = '', noise = '';
  pixels.forEach((hex, i) => {
    dots += rect(33 + i % 40 * 7, 39 + Math.floor(i / 40) * 7, 6.46, 6.46, hex, 1.25, stage(mix(i), 'portrait'));
  });
  const cell = Math.min(11, 448 / (displayName.length * 6 - 1));
  for (const [i, glyph] of [...displayName].entries()) {
    const bits = letters[glyph];
    if (!bits) continue;
    [...bits].forEach((active, j) => {
      const x = 356 + (i * 6 + j % 5) * cell, y = 102 + Math.floor(j / 5) * cell;
      if (active === '1') points += rect(x, y, cell - 1.45, cell - 1.45, p.levels[2 + mix(i * 71 + j) % 3], 2, stage(mix(i * 35 + j), 'letter'));
      else if (mix(i * 67 + j) < 52) noise += rect(x, y, cell - 1.45, cell - 1.45, p.levels[1 + mix(j) % 3], 2, stage(mix(i * 23 + j), 'noise'));
    });
  }
  return { width, height, title: `${name} — ${title}`, desc: `The portfolio portrait rebuilt as 1,600 squares. ${location}.`,
    body: panel(24, 30, 298, 298, p, 15) + dots + line(339, 39, 339, 316, p.border) +
      text(356, 63, 'PROFILE / 01', 14, p.sub, 'letter-spacing="2"') + marker(747, 50, p, 1) +
      text(356, 86, 'BUILDING IN PUBLIC', 13, p.bright, 'letter-spacing="2"') +
      (displayName.length && [...displayName].every((glyph) => letters[glyph]) ? points + noise :
        text(356, 170, displayName, Math.min(56, 700 / displayName.length), p.bright, 'class="strong"')) +
      text(356, 211, name, 26, p.ink, 'class="strong"') + block(356, 242, title, 19, p.ink, 39, 24) +
      line(356, 287, 806, 287, p.border) +
      rect(356, 307, 9, 9, p.bright, 2, stage(17)) + text(376, 317, location, 17, p.sub) +
      text(806, 317, '40 × 40', 13, p.sub, 'text-anchor="end"') };
}

export function stack(config, p) {
  const width = 840, columns = 9;
  let y = 111, body = head(width, '02', 'TOOLKIT', 'Technology stack', p);
  for (const [section, tools] of Object.entries(config.tech)) {
    body += text(29, y + 13, section.toUpperCase(), 13, p.bright, 'letter-spacing="1.4"');
    y += 27;
    tools.forEach(([label, key, fallback, second], i) => {
      const x = 29 + (i % columns) * 88, top = y + Math.floor(i / columns) * 88;
      body += panel(x, top, 78, 78, p) + rect(x + 7, top + 7, 28, 28, p.levels[0], 5) +
        `<g ${stage(mix(i + y), 'flip')}>${icon(key, fallback ?? label.slice(0, 3), x + 11, top + 11, 20, p)}` +
        (second ? icon(second, '', x + 42, top + 13, 16, p) : '') + '</g>' +
        block(x + 7, top + 53, label, 11, p.ink, 10, 13);
    });
    y += Math.ceil(tools.length / columns) * 88 + 10;
  }
  return { width, height: y + 12, title: 'Technology stack', desc: Object.entries(config.tech).map(([group, tools]) => `${group}: ${tools.map(([name]) => name).join(', ')}`).join('. '), body };
}

export function about(config, p) {
  const width = 840;
  let y = 149, body = head(width, '03', 'TERMINAL', 'About me', p);
  body += text(29, 115, '$ git log --oneline --graph', 17, p.bright) +
    text(811, 115, 'ILLUSTRATIVE HASHES', 12, p.sub, 'text-anchor="end"');
  config.log.forEach(([hash, message], i) => {
    const rows = wrap(message, 68), height = Math.max(36, rows.length * 23 + 18);
    if (i < config.log.length - 1) body += line(40, y - 4, 40, y + height, p.levels[2], 'stroke-width="2"');
    body += `<g ${stage(i * 16, 'terminal')}>` +
      rect(35, y - 10, 10, 10, i === 0 ? p.bright : p.levels[2], 2) +
      text(59, y, hash, 15, p.bright) + block(143, y, message, 16, p.ink, 68, 23) + '</g>';
    y += height;
  });
  return { width, height: y + 1, title: 'About me: illustrative Git log', desc: config.log.map(([, message]) => message).join(' '), body };
}

export function stats(snapshot, p) {
  const width = 840, height = 319, m = snapshot.metrics ?? {};
  const items = [['Public repos', m.repositories], ['Stars received', m.stars], ['Followers', m.followers],
    ['Commits', m.commits], ['Pull requests', m.pullRequests], ['Issues opened', m.issues]];
  const largest = Math.max(1, ...items.map(([, n]) => n ?? 0));
  let body = head(width, '04', 'COUNTERS', 'GitHub activity', p);
  items.forEach(([label, value], i) => {
    const x = 29 + i * 132;
    const count = value ? Math.max(1, Math.round(Math.log1p(value) / Math.log1p(largest) * 7)) : 0;
    body += panel(x, 103, 122, 141, p) + text(x + 12, 128, number(value), 22, p.ink, 'class="strong"') +
      text(x + 12, 229, label, 12, p.sub);
    for (let j = 0; j < 7; j++) {
      const y = 208 - j * 10;
      body += rect(x + 12, y, 98, 7, p.levels[0], 2);
      if (j < count) for (let k = 0; k < 10; k++) body += rect(x + 12 + k * 10, y, 7, 7,
        p.levels[2 + (j + k) % 3], 2, stage(j * 11 + k + i * 4, 'rise'));
    }
  });
  body += text(29, 272, snapshot.asOf ? `ACCESSIBLE PUBLIC REPOSITORIES, STARS AND FOLLOWERS / ${snapshot.asOf}` : 'PUBLIC METRICS UNAVAILABLE / NO VERIFIED SNAPSHOT', 13, p.sub) +
    text(29, 295, snapshot.asOf ? `COMMITS, PRs AND ISSUES / ${snapshot.from} TO ${snapshot.asOf} UTC / GITHUB-COUNTED` : 'Dash means unavailable, not zero.', 13, p.sub);
  return { width, height, title: 'GitHub activity counters', desc: items.map(([label, value]) => `${label}: ${number(value)}`).join('. '), body };
}

export function calendar(snapshot, p) {
  const width = 840, height = 331;
  const available = Boolean(snapshot.calendar);
  const days = snapshot.calendar ?? dates('2000-12-30').map((date) => ({ date, count: 0 }));
  const { total, longest, start, finish, current } = streaks(days);
  const base = new Date(days[0].date).getUTCDay(), x0 = 57, y0 = 132, pitch = 14;
  const counts = days.map(({ count }) => count).filter(Boolean).sort((a, b) => a - b);
  const level = (count) => !count ? 0 : 1 + [.25, .5, .75]
    .filter((q) => count > counts[Math.ceil(counts.length * q) - 1]).length;
  let body = head(width, '05', 'CALENDAR', 'A year of contributions', p);
  const months = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });
  for (const [i, { date, count }] of days.entries()) {
    const x = x0 + Math.floor((i + base) / 7) * pitch, y = y0 + (i + base) % 7 * pitch;
    if (available && date.endsWith('-01')) body += text(x, 119, months.format(new Date(date)), 11, p.sub);
    body += rect(x, y, 11, 11, p.levels[0], 2);
    if (count) body += rect(x, y, 11, 11, p.levels[level(count)], 2, stage(Math.floor(i / 4), 'square'));
    if (i >= start && i <= finish) body += rect(x + .5, y + .5, 10, 10, 'none', 2, `stroke="${p.ink}" stroke-opacity=".85" ${stage(Math.floor(i / 4))}`);
  }
  for (const [row, day] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) body += text(29, y0 + row * pitch + 9, day, 11, p.sub);
  const items = [['Contributions', total], ['Current streak', current], ['Longest streak', longest]];
  items.forEach(([label, value], i) => {
    const x = 29 + i * 264;
    body += text(x, 268, number(available ? value : null), 25, p.ink, 'class="strong"') +
      text(x + 73, 268, label + (i ? ' / days' : ''), 13, p.sub);
  });
  body += line(29, 287, 811, 287, p.border) +
    text(29, 309, available ? `${snapshot.from} → ${snapshot.asOf} UTC / OUTLINE: LONGEST STREAK` : 'PUBLIC CALENDAR UNAVAILABLE / GRID IS NOT ACTIVITY DATA', 12, p.sub) +
    text(656, 309, 'Less', 11, p.sub) + marker(690, 300, p, 0) + text(751, 309, 'More', 11, p.sub);
  return { width, height, title: 'Public GitHub contribution calendar', desc: available ?
    `${number(total)} contributions from ${snapshot.from} to ${snapshot.asOf}. Current streak: ${current} days. Longest: ${longest} days.` : 'Calendar data unavailable.', body };
}

export function languages(snapshot, p) {
  const rows = languageGrid(snapshot.languages ?? []);
  const width = 840, height = Math.max(386, 166 + Math.ceil(rows.length / 2) * 27);
  let body = head(width, '06', 'LANGUAGES', '100 squares of code', p), cell = 0;
  function square(fill, i) {
    return rect(29 + i % 10 * 22, 107 + Math.floor(i / 10) * 22, 18, 18, fill, 3, stage(mix(i), 'flip'));
  }
  for (const [i, row] of rows.entries()) {
    const fill = color(row.color, p.bright);
    for (let j = 0; j < row.cells; j++) body += square(fill, cell++);
    const x = 271 + i % 2 * 264, y = 125 + Math.floor(i / 2) * 27;
    body += rect(x, y - 12, 13, 13, fill, 3, `stroke="${p.sub}" stroke-opacity=".5"`) +
      text(x + 22, y, row.name, Math.min(14, 145 / (row.name.length * .6)), p.ink) +
      text(x + 250, y, `${row.value < .01 ? '<0.01' : row.value.toFixed(2)}% / ${row.cells}`, 12, p.sub, 'text-anchor="end"');
  }
  if (!rows.length) {
    for (let i = 0; i < 100; i++) body += square(p.levels[0], i);
    body += text(271, 128, snapshot.asOf ? 'No classified bytes in owned public repos.' : 'No verified language data.', 17, p.ink);
  }
  body += line(29, height - 50, 811, height - 50, p.border) +
    text(29, height - 28, 'OWNED PUBLIC REPOS / GITHUB LANGUAGE BYTES', 13, p.sub) +
    text(811, height - 28, 'LEGEND: RAW SHARE / ROUNDED CELLS', 12, p.sub, 'text-anchor="end"');
  return { width, height, title: 'Language mix across owned public repositories',
    desc: rows.length ? rows.map((row) => `${row.name}: ${row.value < .01 ? 'less than 0.01' : row.value.toFixed(2)}%`).join(', ') : 'No classified language data.', body };
}

export function project(repo, i, p) {
  const width = 405, accent = color(repo.primaryLanguage?.color, p.bright);
  const description = repo.description || 'Public repository on GitHub.';
  const tagsY = Math.max(197, 154 + (wrap(description, 42).length - 1) * 17);
  let body = head(width, `0${i + 1}`, 'PUBLIC REPOSITORY', repo.title, p);
  body += text(29, 112, repo.name, 13, p.sub) +
    text(376, 112, `★ ${number(repo.stars)}`, 15, p.ink, 'text-anchor="end"') +
    block(29, 137, description, 14, p.ink, 42, 17);
  const tags = [repo.primaryLanguage?.name ?? 'No primary language', ...repo.tags];
  let x = 29;
  for (const [j, tag] of tags.entries()) {
    const size = 12 + tag.length * 6;
    if (x + size > 376) break;
    body += `<g ${stage(j * 24, 'flip')}>${rect(x, tagsY, size, 19, p.levels[0], 4)}${text(x + 6, tagsY + 14, tag, 10, j === 0 ? p.ink : p.sub)}</g>`;
    x += size + 6;
  }
  body += rect(17, 100, 4, 16, accent, 2, stage(i * 14, 'rise'));
  return { width, height: tagsY + 30, title: repo.title,
    desc: `${description} Primary language: ${repo.primaryLanguage?.name ?? 'not classified'}. Stars: ${number(repo.stars)}.${repo.tags.length ? ` Tags: ${repo.tags.join(', ')}.` : ''}`, body };
}

export function social(item, i, p) {
  const width = 199, height = 100, active = Boolean(item.url);
  const body = panel(13, 15, 37, 37, p, 8) +
    `<g ${stage(i * 19 + 7, 'flip')}>${icon(item.icon, item.mark ?? item.label.slice(0, 2), 21, 23, 21, p)}</g>` +
    text(62, 38, item.label, 17, p.ink, 'class="strong"') +
    text(14, 78, active ? 'OPEN LINK ↗' : 'NOT CONFIGURED', 12, p.sub, 'letter-spacing=".6"') +
    rect(171, 69, 13, 13, active ? p.bright : p.levels[0], 3, stage(16 + 13 * i, 'square'));
  return { width, height, title: item.label, desc: active ? `Open ${item.label}` : `${item.label} is not configured`, body };
}

export function footer(p) {
  const width = 840, height = 129;
  let body = text(29, 35, '$ git push origin main', 18, p.ink) +
    text(811, 35, 'PROFILE / END', 12, p.sub, 'text-anchor="end"');
  for (let i = 0; i < 64; i++) {
    body += rect(29 + i * 12.3, 53, 9, 9, p.levels[0], 2) +
      rect(29 + i * 12.3, 53, 9, 9, p.levels[2 + i % 3], 2, stage(Math.floor(i * 1.5)));
  }
  body += `<g ${stage(54, 'terminal')}>${text(29, 101, '✓ Everything up-to-date.', 17, p.bright)}</g>` +
    rect(279, 86, 10, 17, p.bright, 2, 'class="cursor"');
  return { width, height, title: 'Terminal sign-off', desc: 'Decorative command: git push origin main. Everything up-to-date.', body };
}

export function svg(card, p, fontCSS) {
  const { width, height, title, desc, body } = card;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="title desc">
<title id="title">${escape(title)}</title>
<desc id="desc">${escape(desc)}</desc>
<style>
${fontCSS}
text{font-family:'JetBrains Mono',monospace}
.strong{font-weight:700}
.square,.portrait,.letter,.flip,.rise,.terminal,.noise,.cursor{transform-box:fill-box;transform-origin:center}
.noise{opacity:0}
@media (prefers-reduced-motion:no-preference){
  .square,.portrait,.letter,.flip,.rise,.terminal,.noise{animation-duration:12s;animation-iteration-count:infinite;animation-timing-function:linear;animation-fill-mode:backwards}
  .square,.portrait,.letter{animation-name:assemble}
  .flip{animation-name:flip}
  .rise{animation-name:rise}
  .terminal{animation-name:type}
  .noise{animation-name:scramble}
  .cursor{animation:blink 1.2s steps(1,end) infinite}
  .portrait{animation-delay:calc(-.5s + var(--phase,0)*.9s)}
  .letter,.square,.flip,.rise,.terminal{animation-delay:calc(-.55s + var(--phase,0)*1.5s)}
  .noise{animation-delay:calc(-.37s + var(--phase,0)*.31s)}
}
@keyframes assemble{0%,3%{opacity:0;transform:scale(.35)}17%,87%{opacity:1;transform:none}97%,100%{opacity:0;transform:scale(.5)}}
@keyframes flip{0%,4%{opacity:0;transform:scaleX(.08)}17%,87%{opacity:1;transform:none}98%,100%{opacity:0;transform:scaleX(.08)}}
@keyframes rise{0%,4%{opacity:0;transform:translateY(5px)}17%,87%{opacity:1;transform:none}98%,100%{opacity:0;transform:translateY(5px)}}
@keyframes type{0%,4%{opacity:0;clip-path:inset(0 100% 0 0)}19%,87%{opacity:1;clip-path:inset(0)}98%,100%{opacity:0;clip-path:inset(0 100% 0 0)}}
@keyframes scramble{0%,22%,94%,100%{opacity:0}5%,9%{opacity:.78}15%{opacity:.30}}
@keyframes blink{0%,100%{opacity:1}55%{opacity:.18}}
</style>
${rect(.5, .5, width - 1, height - 1, p.bg, 18, `stroke="${p.border}"`)}
${body}
</svg>
`;
}
