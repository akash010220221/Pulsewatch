import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api.js';
import { useMe } from '../auth.js';
import CopyStatusLink from '../components/CopyStatusLink.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Icon from '../components/Icon.jsx';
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

function OutageAlert({ stats }) {
  const { down } = stats.monitors;
  if (down === 0) return null;
  return (
    <div className="notice" role="alert">
      <span>
        <Icon name="alert" />
        <strong>{down === 1 ? '1 monitor is down' : `${down} monitors are down`}</strong>
      </span>
      <Link to="/incidents?status=open">View open incidents</Link>
    </div>
  );
}

function MonitorTable({ monitors }) {
  return (
    <div className="table-card responsive">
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
              <td data-label="Status">
                <StateBadge state={monitor.state} />
              </td>
              <td data-label="Name" className="long-text">
                <Link to={`/monitors/${monitor.id}`}>{monitor.name}</Link>
              </td>
              <td data-label="Uptime (24h)">{formatUptime(monitor.last24h.uptime)}</td>
              <td data-label="Response (24h)">
                {formatResponseTime(monitor.last24h.averageResponseMs)}
              </td>
              <td data-label="Last checked">
                {monitor.lastCheckedAt ? formatDateTime(monitor.lastCheckedAt) : 'Not yet'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const STATE_FILTERS = ['up', 'failing', 'down', 'pending', 'paused'];

function MonitorList({ monitors, onAdd }) {
  const [search, setSearch] = useState('');
  const [state, setState] = useState('');

  if (monitors.length === 0) {
    return (
      <EmptyState
        title="No monitors yet"
        action={
          <button type="button" className="primary" onClick={onAdd}>
            <Icon name="plus" /> Add your first monitor
          </button>
        }
      >
        Add the address of a website or API. PulseWatch checks it every minute and opens an
        incident after 3 failed checks in a row.
      </EmptyState>
    );
  }

  const text = search.trim().toLowerCase();
  const shown = monitors.filter(
    (monitor) =>
      (!state || monitor.state === state) &&
      (monitor.name.toLowerCase().includes(text) || monitor.url.toLowerCase().includes(text)),
  );
  return (
    <>
      <div className="filters">
        <input
          type="search"
          aria-label="Search monitors"
          placeholder="Search by name or URL"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Filter by status"
          value={state}
          onChange={(event) => setState(event.target.value)}
        >
          <option value="">All statuses</option>
          {STATE_FILTERS.map((value) => (
            <option key={value} value={value}>
              {value[0].toUpperCase() + value.slice(1)}
            </option>
          ))}
        </select>
      </div>
      {shown.length > 0 ? (
        <MonitorTable monitors={shown} />
      ) : (
        <EmptyState title="No matching monitors">Try another search or status.</EmptyState>
      )}
    </>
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
          {user && <CopyStatusLink slug={user.statusSlug} />}
          <button type="button" className="primary" onClick={() => setIsAdding(true)}>
            <Icon name="plus" /> Add monitor
          </button>
        </div>
      </div>
      {isAdding && <MonitorForm onDone={() => setIsAdding(false)} />}
      <QueryState query={dashboard} height={220}>
        {(stats) => (
          <>
            <OutageAlert stats={stats} />
            <Summary stats={stats} />
          </>
        )}
      </QueryState>
      <section className="stack">
        <h2>Monitors</h2>
        <QueryState query={monitors} height={240}>
          {(list) => <MonitorList monitors={list} onAdd={() => setIsAdding(true)} />}
        </QueryState>
      </section>
    </>
  );
}
