// The few things the creature needs to ask GitHub.

const MOST_PAGES = 400; // GitHub doesn't list more stargazers than this

export class GitHub {
  constructor(repo, token, fetcher = fetch) {
    Object.assign(this, { repo, token, fetcher });
  }

  async ask(path, { accept = "application/vnd.github+json", missing, ...options } = {}) {
    const answer = await this.fetcher(`https://api.github.com/repos/${this.repo}${path}`, {
      ...options,
      headers: { accept, authorization: `Bearer ${this.token}`, "x-github-api-version": "2022-11-28", "user-agent": "zooid" },
    });
    if (answer.status === 404 && missing !== undefined) return missing;
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status} for ${path}: ${await answer.text()}`);
    return answer.json();
  }

  /** Everyone who stars the repository, oldest first. */
  async stargazers() {
    const people = [];
    for (let page = 1; page <= MOST_PAGES; page++) {
      const found = await this.ask(`/stargazers?per_page=100&page=${page}`, { accept: "application/vnd.github.star+json" });
      people.push(...found.map(({ starred_at: since, user }) => ({ id: user.id, login: user.login, since })));
      if (found.length < 100) break;
    }
    return people;
  }

  /** The forks that have stars of their own, most stars first. */
  async babies() {
    const forks = await this.ask("/forks?sort=stargazers&per_page=12");
    return forks.filter((fork) => fork.stargazers_count).map((fork) => [fork.owner.login, fork.stargazers_count]);
  }

  /** What the creature remembered last time, or null when it was never born. */
  remembered() {
    return this.ask("/contents/colony.json?ref=life", { accept: "application/vnd.github.raw+json", missing: null });
  }

  async questions() {
    const issues = await this.ask("/issues?state=open&sort=created&direction=asc&per_page=100");
    return issues.filter((issue) => !issue.pull_request && issue.user.type === "User" && /^where am i\b/i.test(issue.title));
  }

  async answer(number, body) {
    await this.ask(`/issues/${number}/comments`, { method: "POST", body: JSON.stringify({ body }) });
    await this.ask(`/issues/${number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", state_reason: "completed" }) });
  }
}
