import { rename, rm, writeFile } from 'node:fs/promises';
import { DAY, dates, publicCalendar, readJSON, root, utcDate } from './model.mjs';

const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
const config = await readJSON('config.json');
const login = config.login;
const target = new URL('data/github.json', root);
const temp = new URL('data/github.json.tmp', root);

async function graph(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(40_000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error(`GitHub GraphQL HTTP ${response.status} (remaining: ${response.headers.get('x-ratelimit-remaining') ?? 'unknown'})`);
  const { data, errors } = await response.json();
  if (errors?.length || !data) throw new Error(`GitHub GraphQL: ${errors?.map(({ message }) => message).join('; ') ?? 'Missing data'}`);
  return data;
}

const pageInfo = 'pageInfo { hasNextPage endCursor }';
const languages = `edges { size node { name color } } ${pageInfo}`;

async function getRepositories() {
  const repos = [], totals = new Map();
  let cursor = null, followers, expected;
  do {
    const { user } = await graph(`query($login:String!, $cursor:String) {
      user(login:$login) {
        followers { totalCount }
        repositories(first:25, after:$cursor, ownerAffiliations:[OWNER], privacy:PUBLIC, orderBy:{field:NAME,direction:ASC}) {
          totalCount ${pageInfo}
          nodes { id name url description stargazerCount primaryLanguage { name color } languages(first:25) { ${languages} } }
        }
      }
    }`, { login, cursor });
    followers = user.followers.totalCount;
    expected = user.repositories.totalCount;
    for (const repo of user.repositories.nodes) {
      let page = repo.languages;
      for (;;) {
        for (const { size, node } of page.edges) {
          const old = totals.get(node.name);
          totals.set(node.name, { name: node.name, color: node.color, bytes: (old?.bytes ?? 0) + size });
        }
        if (!page.pageInfo.hasNextPage) break;
        const { node } = await graph(`query($id:ID!, $after:String!) {
          node(id:$id) { ... on Repository { isPrivate languages(first:100, after:$after) { ${languages} } } }
        }`, { id: repo.id, after: page.pageInfo.endCursor });
        if (!node || node.isPrivate) throw new Error('Repository visibility changed during language pagination');
        page = node.languages;
      }
      const { name, url, description, stargazerCount: stars, primaryLanguage } = repo;
      repos.push({ name, url, description, stars, primaryLanguage });
    }
    cursor = user.repositories.pageInfo.hasNextPage ? user.repositories.pageInfo.endCursor : null;
  } while (cursor);
  if (repos.length !== expected || new Set(repos.map(({ name }) => name)).size !== expected) throw new Error('Repository list changed during pagination');
  return { repos, followers, languages: [...totals.values()].sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en')) };
}

async function getPublicActivity(days, now) {
  const totals = { commits: 0, pullRequests: 0, issues: 0 };
  for (let i = 0; i < days.length; i += 92) {
    const from = new Date(days[i]).toISOString();
    const last = days[Math.min(i + 91, days.length - 1)];
    const to = new Date(Math.min(Date.parse(last) + DAY - 1, now)).toISOString();
    const { user } = await graph(`query($login:String!, $from:DateTime!, $to:DateTime!) {
      user(login:$login) {
        contributionsCollection(from:$from,to:$to) {
          commits:commitContributionsByRepository(maxRepositories:100) {
            repository { isPrivate }
            contributions(first:100) { nodes { commitCount } pageInfo { hasNextPage } }
          }
          pullRequests:pullRequestContributionsByRepository(maxRepositories:100) {
            repository { isPrivate } contributions(first:1) { totalCount }
          }
          issues:issueContributionsByRepository(maxRepositories:100) {
            repository { isPrivate } contributions(first:1) { totalCount }
          }
        }
      }
    }`, { login, from, to });
    for (const [kind, repositories] of Object.entries(user.contributionsCollection)) {
      if (repositories.length >= 100) throw new Error(`GitHub repository limit reached for ${kind} (${from.slice(0, 10)})`);
      for (const { repository, contributions } of repositories) {
        if (repository.isPrivate) continue;
        if (contributions.pageInfo?.hasNextPage) throw new Error('GitHub commit-day limit reached');
        totals[kind] += kind === 'commits' ? contributions.nodes.reduce((sum, day) => sum + day.commitCount, 0) : contributions.totalCount;
      }
    }
  }
  return totals;
}

async function getCalendar(days) {
  const response = await fetch(`https://github.com/users/${encodeURIComponent(login)}/contributions`, {
    headers: { 'Accept-Language': 'en-US', 'User-Agent': 'profile-cards' },
    signal: AbortSignal.timeout(30_000)
  });
  if (!response.ok) throw new Error(`Public GitHub calendar HTTP ${response.status}`);
  return publicCalendar(await response.text(), days);
}

async function publicREST(path) {
  return fetch(`https://api.github.com/${path}`, {
    headers: { 'User-Agent': 'profile-cards' },
    signal: AbortSignal.timeout(30_000)
  });
}

async function getPublicRepoCount() {
  const response = await publicREST(`users/${encodeURIComponent(login)}`);
  if (!response.ok) throw new Error(`Public GitHub profile HTTP ${response.status}`);
  const profile = await response.json();
  if (!Number.isSafeInteger(profile.public_repos)) throw new Error('Public repository count unavailable');
  return profile.public_repos;
}

async function confirmPublicRepositories(repos, publicCount) {
  if (repos.length === publicCount) return;
  const visible = new Set(repos.map(({ name }) => name.toLowerCase()));
  const listed = new Set();
  for (let page = 1; page <= Math.ceil(publicCount / 100); page++) {
    const response = await publicREST(`users/${encodeURIComponent(login)}/repos?per_page=100&page=${page}`);
    if (!response.ok) throw new Error(`Public repository listing HTTP ${response.status}`);
    for (const { name } of await response.json()) listed.add(name.toLowerCase());
  }
  if (listed.size !== publicCount || [...visible].some((name) => !listed.has(name))) {
    throw new Error('Public profile repository listings changed during refresh');
  }
  for (const name of listed) {
    if (visible.has(name)) continue;
    const response = await publicREST(`repos/${encodeURIComponent(login)}/${encodeURIComponent(name)}`);
    if (response.status === 403 && (await response.json()).message === 'Repository access blocked') continue;
    throw new Error(`GraphQL omitted a publicly accessible repository (${name}); use a user token or PROFILE_READ_TOKEN in Actions`);
  }
}

try {
  if (!token) throw new Error('Set GITHUB_TOKEN before refreshing the public snapshot');
  if (!/^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(login)) throw new Error('Invalid GitHub login in config.json');
  const now = Date.now(), asOf = utcDate(now), days = dates(asOf);
  const [publicData, activity, calendar, publicCount] = await Promise.all([
    getRepositories(), getPublicActivity(days, now), getCalendar(days), getPublicRepoCount()
  ]);
  await confirmPublicRepositories(publicData.repos, publicCount);
  const stars = publicData.repos.reduce((sum, repo) => sum + repo.stars, 0);
  const snapshot = {
    status: 'verified', login, asOf, from: days[0],
    metrics: { repositories: publicData.repos.length, stars, followers: publicData.followers, ...activity },
    calendar, languages: publicData.languages, repos: publicData.repos
  };
  await writeFile(temp, `${JSON.stringify(snapshot, null, 2)}\n`, { flag: 'wx' });
  try {
    await rename(temp, target);
  } finally {
    await rm(temp, { force: true });
  }
  console.log(`Verified ${asOf}: ${snapshot.metrics.repositories} public repositories; ${calendar.length} calendar days.`);
} catch (error) {
  console.error(`Snapshot kept unchanged: ${error.message}`);
  process.exitCode = 1;
}
