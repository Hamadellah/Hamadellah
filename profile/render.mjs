import { copyFile, mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import * as cards from './cards.mjs';
import { featured, readJSON, root } from './model.mjs';

const { escape, themes } = cards;
const config = await readJSON('config.json');
const snapshot = await readJSON('data/github.json');
if (snapshot.login.toLowerCase() !== config.login.toLowerCase()) {
  throw new Error('Snapshot login does not match config.json; refresh before rendering');
}

const image = await readFile(new URL(config.portrait.file, root));
const rgb = await sharp(image).autoOrient().resize(40, 40, { fit: 'cover', position: 'centre' })
  .toColourspace('srgb').removeAlpha().raw().toBuffer();
const pixels = Array.from({ length: 1600 }, (_, i) => `#${rgb.subarray(i * 3, i * 3 + 3).toString('hex')}`);
const fontDir = new URL('../node_modules/@fontsource/jetbrains-mono/', root);
const fontFaces = await Promise.all([400, 700].map((weight) =>
  readFile(new URL(`files/jetbrains-mono-latin-${weight}-normal.woff2`, fontDir))));

const generated = new Set();
await mkdir(new URL('cards/', root), { recursive: true });

async function emit(id, create, url, forcedWidth) {
  if (!/^[a-z\d-]+$/.test(id)) throw new Error('Invalid generated card ID');
  const byTheme = Object.entries(themes).map(([theme, palette]) => [theme, palette, create(palette)]);
  const card = byTheme[0][2];
  const chars = [...new Set([...card.body.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)]
    .flatMap(([, label]) => [...label.replaceAll('&amp;', '&').replaceAll('&gt;', '>').replaceAll('&lt;', '<').replaceAll('&quot;', '"').replaceAll('&#39;', "'")]))].sort().join('');
  const fontCSS = (await Promise.all(fontFaces.map(async (font, i) => {
    const subset = await subsetFont(font, chars, { targetFormat: 'woff2' });
    return `@font-face{font-family:'JetBrains Mono';font-weight:${i === 0 ? 400 : 700};src:url(data:font/woff2;base64,${subset.toString('base64')}) format('woff2')}`;
  }))).join('\n');
  await Promise.all(byTheme.map(async ([theme, palette, themed]) => {
    const file = `${id}-${theme}.svg`;
    generated.add(file);
    await writeFile(new URL(`cards/${file}`, root), cards.svg(themed, palette, fontCSS));
  }));
  return { id, url, width: forcedWidth ?? card.width, alt: `${card.title}. ${card.desc}` };
}

