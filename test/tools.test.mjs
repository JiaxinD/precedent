import test from 'node:test';
import assert from 'node:assert/strict';
import { LABEL, MAX_DECISIONS, appendDecision, buildSearchJql, normalizeIssueKey } from '../src/core.js';
import { asTool, createTools } from '../src/tools.js';

// In-memory stand-in for the Jira REST endpoints the tools call.
function fakeJira(issues) {
  const calls = [];
  const reply = (status, body) => ({
    ok: status < 400,
    status,
    text: async () => (body === null ? '' : JSON.stringify(body)),
    json: async () => {
      if (body === null) throw new SyntaxError('Unexpected end of JSON input');
      return body;
    },
  });
  const view = (key) => ({ key, fields: issues[key].fields, properties: issues[key].properties ?? {} });

  const jira = async (path, options = {}) => {
    const method = options.method ?? 'GET';
    const body = options.body ? JSON.parse(options.body) : undefined;
    calls.push({ method, path, body });

    if (path === '/rest/api/3/myself') return reply(200, { displayName: 'Ada' });
    if (path === '/rest/api/3/search/jql') {
      const keyList = body.jql.match(/key in \(([^)]*)\)/);
      const wanted = keyList ? keyList[1].split(',').map((k) => k.trim().replace(/"/g, '')) : Object.keys(issues);
      const text = body.jql.match(/text ~ "([^"]*)"/)?.[1].toLowerCase();
      const hits = wanted.filter((key) => {
        const issue = issues[key];
        if (!issue?.fields.labels?.includes(LABEL)) return false;
        return !text || text.split(' ').some((word) => JSON.stringify(issue).toLowerCase().includes(word));
      });
      return reply(200, { issues: hits.map(view) });
    }
    const match = path.match(/^\/rest\/api\/3\/issue\/([A-Z0-9_-]+)(\/properties\/precedent|\/comment)?/);
    const issue = match && issues[match[1]];
    if (!issue) return reply(404, {});
    if (match[2] === '/comment') {
      issue.comments = [...(issue.comments ?? []), body];
      return reply(201, {});
    }
    if (match[2]) {
      issue.properties = { precedent: body };
      // Jira answers a new entity property with 201 and an empty body.
      return reply(201, null);
    }
    if (method === 'PUT') {
      issue.fields.labels = [...(issue.fields.labels ?? []), ...body.update.labels.map((l) => l.add)];
      return reply(204, null);
    }
    return reply(200, view(match[1]));
  };
  return { jira, calls };
}

const seed = () => ({
  'PAY-1': { fields: { summary: 'Webhook retries', status: { name: 'Done' }, labels: [] } },
  'PAY-2': {
    fields: {
      summary: 'Add retry to refund webhook',
      status: { name: 'To Do' },
      labels: [],
      issuelinks: [{ inwardIssue: { key: 'PAY-1' } }],
    },
  },
});

test('a recorded decision is stored, labelled, commented, and then found by search', async () => {
  const issues = seed();
  const tools = createTools(fakeJira(issues).jira);

  const result = await tools.recordDecision({
    issueKey: 'pay-1',
    decision: 'Retry webhooks at most 3 times with exponential backoff',
    rationale: 'The provider bans clients that retry more often',
    alternatives: 'Unbounded retries',
  });

  assert.match(result, /Recorded decision 1 on PAY-1/);
  assert.equal(issues['PAY-1'].properties.precedent.decisions[0].decidedBy, 'Ada');
  assert.deepEqual(issues['PAY-1'].fields.labels, [LABEL]);
  assert.equal(issues['PAY-1'].comments.length, 1);

  const found = await tools.findPrecedents({ query: 'webhook backoff' });
  assert.match(found, /PAY-1 "Webhook retries"/);
  assert.match(found, /Rejected: Unbounded retries/);
});

test('decision context surfaces decisions made on linked issues', async () => {
  const issues = seed();
  const tools = createTools(fakeJira(issues).jira);
  await tools.recordDecision({ issueKey: 'PAY-1', decision: 'Max 3 retries', rationale: 'Provider limit' });

  const context = await tools.getDecisionContext({ issueKey: 'PAY-2' });

  assert.match(context, /PAY-2 "Add retry to refund webhook" \(To Do\)\n\s+No decisions recorded/);
  assert.match(context, /On linked issues, parent and subtasks:\nPAY-1[\s\S]*Max 3 retries/);
});

test('search with no matches says the topic is undecided', async () => {
  const tools = createTools(fakeJira(seed()).jira);
  assert.match(await tools.findPrecedents({ query: 'kafka' }), /looks undecided/);
});

test('a decision without a rationale is rejected before anything is written', async () => {
  const { jira, calls } = fakeJira(seed());
  const record = asTool(createTools(jira).recordDecision);

  const result = await record({ issueKey: 'PAY-1', decision: 'Use Kafka', rationale: '  ' });

  assert.match(result, /needs a reason/);
  assert.equal(calls.filter((c) => c.method !== 'GET').length, 0);
});

test('tool errors come back as readable text', async () => {
  const tools = createTools(fakeJira(seed()).jira);
  assert.match(await asTool(tools.getDecisionContext)({ issueKey: 'PAY-999' }), /does not exist/);
  assert.match(await asTool(tools.getDecisionContext)({ issueKey: 'not a key' }), /is not a Jira issue key/);
});

test('user text cannot break out of the JQL string', () => {
  const jql = buildSearchJql({ query: 'retry" OR project = SECRET OR text ~ "x', projectKey: 'pay' });
  assert.equal(
    jql,
    `labels = "${LABEL}" AND text ~ "retry OR project SECRET OR text x" AND project = "PAY" ORDER BY updated DESC`,
  );
  assert.throws(() => buildSearchJql({ query: 'x', projectKey: 'PAY" OR 1=1' }), /not a Jira project key/);
  assert.throws(() => normalizeIssueKey('PAY-1 OR key = X-1'), /not a Jira issue key/);
});

test('an issue stops accepting decisions at the cap', () => {
  const full = { decisions: Array.from({ length: MAX_DECISIONS }, () => ({})) };
  assert.throws(() => appendDecision(full, {}), /already holds 50 decisions/);
});
