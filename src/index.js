import api, { assumeTrustedRoute } from '@forge/api';
import Resolver from '@forge/resolver';
import { PROPERTY_KEY, readDecisions } from './core.js';
import { asTool, createTools } from './tools.js';

// Note (Jiaxin Deng): asUser() keeps every read and write inside the invoking user's own Jira
// permissions. Paths are built in tools.js from validated issue keys only, hence assumeTrustedRoute.
const tools = createTools((path, options) => api.asUser().requestJira(assumeTrustedRoute(path), options));

export const findPrecedents = asTool(tools.findPrecedents);
export const getDecisionContext = asTool(tools.getDecisionContext);
export const recordDecision = asTool(tools.recordDecision);

const resolver = new Resolver();

resolver.define('getPanelData', async ({ context }) => {
  const { issue, relatedIssues } = await tools.decisionContext(context.extension.issue.key);
  const view = (item) => ({
    key: item.key,
    summary: item.fields?.summary ?? '',
    decisions: readDecisions(item.properties?.[PROPERTY_KEY]),
  });
  return { own: view(issue), related: relatedIssues.map(view) };
});

export const panelResolver = resolver.getDefinitions();
