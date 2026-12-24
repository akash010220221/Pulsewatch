import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { api } from '../api.js';
import QueryState from '../components/QueryState.jsx';
import StateBadge from '../components/StateBadge.jsx';
import { formatDateTime, formatDuration, formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

const SUMMARIES = {
  up: { badge: 'up', text: 'No outages right now' },
  down: { badge: 'down', text: 'Some services are down' },
  unknown: { badge: 'pending', text: 'No current status' },
};

function StatusContent({ status }) {
  const summary = SUMMARIES[status.state];
  return (
    <>
      <div className="card row">
        <StateBadge state={summary.badge} />
        <strong>{summary.text}</strong>
      </div>

      <section className="stack">
        <h2>Services</h2>
        {status.monitors.length > 0 ? (
          <div className="card table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Status</th>
                  <th scope="col">Service</th>
                  <th scope="col">Uptime (24h)</th>
                </tr>
              </thead>
              <tbody>
                {/* The API sends no IDs, and two services can share a name. */}
                {status.monitors.map((monitor, index) => (
                  <tr key={index}>
                    <td>
                      <StateBadge state={monitor.state} />
                    </td>
                    <td className="long-text">{monitor.name}</td>
                    <td>{formatUptime(monitor.uptime24h)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="card">No services are shown on this page yet.</p>
        )}
      </section>

      <section className="stack">
        <h2>Recent incidents</h2>
        {status.incidents.length > 0 ? (
          <ul className="card stack incident-list">
            {status.incidents.map(({ monitorName, openedAt, resolvedAt }, index) => (
              <li key={index}>
                <div className="row">
                  <StateBadge state={resolvedAt ? 'resolved' : 'open'} />
                  <span className="long-text">{monitorName}</span>
                </div>
                <p className="muted">
                  {formatDateTime(openedAt)}
                  {resolvedAt
                    ? `, resolved after ${formatDuration(new Date(resolvedAt) - new Date(openedAt))}`
                    : ', ongoing'}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card">No incidents reported.</p>
        )}
      </section>
    </>
  );
}

export default function PublicStatus() {
  usePageTitle('Service status');
  const { slug } = useParams();
  const status = useQuery({
    queryKey: ['status', slug],
    queryFn: () => api.get(`/status/${encodeURIComponent(slug)}`),
  });

  return (
    <main className="page">
      <h1>Service status</h1>
      {status.error?.status === 404 ? (
        <p className="card">This status page does not exist. Check the link and try again.</p>
      ) : (
        <QueryState query={status}>{(data) => <StatusContent status={data} />}</QueryState>
      )}
      <footer className="muted">Powered by PulseWatch</footer>
    </main>
  );
}
