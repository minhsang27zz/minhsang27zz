import { readFile } from 'node:fs/promises';

export const here = (path) => new URL(path, import.meta.url);
export const readJSON = async (path) => JSON.parse(await readFile(here(path), 'utf8'));
export const iso = (date) => date.toISOString().slice(0, 10);
export const shift = (date, days) => iso(new Date(Date.parse(date) + days * 86400000));

// Only explicitly configured pins can sit outside the owner's public repository list.
export function selectProjects(config, data) {
  const owner = config.username.toLowerCase();
  const available = new Map();
  for (const project of data.projects ?? config.projects) {
    const name = project.name.toLowerCase();
    if (!/^[a-z0-9_.-]+$/.test(name) || name === '.' || name === '..') continue;
    if (project.url.toLowerCase() !== `https://github.com/${owner}/${name}`) continue;
    available.set(project.url.toLowerCase(), project);
  }
  const selected = [];
  for (const pinned of config.projects) {
    const key = pinned.url.toLowerCase();
    if (selected.some((entry) => entry.url.toLowerCase() === key)) continue;
    if (pinned.kind === 'team' || pinned.kind === 'private') {
      const match = /^https:\/\/github\.com\/([a-z0-9-]+)\/([a-z0-9_.-]+)$/.exec(key);
      if (!match || match[2] !== pinned.name.toLowerCase() || ['.', '..'].includes(match[2])) {
        throw Error('Project URL must be a GitHub repository matching its configured name.');
      }
      // Once GitHub lists this private pin as public, use its public metadata and label.
      if (pinned.kind === 'private' && data.projects && available.has(key)) {
        const published = available.get(key);
        selected.push({
          ...published,
          description: published.description || pinned.description,
          tags: published.tags?.length ? published.tags : pinned.tags,
        });
        available.delete(key);
        continue;
      }
      selected.push(pinned);
      available.delete(key);
      continue;
    }
    const repo = available.get(key);
    if (!repo) continue;
    selected.push({
      ...repo,
      description: pinned.description || repo.description,
      tags: pinned.tags ?? repo.tags,
    });
    available.delete(key);
  }
  const recent = [...available.values()].sort((a, b) => (b.pushedAt || '').localeCompare(a.pushedAt || ''));
  return [...selected, ...recent].slice(0, 4);
}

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

// Recognize only generated images referenced by this checkout's README.
export async function publishedCards() {
  let readme;
  try {
    readme = await readFile(here('../README.md'), 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return new Map();
    throw error;
  }
  const pattern =
    /srcset="\.\/profile\/(cards\/((?:header|about|stack|stats|languages|streak|projects|project-[1-4]|link-[1-4]|footer)-(?:dark|light))(?:-[a-f0-9]{12})?\.svg)(?:\?v=[a-f0-9]{12})?"/g;
  return new Map([...readme.matchAll(pattern)].map(([, path, key]) => [key, path]));
}

export async function loadData(username, previous) {
  try {
    const data = await readJSON('data/github.json');
    if (data.username !== username) throw Error('Re-run npm run fetch for the configured username.');
    return data;
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
  // A checkout contains the last published images but not the ignored API cache.
  // Keep those real charts during local edits when the owner hasn't changed.
  try {
    const paths = previous ?? (await publishedCards());
    const readCard = (key) => readFile(here(paths.get(key) ?? `cards/${key}.svg`), 'utf8');
    const header = await readCard('header-dark');
    if (!header.includes(`@${username} ·`)) return sampleData();
    const savedCards = new Map();
    for (const id of ['stats', 'languages', 'streak']) {
      for (const theme of ['dark', 'light']) {
        const key = `${id}-${theme}`;
        const xml = await readCard(key);
        if (xml.includes('Sample data')) return sampleData();
        savedCards.set(key, xml);
      }
    }
    return { savedCards };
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
