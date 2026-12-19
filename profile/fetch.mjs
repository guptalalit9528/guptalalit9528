import { readFile, mkdir, writeFile } from "node:fs/promises";
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log("No GITHUB_TOKEN. Keeping cached data or using labeled samples.");
  process.exit(0);
}
const { username } = JSON.parse(
  await readFile(new URL("config.json", import.meta.url)),
);
const query = `query($login:String!, $cursor:String, $first:Boolean!) {
 user(login:$login) {
  followers @include(if:$first) {totalCount}
  contributionsCollection @include(if:$first) {
    totalCommitContributions totalIssueContributions totalPullRequestContributions
    contributionCalendar { totalContributions weeks { contributionDays {date weekday contributionCount contributionLevel} } }
  }
  repositories(first:50, after:$cursor, privacy:PUBLIC, ownerAffiliations:[OWNER]) {
    totalCount pageInfo {hasNextPage endCursor}
    nodes {stargazerCount languages(first:100) {edges {size node {name}}}}
  }
 }
}`;
let cursor = null,
  result;
do {
  const response = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables: { login: username, cursor, first: !cursor },
    }),
  });
  if (!response.ok) throw Error("GitHub HTTP " + response.status);
  const { data, errors } = await response.json();
  if (errors || !data?.user)
    throw Error(JSON.stringify(errors || "User not found"));
  const { followers, contributionsCollection: c, repositories: r } = data.user;
  result ??= {
    username,
    followers: followers.totalCount,
    commits: c.totalCommitContributions,
    prs: c.totalPullRequestContributions,
    issues: c.totalIssueContributions,
    calendar: c.contributionCalendar,
    stars: 0,
    repos: r.totalCount,
    languages: {},
  };
  for (const repo of r.nodes) {
    result.stars += repo.stargazerCount;
    for (const { size, node } of repo.languages.edges)
      result.languages[node.name] = (result.languages[node.name] || 0) + size;
  }
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);
const dir = new URL("data/", import.meta.url);
await mkdir(dir, { recursive: true });
await writeFile(
  new URL("github.json", dir),
  JSON.stringify(result, null, 2) + "\n",
);
