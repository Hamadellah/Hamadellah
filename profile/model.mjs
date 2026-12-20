import { readFile } from 'node:fs/promises';

export const root = new URL('./', import.meta.url);
export const readJSON = async (file) => JSON.parse(await readFile(new URL(file, root), 'utf8'));
export const DAY = 86_400_000;
export const utcDate = (ms) => new Date(ms).toISOString().slice(0, 10);
export const dates = (end, length = 365) =>
  Array.from({ length }, (_, i) => utcDate(Date.parse(end) - (length - 1 - i) * DAY));

export function publicCalendar(html, days) {
  const tooltips = new Map([...html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>\s*(No|[\d,]+) contributions? on [^<]+<\/tool-tip>/g)]
    .map(([, id, count]) => [id, count === 'No' ? 0 : Number(count.replaceAll(',', ''))]));
  const counts = new Map();
  for (const [tag] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = tag.match(/\bdata-date="([^"]+)"/)[1];
    const id = tag.match(/\sid="([^"]+)"/)?.[1];
    if (counts.has(date)) throw new Error(`Duplicate public calendar cell for ${date}`);
    counts.set(date, tooltips.get(id));
  }
  return days.map((date) => {
    const count = counts.get(date);
    if (!Number.isSafeInteger(count)) throw new Error(`Public calendar has no verified count for ${date}`);
    return { date, count };
  });
}

export function streaks(days) {
  let length = 0, longest = 0, start = 0, finish = -1, total = 0;
  for (const [i, day] of days.entries()) {
    total += day.count;
    length = day.count ? length + 1 : 0;
    if (length > 0 && length >= longest) {
      longest = length;
      start = i + 1 - length;
      finish = i;
    }
  }
  const current = days.at(-1)?.count ? length : days.slice(0, -1).reverse()
    .findIndex(({ count }) => !count);
  return { total, longest, start, finish, current: current === -1 ? Math.max(0, days.length - 1) : current };
}

export function languageGrid(languages) {
  const total = languages.reduce((sum, row) => sum + row.bytes, 0);
  if (!total) return [];
  const rows = languages.filter(({ bytes }) => bytes > 0).map((row) => {
    const value = row.bytes * 100 / total;
    return { ...row, value, cells: Math.floor(value) };
  }).sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en'));
  const unassigned = 100 - rows.reduce((sum, row) => sum + row.cells, 0);
  const byRemainder = [...rows].sort((a, b) => (b.value - b.cells) - (a.value - a.cells));
  for (const row of byRemainder.slice(0, unassigned)) row.cells++;
  return rows;
}

export function featured(config, snapshot) {
  const repos = new Map(snapshot.repos?.map((repo) => [repo.name.toLowerCase(), repo]));
  const selected = [], groups = new Set();
  for (const project of config.featured) {
    const key = project.name.toLowerCase(), group = project.group ?? key;
    if (!repos.has(key) || groups.has(group)) continue;
    selected.push({ ...repos.get(key), title: project.title, description: project.description, tags: project.tags });
    groups.add(group);
    if (selected.length === 4) return selected;
  }
  for (const repo of repos.values()) {
    if (repo.name.toLowerCase() === config.login.toLowerCase() || !repo.description ||
        selected.some(({ name }) => name === repo.name) ||
        config.featured.some(({ name }) => name.toLowerCase() === repo.name.toLowerCase())) continue;
    selected.push({ ...repo, title: repo.name, tags: [] });
    if (selected.length === 4) break;
  }
  return selected;
}