function socialURL(value) {
  if (value === null) return null;
  if (/^mailto:[a-z\d.!#$%&'*+/=?^_`{|}~-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(value)) return value;
  const url = new URL(value);
  if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  throw new Error('Social URLs must be HTTPS or a plain mailto address');
}

function projectURL({ url, name }) {
  const parsed = new URL(url);
  if (parsed.origin !== 'https://github.com' || parsed.pathname.toLowerCase() !== `/${config.login}/${name}`.toLowerCase() ||
      parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error('Invalid public repository URL');
  return parsed.href;
}

const projects = featured(config, snapshot);
const [hero, stack, about, stats, calendar, languages, projectCards, socials, footer] = await Promise.all([
  emit('hero', (p) => cards.hero(config, pixels, p)),
  emit('stack', (p) => cards.stack(config, p)),
  emit('about', (p) => cards.about(config, p)),
  emit('stats', (p) => cards.stats(snapshot, p)),
  emit('calendar', (p) => cards.calendar(snapshot, p)),
  emit('languages', (p) => cards.languages(snapshot, p)),
  Promise.all(projects.map((project, i) => emit(`project-${i + 1}`, (p) => cards.project(project, i, p), projectURL(project)))),
  Promise.all(config.socials.map((social, i) => {
    const url = socialURL(social.url);
    return emit(`social-${i + 1}`, (p) => cards.social({ ...social, url }, i, p), url, 197);
  })),
  emit('footer', cards.footer)
]);

function picture(card, prefix, theme = 'auto') {
  const path = (variant) => `${prefix}cards/${card.id}-${variant}.svg`;
  const img = `<img src="${path(theme === 'auto' ? 'dark' : theme)}" alt="${escape(card.alt)}" width="${card.width}">`;
  const content = theme === 'auto' ? `<picture><source media="(prefers-color-scheme: light)" srcset="${path('light')}"><source media="(prefers-color-scheme: dark)" srcset="${path('dark')}">${img}</picture>` : img;
  return card.url ? `<a href="${escape(card.url)}">${content}</a>` : content;
}

const row = (items, prefix, theme) =>
  `<p align="center">${items.map((card) => picture(card, prefix, theme)).join('\n')}</p>`;
const featuredHeading = 'Featured projects';
const socialHeading = 'Find me online';
const divider = (title) => `## ${title}`;
const list = (items) => items.map((item) => `- ${escape(item)}`).join('\n');
const projectsEmpty = 'No public repositories have been verified for this snapshot.';
await writeFile(new URL('../README.md', root), `${row([hero], './profile/')}

${escape(config.bio)}

**Credentials:** ${escape(config.credentials.join(' · '))}<br>
**Interests:** ${escape(config.interests.join(' · '))}

${row([stack], './profile/')}

${row([about], './profile/')}

${row([stats], './profile/')}

${row([calendar], './profile/')}

${row([languages], './profile/')}

${divider(featuredHeading)}

${projectCards.length ? row(projectCards, './profile/') : projectsEmpty}

<details>
<summary>Earlier projects and additional skills</summary>

${list(config.earlierProjects.map(([name, description]) => `${name}: ${description}`))}

${list(config.additionalSkills)}

</details>

${divider(socialHeading)}

${row(socials, './profile/')}

${row([footer], './profile/')}

[How the dashboard is built and how to regenerate it locally](./profile/SETUP.md)
`);

const preview = (theme) => `<section id="${theme}" class="dashboard"><article class="markdown-body">
${row([hero], './', theme)}
<p>${escape(config.bio)}</p>
<p><strong>Credentials:</strong> ${escape(config.credentials.join(' · '))}<br>
<strong>Interests:</strong> ${escape(config.interests.join(' · '))}</p>
${[stack, about, stats, calendar, languages].map((card) => row([card], './', theme)).join('\n')}
<h2>${featuredHeading}</h2>
${projectCards.length ? row(projectCards, './', theme) : `<p>${projectsEmpty}</p>`}
<details><summary>Earlier projects and additional skills</summary><ul>
${[...config.earlierProjects.map(([name, description]) => `${name}: ${description}`), ...config.additionalSkills].map((item) => `<li>${escape(item)}</li>`).join('\n')}
</ul></details>
<h2>${socialHeading}</h2>
${row(socials, './', theme)}
${row([footer], './', theme)}
<p><a href="./SETUP.md">How the dashboard is built and how to regenerate it locally</a></p>
</article></section>`;
await writeFile(new URL('preview.html', root), `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(config.name)} | GitHub profile preview</title>
<style>
html{color-scheme:light dark}body{margin:0;background:Canvas;color:CanvasText;font:16px/1.5 -apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}
body:has(#dark:target){color-scheme:dark}body:has(#light:target){color-scheme:light}
nav{padding:12px 16px;border-bottom:1px solid GrayText;text-align:center;font-size:14px}nav a{margin-left:12px}
.dashboard{display:none}.dashboard:target,#auto{display:block}body:has(.dashboard:target) #auto:not(:target){display:none}
.markdown-body{max-width:896px;margin:16px auto;padding:clamp(12px,4vw,32px);border:1px solid GrayText;border-radius:6px;box-sizing:border-box}
.markdown-body p{margin:0 0 16px}.markdown-body img{max-width:100%;height:auto;vertical-align:middle;margin:0 0 5px}
.markdown-body h2{font-size:1.5em;border-bottom:1px solid GrayText;line-height:1.25;padding-bottom:.3em;margin:24px 0 16px}
.markdown-body details{margin:16px 0}.markdown-body summary{cursor:pointer}
</style>
<nav aria-label="Preview theme">GitHub README preview · <a href="#auto">System</a> <a href="#dark">Dark</a> <a href="#light">Light</a></nav>
<main>${['auto', 'dark', 'light'].map(preview).join('\n')}</main>
</html>
`);

await copyFile(new URL('LICENSE', fontDir), new URL('JETBRAINS-MONO-LICENSE.txt', root));
for (const file of await readdir(new URL('cards/', root))) {
  if (/^(?:hero|stack|about|stats|calendar|languages|footer|project-\d+|social-\d+)-(?:dark|light)\.svg$/.test(file) &&
      !generated.has(file)) await unlink(new URL(`cards/${file}`, root));
}
console.log(`Rendered ${generated.size} SVG cards, README.md and profile/preview.html.`);
