import { mkdir, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { here, readJSON, shift, iso } from './data.mjs';

const languageFields = `edges {size node {name}} pageInfo {endCursor hasNextPage}`;
export const profileQuery = `query Profile($login: String!, $after: String, $first: Boolean!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    followers @include(if: $first) { totalCount }
    contributionsCollection(from: $from, to: $to) @include(if: $first) {
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      contributionCalendar { weeks { contributionDays { date contributionCount contributionLevel } } }
    }
    repositories(first: 50, after: $after, ownerAffiliations: [OWNER], privacy: PUBLIC, orderBy: {field: NAME, direction: ASC}) {
      nodes {
        id name url description pushedAt isFork stargazerCount
        primaryLanguage { name }
        repositoryTopics(first: 3) { nodes { topic { name } } }
        languages(first: 100, orderBy: {field: SIZE, direction: DESC}) { ${languageFields} }
      }
      pageInfo {endCursor hasNextPage}
    }
  }
}`;
export const moreLanguages = `query Languages($id: ID!, $after: String!) {
  node(id: $id) { ... on Repository {
    languages(first: 100, after: $after, orderBy: {field: SIZE, direction: DESC}) { ${languageFields} }
  } }
}`;

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    signal: AbortSignal.timeout(45000),
    headers: {
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'profile-cards',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!response.ok) throw Error(`GitHub returned HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw Error(errors.map((e) => e.message).join('\n'));
  return data;
}

export async function collect(username, run = graphql, now = new Date()) {
  const today = iso(now),
    start = shift(today, -364);
  const variables = { login: username, from: start + 'T00:00:00Z', to: now.toISOString() };
  const result = { username, days: [], stars: 0, repos: 0, languages: Object.create(null), projects: [] };
  let after = null;
  do {
    const { user } = await run(profileQuery, { ...variables, after, first: !after });
    if (!user) throw Error(`No user found for ${username}`);
    if (!after) {
      const c = user.contributionsCollection;
      result.followers = user.followers.totalCount;
      result.commits = c.totalCommitContributions;
      result.prs = c.totalPullRequestContributions;
      result.issues = c.totalIssueContributions;
      const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
      result.days = c.contributionCalendar.weeks
        .flatMap((w) => w.contributionDays)
        .filter((d) => d.date >= start && d.date <= today)
        .map((d) => ({
          date: d.date,
          count: d.contributionCount,
          level: Math.max(0, levels.indexOf(d.contributionLevel)),
        }));
      if (!result.days.length) throw Error('GitHub returned an empty contribution calendar.');
    }
    for (const repo of user.repositories.nodes) {
      result.stars += repo.stargazerCount;
      result.repos++;
      if (repo.isFork) continue;
      result.projects.push({
        name: repo.name,
        url: repo.url,
        description: repo.description || '',
        language: repo.primaryLanguage?.name || '',
        tags: repo.repositoryTopics.nodes.map(({ topic }) => topic.name),
        pushedAt: repo.pushedAt || '',
      });
      let page = repo.languages;
      while (page) {
        for (const { node, size } of page.edges)
          result.languages[node.name] = (result.languages[node.name] ?? 0) + size;
        if (!page.pageInfo.hasNextPage) break;
        page = (await run(moreLanguages, { id: repo.id, after: page.pageInfo.endCursor })).node.languages;
      }
    }
    const info = user.repositories.pageInfo;
    after = info.hasNextPage ? info.endCursor : null;
  } while (after);
  return result;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  if (!process.env.GITHUB_TOKEN) {
    console.log('No GITHUB_TOKEN. Keeping cached public data or using labelled sample data.');
  } else {
    const { username } = await readJSON('config.json');
    const result = await collect(username);
    await mkdir(here('data/'), { recursive: true });
    await writeFile(here('data/github.tmp'), JSON.stringify(result, null, 2) + '\n');
    await rename(here('data/github.tmp'), here('data/github.json'));
    console.log(`Saved public data for @${username}.`);
  }
}
