import { readFile } from 'node:fs/promises';

export const here = (path) => new URL(path, import.meta.url);
export const readJSON = async (path) => JSON.parse(await readFile(here(path), 'utf8'));
export const iso = (date) => date.toISOString().slice(0, 10);
export const shift = (date, days) => iso(new Date(Date.parse(date) + days * 86400000));

// A fixed example year keeps repeat builds byte-identical when no API data is available.
export function sampleData() {
  let state = 27;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const days = Array.from({ length: 365 }, (_, i) => {
    const active = (i >= 170 && i < 198) || i >= 357 || random() < 0.53 + 0.12 * Math.sin(i / 12);
    const count = active ? Math.floor(random() ** 2 * 13) + 1 : 0;
    return { date: shift('2025-01-01', i), count, level: count ? Math.min(4, Math.ceil(count / 3)) : 0 };
  });
  return {
    sample: true,
    days,
    commits: 847,
    prs: 56,
    issues: 31,
    stars: 72,
    repos: 18,
    followers: 42,
    languages: { Python: 42, JavaScript: 26, HTML: 15, CSS: 10, Shell: 7 },
  };
}

export async function loadData(username) {
  try {
    const data = await readJSON('data/github.json');
    if (data.username !== username) throw Error('Re-run npm run fetch for the configured username.');
    return data;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return sampleData();
  }
}

export function streaks(days) {
  let current = [],
    longest = [];
  days.forEach((day, i) => {
    // Today is still in progress, so a run ending yesterday can still continue.
    if (i && shift(days[i - 1].date, 1) !== day.date) current = [];
    if (day.count > 0) current.push(day.date);
    else if (i < days.length - 1) current = [];
    if (current.length > longest.length) longest = current.slice();
  });
  return { current, longest };
}

// Round using largest remainders so one colored tile always represents one percent.
export function percentages(languages) {
  let rows = Object.entries(languages)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'));
  if (rows.length > 5) rows = [...rows.slice(0, 4), ['Other', rows.slice(4).reduce((s, r) => s + r[1], 0)]];
  const total = rows.reduce((s, r) => s + r[1], 0);
  const result = rows.map(([name, size]) => ({
    name,
    percent: Math.floor((100 * size) / total),
    rest: (100 * size) % total,
  }));
  let left = 100 - result.reduce((sum, r) => sum + r.percent, 0);
  for (const row of [...result].sort((a, b) => b.rest - a.rest)) if (left-- > 0) row.percent++;
  return result.filter((r) => r.percent);
}
