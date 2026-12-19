import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Lozenge, SectionMessage, Spinner, Stack, Text } from '@forge/react';
import { invoke } from '@forge/bridge';

const Decision = ({ entry }) => (
  <Stack space="space.050">
    <Text weight="bold">{entry.decision}</Text>
    <Text>Why: {entry.rationale}</Text>
    {entry.alternatives ? <Text>Rejected: {entry.alternatives}</Text> : null}
    <Text size="small">
      {entry.decidedBy}, {String(entry.decidedAt).slice(0, 10)}
    </Text>
  </Stack>
);

const App = () => {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('getPanelData').then(setData).catch((e) => setError(e.message));
  }, []);

  if (error) {
    return (
      <SectionMessage appearance="error" title="Could not load decisions">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!data) return <Spinner />;

  const related = data.related.filter((item) => item.decisions.length > 0);

  return (
    <Stack space="space.200">
      <Stack space="space.100">
        <Heading size="small">Decided on this issue</Heading>
        {data.own.decisions.length === 0 ? (
          <Text>Nothing recorded yet. Ask the Precedent agent in Rovo to record a decision.</Text>
        ) : (
          data.own.decisions.map((entry, i) => <Decision key={i} entry={entry} />)
        )}
      </Stack>
      {related.length > 0 ? (
        <Stack space="space.100">
          <Heading size="small">Decided on linked issues</Heading>
          {related.map((item) => (
            <Stack key={item.key} space="space.050">
              <Text>
                <Lozenge>{item.key}</Lozenge> {item.summary}
              </Text>
              {item.decisions.map((entry, i) => (
                <Decision key={i} entry={entry} />
              ))}
            </Stack>
          ))}
        </Stack>
      ) : null}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
