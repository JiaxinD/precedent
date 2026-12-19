import {
  LABEL,
  PROPERTY_KEY,
  appendDecision,
  buildSearchJql,
  commentBody,
  formatIssue,
  makeEntry,
  normalizeIssueKey,
  readDecisions,
  relatedKeys,
} from './core.js';

const ISSUE_FIELDS = 'summary,status,parent,subtasks,issuelinks';
const JSON_HEADERS = { Accept: 'application/json', 'Content-Type': 'application/json' };

// `jira(path, options)` performs one Jira REST call as the invoking user and returns a fetch Response.
export function createTools(jira) {
  async function getJson(path, options) {
    const response = await jira(path, options);
    if (!response.ok) {
      const error = new Error(`Jira answered ${response.status} for ${path}`);
      error.status = response.status;
      throw error;
    }
    const text = await response.text();
    return text ? JSON.parse(text) : null;
  }

  async function search(jql, maxResults) {
    const result = await getJson('/rest/api/3/search/jql', {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ jql, maxResults, fields: ['summary', 'status'], properties: [PROPERTY_KEY] }),
    });
    return result.issues ?? [];
  }

  async function loadIssue(key) {
    return getJson(`/rest/api/3/issue/${key}?fields=${ISSUE_FIELDS}&properties=${PROPERTY_KEY}`, {
      headers: { Accept: 'application/json' },
    });
  }

  async function decisionContext(rawKey) {
    const key = normalizeIssueKey(rawKey);
    const issue = await loadIssue(key);
    const related = relatedKeys(issue).slice(0, 20);
    const relatedIssues = related.length
      ? await search(`key in (${related.map((k) => `"${normalizeIssueKey(k)}"`).join(', ')}) AND labels = "${LABEL}"`, 20)
      : [];
    return { issue, relatedIssues };
  }

  return {
    decisionContext,

    async findPrecedents({ query, projectKey }) {
      const issues = await search(buildSearchJql({ query, projectKey }), 10);
      if (issues.length === 0) {
        return `No recorded decisions match "${query}". This topic looks undecided.`;
      }
      return `Recorded decisions matching "${query}":\n\n${issues.map(formatIssue).join('\n\n')}`;
    },

    async getDecisionContext({ issueKey }) {
      const { issue, relatedIssues } = await decisionContext(issueKey);
      const parts = [`On this issue:\n${formatIssue(issue)}`];
      parts.push(
        relatedIssues.length
          ? `On linked issues, parent and subtasks:\n${relatedIssues.map(formatIssue).join('\n\n')}`
          : 'No decisions are recorded on linked issues, parent or subtasks.',
      );
      return parts.join('\n\n');
    },

    async recordDecision({ issueKey, decision, rationale, alternatives }) {
      const key = normalizeIssueKey(issueKey);
      const me = await getJson('/rest/api/3/myself', { headers: { Accept: 'application/json' } });
      const entry = makeEntry({ decision, rationale, alternatives }, me.displayName);
      const issue = await loadIssue(key);
      const value = appendDecision(issue.properties?.[PROPERTY_KEY], entry);

      await getJson(`/rest/api/3/issue/${key}/properties/${PROPERTY_KEY}`, {
        method: 'PUT',
        headers: JSON_HEADERS,
        body: JSON.stringify(value),
      });
      await getJson(`/rest/api/3/issue/${key}`, {
        method: 'PUT',
        headers: JSON_HEADERS,
        body: JSON.stringify({ update: { labels: [{ add: LABEL }] } }),
      });
      await getJson(`/rest/api/3/issue/${key}/comment`, {
        method: 'POST',
        headers: JSON_HEADERS,
        body: JSON.stringify(commentBody(entry)),
      });
      return `Recorded decision ${readDecisions(value).length} on ${key}: ${entry.decision}`;
    },
  };
}

// Tool results go to an agent, so failures come back as text it can relay instead of a stack trace.
export function asTool(handler) {
  return async (payload) => {
    try {
      return await handler(payload ?? {});
    } catch (error) {
      if (error.status === 404) return 'That issue does not exist, or you do not have permission to see it.';
      if (error.status === 403) return 'You do not have permission to do that on this issue.';
      return `Could not complete the request: ${error.message}`;
    }
  };
}
