---
name: precedent
description: Use before proposing or implementing a design, dependency, or process change in a project tracked in Jira, and after the team settles one. Checks decisions the team already recorded and records new ones through the Precedent MCP tools.
---

# Precedent

The team records decisions on Jira issues. Do not re-open a settled question without saying so.

## Before you propose or build

1. If you know the Jira issue key, call `get-decision-context` with it.
2. Call `find-precedents` with the two to five key technical terms of the question
   (for example `retry policy webhook`). Add `projectKey` when you know the project.
3. If a returned decision covers your question, follow it and cite its issue key.
4. If your proposal contradicts a returned decision, stop and tell the user which decision it
   contradicts and why you think it should change. Do not proceed silently.

## After a decision is made

Call `record-decision` only when the user has confirmed the wording. Provide:

- `decision`: what was decided, in one or two sentences
- `rationale`: why
- `alternatives`: what was rejected and why, if anything was

Record it on the issue the decision is about, not on whichever issue you happen to be working on.

## Never

- Never present a decision the tools did not return.
- Never record a decision on the user's behalf that they have not confirmed.
