export const PROPERTY_KEY = 'precedent';
export const LABEL = 'precedent-decision';
export const MAX_DECISIONS = 50;
const MAX_FIELD = 2000;
const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]{1,9}-\d{1,9}$/;
const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]{1,9}$/;

export function normalizeIssueKey(raw) {
  const key = String(raw ?? '').trim().toUpperCase();
  if (!ISSUE_KEY_RE.test(key)) {
    throw new Error(`"${raw}" is not a Jira issue key. Expected something like PAY-123.`);
  }
  return key;
}

export function buildSearchJql({ query, projectKey, excludeKey }) {
  const clauses = [`labels = "${LABEL}"`];
  const terms = String(query ?? '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 200);
  if (terms) clauses.push(`text ~ "${terms}"`);
  if (projectKey) {
    const project = String(projectKey).trim().toUpperCase();
    if (!PROJECT_KEY_RE.test(project)) {
      throw new Error(`"${projectKey}" is not a Jira project key. Expected something like PAY.`);
    }
    clauses.push(`project = "${project}"`);
  }
  if (excludeKey) clauses.push(`key != "${normalizeIssueKey(excludeKey)}"`);
  return `${clauses.join(' AND ')} ORDER BY updated DESC`;
}

function clean(text) {
  return String(text ?? '').trim().slice(0, MAX_FIELD);
}

export function makeEntry({ decision, rationale, alternatives }, decidedBy, now = new Date()) {
  const entry = {
    decision: clean(decision),
    rationale: clean(rationale),
    alternatives: clean(alternatives),
    decidedBy: clean(decidedBy) || 'Unknown',
    decidedAt: now.toISOString(),
  };
  if (!entry.decision) throw new Error('A decision needs its wording: "decision" was empty.');
  if (!entry.rationale) throw new Error('A decision needs a reason: "rationale" was empty.');
  return entry;
}

export function readDecisions(propertyValue) {
  const list = propertyValue?.decisions;
  return Array.isArray(list) ? list : [];
}

export function appendDecision(propertyValue, entry) {
  const decisions = [...readDecisions(propertyValue), entry];
  if (decisions.length > MAX_DECISIONS) {
    throw new Error(
      `This issue already holds ${MAX_DECISIONS} decisions. Record further decisions on a new linked issue.`,
    );
  }
  return { decisions };
}

export function relatedKeys(issue) {
  const fields = issue?.fields ?? {};
  const keys = new Set();
  if (fields.parent?.key) keys.add(fields.parent.key);
  for (const sub of fields.subtasks ?? []) keys.add(sub.key);
  for (const link of fields.issuelinks ?? []) {
    const other = link.inwardIssue ?? link.outwardIssue;
    if (other?.key) keys.add(other.key);
  }
  return [...keys];
}

export function formatDecision(entry, index) {
  const lines = [
    `${index + 1}. ${entry.decision}`,
    `   Why: ${entry.rationale}`,
  ];
  if (entry.alternatives) lines.push(`   Rejected: ${entry.alternatives}`);
  lines.push(`   Decided by ${entry.decidedBy} on ${String(entry.decidedAt).slice(0, 10)}`);
  return lines.join('\n');
}

export function formatIssue(issue) {
  const decisions = readDecisions(issue.properties?.[PROPERTY_KEY]);
  const status = issue.fields?.status?.name ?? 'Unknown status';
  const header = `${issue.key} "${issue.fields?.summary ?? ''}" (${status})`;
  if (decisions.length === 0) return `${header}\n   No decisions recorded.`;
  return `${header}\n${decisions.map(formatDecision).join('\n')}`;
}

export function commentBody(entry) {
  const paragraph = (label, text) => ({
    type: 'paragraph',
    content: [
      { type: 'text', text: `${label}: `, marks: [{ type: 'strong' }] },
      { type: 'text', text },
    ],
  });
  const content = [paragraph('Decision recorded', entry.decision), paragraph('Why', entry.rationale)];
  if (entry.alternatives) content.push(paragraph('Rejected', entry.alternatives));
  return { body: { type: 'doc', version: 1, content } };
}
