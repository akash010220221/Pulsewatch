import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { api } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import Icon from '../components/Icon.jsx';
import QueryState from '../components/QueryState.jsx';
import StateBadge from '../components/StateBadge.jsx';
import { formatDateTime, formatDuration, formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

const SUMMARIES = {
  up: { icon: 'check', text: 'No outages right now' },
  down: { icon: 'alert', text: 'Some services are down' },
  unknown: { icon: 'dots', text: 'No current status' },
};

function StatusContent({ status }) {
  const summary = SUMMARIES[status.state];
  return (
    <>
      <p className={`status-banner ${status.state}`}>
        <Icon name={summary.icon} size={26} />
        {summary.text}
      </p>

      <section className="stack">
        <h2>Services</h2>
        {status.monitors.length > 0 ? (
          <div className="table-card">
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
          <EmptyState title="No services yet">The owner has not added any to this page.</EmptyState>
        )}
      </section>

      <section className="stack">
        <h2>Recent incidents</h2>
        {status.incidents.length > 0 ? (
          <ul className="table-card divided">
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
          <EmptyState title="No incidents">Nothing has been reported for these services.</EmptyState>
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
    <main className="page status-page">
      <h1>Service status</h1>
      {status.error?.status === 404 ? (
        <p className="card">This status page does not exist. Check the link and try again.</p>
      ) : (
        <QueryState query={status} height={360}>
          {(data) => <StatusContent status={data} />}
        </QueryState>
      )}
      <footer className="muted small">
        Updated every 30 seconds. Powered by <Link to="/">PulseWatch</Link>
      </footer>
    </main>
  );
}
