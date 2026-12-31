import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { collect, moreLanguages } from './fetch.mjs';
import { percentages, streaks, here, loadData, readJSON, sampleData, selectProjects } from './data.mjs';
import { about, contacts, header, project } from './identity.mjs';
import { computer, wordmark } from './pixels.mjs';
import { validateSVG } from './svg.mjs';
import { languages, stats, streak } from './metrics.mjs';

test('all images are valid, self-contained and linked to the correct theme', async () => {
  const config = await readJSON('config.json');
  const data = await loadData(config.username);
  const names = (await readdir(here('cards'))).filter((s) => s.endsWith('.svg'));
  const readme = await readFile(here('../README.md'), 'utf8');
  const projects = selectProjects(config, data);
  const count = 11 + (projects.length ? 1 : 0) + projects.length;
  assert.equal(names.length, count * 2);
  assert.equal((readme.match(/<picture>/g) || []).length, count);
  assert.equal((readme.match(/<a href=/g) || []).length, projects.length + 4);
  assert.equal((readme.match(/<img [^>]*alt="[^"]+"/g) || []).length, count);
  for (const [index, item] of projects.entries()) {
    assert.ok(
      readme.includes(
        `<a href="${item.url}"><picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/project-${index + 1}-dark-`,
      ),
    );
  }
  for (const name of names) {
    const xml = await readFile(here('cards/' + name), 'utf8');
    validateSVG(xml);
    assert.match(xml, /prefers-reduced-motion:reduce/);
    assert.match(xml, /animation:appear 12s/);
    assert.match(xml, /data:font\/woff2;base64,d09GMg/);
    assert.doesNotMatch(xml.replace(/<style>.*?<\/style>/s, ''), /\b(?:NaN|undefined|Infinity)\b/);
    const theme = name.includes('-dark-') ? 'dark' : 'light';
    const version = createHash('sha256').update(xml).digest('hex').slice(0, 12);
    assert.ok(name.endsWith(`-${version}.svg`));
    assert.ok(readme.includes(`(prefers-color-scheme: ${theme})" srcset="./profile/cards/${name}"`));
    if (/^(stats|languages|streak)-/.test(name))
      assert.equal(xml.includes('Sample data'), Boolean(data.sample));
  }
});

test('header draws name and birth year as separate layers and keeps the school in accessible text', async () => {
  const grid = computer('M');
  const cfg = {
    name: 'MINHSANG',
    username: 'tester',
    birthYear: 2005,
    role: 'Trường Đại học Công nghệ Thành phố Hồ Chí Minh',
    studyYears: '2023 - 2027',
  };
  const xml = await header('dark', cfg, { grid });
  for (const [layer, label] of [
    ['namePixels', cfg.name],
    ['yearPixels', String(cfg.birthYear)],
  ]) {
    const pixels = xml.split(`<g class="${layer}">`)[1].split('</g>')[0];
    const count = wordmark(label)
      .flat()
      .reduce((sum, row) => sum + row.toString(2).replaceAll('0', '').length, 0);
    assert.equal((pixels.match(/<rect /g) || []).length, count);
  }
  assert.ok(xml.includes(cfg.role + ', ' + cfg.studyYears));
  assert.match(xml, /\.yearPixels\{opacity:0\}/);
  assert.match(xml, /@keyframes writeYear/);
  const withoutYear = await header('light', { ...cfg, birthYear: null }, { grid });
  assert.ok(!withoutYear.includes('yearPixels'));
});

test('the academic fields can be shown together, individually or omitted', async () => {
  const cfg = {
    about: [{ message: 'Build a profile', date: '2026' }],
    major: 'Information Technology',
    specialization: 'Software Engineering',
  };
  for (const theme of ['dark', 'light']) {
    const full = await about(theme, cfg);
    const onlyMajor = await about(theme, { ...cfg, specialization: '' });
    const onlySpecialization = await about(theme, { about: cfg.about, specialization: cfg.specialization });
    const none = await about(theme, { ...cfg, specialization: '', major: '' });
    for (const xml of [full, onlyMajor, onlySpecialization, none]) validateSVG(xml);
    assert.ok(full.includes(cfg.major) && full.includes(cfg.specialization));
    assert.ok(onlyMajor.includes(cfg.major) && !onlyMajor.includes('Specialization'));
    assert.ok(onlySpecialization.includes('Specialization · Software Engineering'));
    assert.doesNotMatch(onlySpecialization, /Information Technology|Major|Ngành|Chuyên ngành/);
    assert.doesNotMatch(none, /Major|Specialization/);
  }
});

test('automatic project cards use only owned public repos, prioritize pins and never duplicate entries', async () => {
  const repo = (name, date = '') => ({
    name,
    url: 'https://github.com/me/' + name,
    pushedAt: date,
    description: '',
    language: '',
    tags: [],
  });
  const cfg = { username: 'me', projects: [repo('pinned'), repo('missing')] };
  const external = { ...repo('external'), url: 'https://github.com/other/external' };
  const items = [repo('old'), repo('pinned'), repo('old'), repo('new', '2026-05-01'), external];
  assert.deepEqual(selectProjects(cfg, { projects: [] }), []);
  assert.deepEqual(
    selectProjects(cfg, { projects: items }).map((p) => p.name),
    ['pinned', 'new', 'old'],
  );
  assert.equal(selectProjects(cfg, { projects: [...items, repo('a'), repo('b')] }).length, 4);
  validateSVG(await project('dark', repo('empty')));
});

test('team and private pins survive public refreshes and update when made public', async () => {
  const shared = {
    name: 'course',
    url: 'https://github.com/team/course',
    kind: 'team',
    displayName: 'Team project',
    description: 'Project schedule',
    format: 'DOCX',
    tags: [],
  };
  const restricted = {
    name: 'sports',
    url: 'https://github.com/me/sports',
    kind: 'private',
    description: 'Booking',
    tags: [],
  };
  const cfg = { username: 'me', projects: [shared, restricted, shared] };
  const local = selectProjects(cfg, {});
  assert.deepEqual(local, [shared, restricted]);
  assert.deepEqual(selectProjects(cfg, { projects: [] }), local);
  assert.match(await project('dark', shared), /Team project/);
  assert.match(await project('light', restricted), /Private repo/);
  const live = selectProjects(cfg, {
    projects: [{ name: 'sports', url: restricted.url, language: 'Python', tags: [], description: '' }],
  });
  assert.equal(live.length, 2);
  assert.equal(live[0].kind, 'team');
  assert.equal(live[1].language, 'Python');
  assert.doesNotMatch(await project('dark', live[1]), /Private repo/);
  assert.throws(() =>
    selectProjects({ ...cfg, projects: [{ ...shared, url: 'https://example.org/team/course' }] }, {}),
  );
});

test('GitHub pagination, public activity, stars, forks and language sizes', async () => {
  const end = { hasNextPage: false },
    next = { hasNextPage: true, endCursor: 'more' };
  const page = (name, size, pageInfo = end) => ({ edges: [{ node: { name }, size }], pageInfo });
  const calls = [];
  const data = await collect(
    'tester',
    async (query, vars) => {
      calls.push(vars);
      if (query === moreLanguages) return { node: { languages: page('CSS', 1) } };
      if (!vars.first)
        return {
          user: {
            repositories: {
              nodes: [
                { isFork: true, stargazerCount: 2 },
                {
                  name: 'second',
                  url: 'https://github.com/tester/second',
                  repositoryTopics: { nodes: [] },
                  isFork: false,
                  stargazerCount: 1,
                  languages: page('JS', 5),
                },
              ],
              pageInfo: end,
            },
          },
        };
      return {
        user: {
          followers: { totalCount: 2 },
          contributionsCollection: {
            totalCommitContributions: 5,
            totalPullRequestContributions: 1,
            totalIssueContributions: 0,
            contributionCalendar: {
              weeks: [
                {
                  contributionDays: [
                    { date: '2026-05-03', contributionCount: 6, contributionLevel: 'THIRD_QUARTILE' },
                  ],
                },
              ],
            },
          },
          repositories: {
            nodes: [
              {
                id: 'A',
                name: 'first',
                url: 'https://github.com/tester/first',
                repositoryTopics: { nodes: [{ topic: { name: 'web' } }] },
                isFork: false,
                stargazerCount: 1,
                languages: page('JS', 8, next),
              },
            ],
            pageInfo: next,
          },
        },
      };
    },
    new Date('2026-05-03T12:00:00Z'),
  );
  assert.equal(calls.length, 3);
  assert.equal(calls[0].from, '2025-05-04T00:00:00Z');
  assert.deepEqual(calls[1], { id: 'A', after: 'more' });
  assert.equal(calls[2].after, 'more');
  assert.deepEqual({ ...data.languages }, { JS: 13, CSS: 1 });
  assert.equal(data.stars, 4);
  assert.equal(data.repos, 3);
  assert.deepEqual(
    data.projects.map((p) => p.name),
    ['first', 'second'],
  );
  assert.deepEqual(data.projects[0].tags, ['web']);
  assert.equal(data.followers, 2);
  assert.deepEqual(data.days, [{ date: '2026-05-03', count: 6, level: 3 }]);
  for (const fn of [stats, languages, streak]) assert.ok(!(await fn('dark', data)).includes('Sample data'));
});

test('whole percentages, grouping and empty language balances', () => {
  for (const input of [
    { A: 1, B: 1, C: 1 },
    { A: 1, B: 2, C: 3, D: 4, E: 5, F: 6, G: 7 },
    { A: 1234, B: 1 },
  ]) {
    const rows = percentages(input);
    assert.ok(rows.length <= 5);
    assert.equal(
      rows.reduce((s, r) => s + r.percent, 0),
      100,
    );
  }
  assert.deepEqual(percentages({}), []);
});
test('calendar runs span year boundaries and allow the current day to be incomplete', () => {
  const days = ['2025-12-31', '2026-01-01', '2026-01-02', '2026-01-03'].map((date, i) => ({
    date,
    count: i < 2 ? 1 : 0,
  }));
  assert.equal(streaks(days.slice(0, 3)).current.length, 2);
  assert.equal(streaks(days).current.length, 0);
  assert.equal(streaks(days).longest.length, 2);
  assert.equal(streaks([days[0], { ...days[3], count: 1 }]).longest.length, 1);
  assert.equal(sampleData().days.length, 365);
});
test('zero activity stays empty', async () => {
  const data = {
    commits: 0,
    prs: 0,
    issues: 0,
    stars: 0,
    repos: 0,
    followers: 0,
    languages: {},
    days: [{ date: '2026-02-28', level: 0, count: 0 }],
  };
  for (const draw of [languages, stats, streak]) {
    const svg = await draw('light', data);
    validateSVG(svg);
    assert.doesNotMatch(svg.replace(/<style>.*?<\/style>/s, ''), /Sample data|NaN|Infinity/);
  }
});
test('all social fields override fallbacks and a portrait is optional', async () => {
  const cfg = await readJSON('config.json');
  const buttons = contacts({
    username: 'test',
    links: {
      instagram: 'https://instagram.com/test',
      linkedin: 'https://www.linkedin.com/in/test',
      email: 'hey@example.com',
    },
  });
  assert.deepEqual(
    buttons.map((b) => b[0]),
    ['Instagram', 'GitHub', 'LinkedIn', 'Email'],
  );
  assert.equal(buttons.at(-1)[1], 'mailto:hey@example.com');
  assert.equal(wordmark('MINHSANG').length, 8);
  const grid = computer('M');
  assert.equal(grid.length, 1600);
  const xml = await header(
    'light',
    { ...cfg, role: 'Code & design', location: 'Thành phố Hồ Chí Minh' },
    { grid },
  );
  assert.match(xml, /Code &amp; design/);
  validateSVG(xml);
});
