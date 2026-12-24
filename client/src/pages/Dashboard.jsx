import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useMe } from '../auth.js';
import MonitorForm from '../components/MonitorForm.jsx';
import QueryState from '../components/QueryState.jsx';
import StateBadge from '../components/StateBadge.jsx';
import StatTile from '../components/StatTile.jsx';
import { formatDateTime, formatDuration, formatResponseTime, formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

// For example "2 up, 1 down". States with no monitors are left out.
function describeCounts({ total, ...states }) {
  const parts = Object.entries(states).filter(([, count]) => count > 0);
  return parts.map(([state, count]) => `${count} ${state}`).join(', ');
}

function Summary({ stats }) {
  return (
    <dl className="stats stats-summary">
      <StatTile
        label="Monitors"
        value={stats.monitors.total}
        note={describeCounts(stats.monitors)}
      />
      <StatTile label="Open incidents" value={stats.openIncidents} />
      <StatTile label="Uptime" value={formatUptime(stats.uptime)} note="Last 24 hours" />
      <StatTile
        label="Average response"
        value={formatResponseTime(stats.averageResponseMs)}
        note="Last 24 hours"
      />
      <StatTile
        label="Mean time to acknowledge"
        value={formatDuration(stats.mttaMs)}
        note="Last 30 days"
      />
      <StatTile
        label="Mean time to resolve"
        value={formatDuration(stats.mttrMs)}
        note="Last 30 days"
      />
    </dl>
  );
}

function MonitorTable({ monitors }) {
  if (monitors.length === 0) {
    return (
      <p className="card">
        No monitors yet. Add a URL and PulseWatch will check it every minute.
      </p>
    );
  }
  return (
    <div className="card table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Status</th>
            <th scope="col">Name</th>
            <th scope="col">Uptime (24h)</th>
            <th scope="col">Response (24h)</th>
            <th scope="col">Last checked</th>
          </tr>
        </thead>
        <tbody>
          {monitors.map((monitor) => (
            <tr key={monitor.id}>
              <td>
                <StateBadge state={monitor.state} />
              </td>
              <td>
                <Link to={`/monitors/${monitor.id}`}>{monitor.name}</Link>
              </td>
              <td>{formatUptime(monitor.last24h.uptime)}</td>
              <td>{formatResponseTime(monitor.last24h.averageResponseMs)}</td>
              <td>{monitor.lastCheckedAt ? formatDateTime(monitor.lastCheckedAt) : 'Not yet'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function Dashboard() {
  usePageTitle('Dashboard');
  const [isAdding, setIsAdding] = useState(false);
  const { data: user } = useMe();
  const dashboard = useQuery({ queryKey: ['dashboard'], queryFn: () => api.get('/dashboard') });
  const monitors = useQuery({
    queryKey: ['monitors'],
    queryFn: async () => (await api.get('/monitors')).monitors,
  });

  return (
    <>
      <div className="row spread">
        <h1>Dashboard</h1>
        <div className="row">
          {user && <Link to={`/status/${user.statusSlug}`}>View public status page</Link>}
          {!isAdding && (
            <button type="button" className="primary" onClick={() => setIsAdding(true)}>
              Add monitor
            </button>
          )}
        </div>
      </div>
      {isAdding && <MonitorForm onDone={() => setIsAdding(false)} />}
      <QueryState query={dashboard}>{(stats) => <Summary stats={stats} />}</QueryState>
      <section className="stack">
        <h2>Monitors</h2>
        <QueryState query={monitors}>{(list) => <MonitorTable monitors={list} />}</QueryState>
      </section>
    </>
  );
}
