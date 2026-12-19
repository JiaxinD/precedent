# Precedent

A Forge app that lets people and AI agents ask Jira one question before they start work:
**"Has this already been decided?"**

Teams re-argue settled questions because the decision lives in a comment thread nobody can find.
Precedent stores each decision on the Jira issue it belongs to, with its rationale and the alternatives
that were rejected, and exposes them as MCP tools. A coding agent can check for precedents before it
proposes a design, and record the outcome afterwards.

## What it adds to Jira

| Piece | Forge module | What it does |
|---|---|---|
| MCP server | `rovo:mcp` | Exposes three tools to Rovo Studio agents and to third-party MCP clients |
| Agent | `rovo:agent` | A ready-made Rovo agent, "Precedent", that uses the same tools |
| Issue panel | `jira:issuePanel` | Shows decisions recorded on the issue and on its linked issues |

### Tools

| Tool | Verb | Purpose |
|---|---|---|
| `find-precedents` | GET | Search recorded decisions by topic, optionally within one project |
| `get-decision-context` | GET | Decisions on one issue plus its linked issues, parent and subtasks |
| `record-decision` | CREATE | Store a decision, its rationale and rejected alternatives on an issue |

Decisions are stored in the issue entity property `precedent`, and the issue gets the label
`precedent-decision` so decisions are searchable with plain JQL. Every call runs as the invoking user
(`asUser()`), so a tool can never read or write an issue the user could not.

## Install

Requires Node.js 22.23.4+ or 24.22.1+ and `@forge/cli` 13.3.0+.

```sh
npm install
forge login
forge register        # writes your app id into manifest.yml
forge deploy
forge install         # choose Jira
```

## Try it

1. Open any Jira issue, select **Ask Rovo**, pick the **Precedent** agent.
2. Say: `Record a decision on this issue: we retry webhooks at most 3 times, because the provider bans
   clients that retry more often. We rejected unbounded retries.`
3. Reload the issue. The **Precedent** panel shows the decision, and the issue has a new comment.
4. On a linked issue ask: `What has already been decided about this issue?`

### From a third-party MCP client

A site admin enables external exposure under **Atlassian Administration > Apps > Sites > your site >
Connected apps > Precedent**. Then add `https://mcp.atlassian.com/forge/<appId>` as a remote MCP server
in the client. [skills/precedent/SKILL.md](skills/precedent/SKILL.md) tells the agent when to call
each tool.

## Develop

```sh
npm test
```

The tests run the three tools against an in-memory Jira and need no Atlassian account.

## Limits

- An issue holds at most 50 decisions.
- `find-precedents` returns the 10 most recently updated matches.
- Search uses Jira's text index, so it matches words in the issue's summary, description and comments.
  Each recorded decision is also posted as a comment, which is what makes its text searchable.

## License

MIT
