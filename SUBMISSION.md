# Codegeist 2026 submission pack

Deadline: 2026-12-22 12:00 PT. Category: **Apps for Software Teams**. Bonus: **Best app with Atlassian MCP**.

## What djx has to do (in order)

1. Join the hackathon at https://codegeist2026.devpost.com/ (Devpost account, accept the rules).
2. Create an Atlassian API token, then run `npx -y -p node@24 -p @forge/cli forge login` (this machine has Node 22.23.2, which the Forge CLI rejects; the `npx` form runs it on Node 24 without upgrading). Prefix the later `forge` commands the same way.
3. Steps 1 (Devpost registration) and the Atlassian developer account are already done.
4. `forge site provision` for the free 90-day development site.
5. In `precedent/`: `forge register`, `forge deploy`, `forge install --demo-site`.
6. Run the demo script below once to confirm it works, then record it (under 5 minutes, public on YouTube).
7. Create the installation link: developer console > Precedent > Distribution > start sharing.
8. Optional: push the repo to GitHub. The Codegeist rules do not require a repository, only the installation link and the video.
9. Fill in the Devpost form with the text below, the installation link and the video link, and submit.

Not verified until step 5: `forge lint` and a real deploy need a login, so only the manifest schema,
the unit tests and a local bundle were checked.

## Devpost text

**Name:** Precedent

**Tagline:** Ask Jira what your team already decided, before your agent re-decides it.

**Inspiration.** Coding agents are fast at proposing designs and have no idea the team rejected the same
design last quarter. The decision exists, in a comment on a closed issue. Nobody finds it, so the team
argues it again, or the agent quietly builds the rejected option.

**What it does.** Precedent stores decisions on the Jira issue they belong to: the decision, why, and what
was rejected. It exposes three MCP tools through a `rovo:mcp` module. `find-precedents` searches decisions
by topic. `get-decision-context` returns the decisions on an issue and on everything linked to it.
`record-decision` stores a new one. A bundled Rovo agent uses the same tools inside Jira, and an issue
panel shows the decisions to humans. An open `SKILL.md` teaches third-party agents to check precedents
before proposing a change and to stop when a proposal contradicts one.

**How we built it.** A Forge app on the Node.js 24 runtime. Decisions live in an issue entity property,
and a label makes them searchable through JQL, so there is no external storage and no data leaves
Atlassian. Every Jira call runs with `asUser()`, so a tool sees exactly what the invoking user may see.
The issue panel is UI Kit. The tool logic is separated from the Forge API and tested against an in-memory
Jira.

**How it meets the technology requirement.** It is a Forge app integrated with Jira (issue panel, issue
properties, labels, comments, JQL search) and Rovo (`rovo:mcp`, `rovo:agent`, `action`).

**Bonus: Best app with Atlassian MCP.** The `rovo:mcp` module `precedent-mcp` exposes `find-precedents`,
`get-decision-context` and `record-decision`. The repo ships `skills/precedent/SKILL.md` for third-party
agents.

**Challenges.** Free-text user input goes into a JQL query, so the query builder strips everything that
could close the string, and issue and project keys are validated against a strict pattern before use.

**What's next.** Connect decisions into Teamwork Graph so they follow the work across Confluence and
Bitbucket, and flag a pull request that contradicts a recorded decision.

**Testing instructions for judges.**
1. Install with the link. Open any Jira issue.
2. Select Ask Rovo, choose the Precedent agent, and say: "Record a decision on this issue: we retry
   webhooks at most 3 times because the provider bans aggressive clients. We rejected unbounded retries."
3. Reload the issue: the Precedent panel lists the decision and the issue has a new comment.
4. Create a second issue, link it to the first, and ask the agent: "What has already been decided about
   this issue?" It returns the decision from the linked issue.

## Demo video script (about 3 minutes)

| Time | Screen | Say |
|---|---|---|
| 0:00 | A Jira issue "Add retry to refund webhook" | "An agent is about to implement this. It will pick a retry policy. The team already picked one, six months ago, on another issue." |
| 0:20 | Ask Rovo > Precedent agent: "What has already been decided about this issue?" | "Precedent checks this issue and everything linked to it." |
| 0:45 | Agent answers with the decision from the linked issue | "Max three retries, and here is why, and here is what was rejected." |
| 1:05 | Ask: "I want unbounded retries with jitter. Does that contradict anything?" | "It says so, and cites the issue." |
| 1:30 | Ask it to record a new decision; confirm wording | "New decisions are recorded where they belong." |
| 1:50 | Reload issue, show the Precedent panel and the comment | "People see the same thing the agent sees." |
| 2:10 | External MCP client connected to `mcp.atlassian.com/forge/<appId>`, run `find-precedents` | "The same three tools work from any MCP client, with the user's own Jira permissions." |
| 2:40 | manifest.yml `rovo:mcp` block | "One Forge app, one MCP module, no data outside Atlassian." |
