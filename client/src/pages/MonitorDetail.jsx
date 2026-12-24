import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import IncidentTable from '../components/IncidentTable.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import QueryState from '../components/QueryState.jsx';
import ResponseChart from '../components/ResponseChart.jsx';
import StateBadge from '../components/StateBadge.jsx';
import StatTile from '../components/StatTile.jsx';
import { formatDateTime, formatResponseTime, formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

const RANGES = [
  ['24h', '24 hours'],
  ['7d', '7 days'],
  ['30d', '30 days'],
];

function MonitorHeader({ monitor }) {
  usePageTitle(monitor.name);
  const [isEditing, setIsEditing] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => api.patch(`/monitors/${monitor.id}`, { isActive: !monitor.isActive }),
    onSuccess: ({ monitor: saved }) => {
      queryClient.setQueryData(['monitors', saved.id], saved);
      queryClient.invalidateQueries();
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/monitors/${monitor.id}`),
    onSuccess: () => {
      // Otherwise the dashboard would list it until its next refresh.
      queryClient.setQueryData(['monitors'], (list) =>
        list?.filter(({ id }) => id !== monitor.id),
      );
      navigate('/', { replace: true });
    },
  });
  const error = toggle.error ?? remove.error;

  function handleDelete() {
    const question = `Delete "${monitor.name}" with all its checks and incidents? This cannot be undone.`;
    if (window.confirm(question)) remove.mutate();
  }

  return (
    <>
      <div className="row spread">
        <div>
          <h1>{monitor.name}</h1>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="long-text">
            {monitor.url}
          </a>
        </div>
        <div className="row">
          <button type="button" onClick={() => setIsEditing(true)} disabled={isEditing}>
            Edit
          </button>
          <button type="button" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
            {monitor.isActive ? 'Pause' : 'Resume'}
          </button>
          <button
            type="button"
            className="danger"
            onClick={handleDelete}
            disabled={remove.isPending}
          >
            Delete
          </button>
        </div>
      </div>
      <div className="row">
        <StateBadge state={monitor.state} />
        <span className="muted">
          {monitor.lastCheckedAt
            ? `Last checked ${formatDateTime(monitor.lastCheckedAt)}`
            : 'Waiting for the first check, which can take a minute'}
        </span>
        {monitor.lastError && <span>Last error: {monitor.lastError}</span>}
      </div>
      {error && (
        <p className="error-text" role="alert">
          {error.message}
        </p>
      )}
      {isEditing && <MonitorForm monitor={monitor} onDone={() => setIsEditing(false)} />}
    </>
  );
}

function MonitorStats({ monitorId }) {
  const [range, setRange] = useState('24h');
  const stats = useQuery({
    queryKey: ['monitors', monitorId, 'stats', range],
    queryFn: async () => {
      const data = await api.get(`/monitors/${monitorId}/stats?range=${range}`);
      return { ...data, loadedAt: Date.now() };
    },
    // Keeps the old chart in place while a new range loads.
    placeholderData: keepPreviousData,
  });

  return (
    <section className="stack">
      <div className="row" role="group" aria-label="Time range">
        {RANGES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={range === value}
            onClick={() => setRange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <QueryState query={stats}>
        {(data) => (
          <div className={`stack ${stats.isPlaceholderData ? 'is-loading' : ''}`}>
            <dl className="stats">
              <StatTile label="Uptime" value={formatUptime(data.uptime)} />
              <StatTile
                label="Average response"
                value={formatResponseTime(data.averageResponseMs)}
                note="Successful checks only"
              />
            </dl>
            <div className="card stack">
              <h2>Response time</h2>
              {data.points.length > 0 ? (
                <ResponseChart range={data.range} points={data.points} end={data.loadedAt} />
              ) : (
                <p className="muted">No checks in this period.</p>
              )}
            </div>
          </div>
        )}
      </QueryState>
    </section>
  );
}

function MonitorIncidents({ monitorId }) {
  const incidents = useQuery({
    queryKey: ['incidents', { monitorId }],
    queryFn: () => api.get(`/incidents?monitorId=${monitorId}`),
  });
  return (
    <section className="stack">
      <h2>Recent incidents</h2>
      <QueryState query={incidents}>
        {(data) =>
          data.incidents.length > 0 ? (
            <IncidentTable incidents={data.incidents} />
          ) : (
            <p className="card">No incidents for this monitor.</p>
          )
        }
      </QueryState>
    </section>
  );
}

export default function MonitorDetail() {
  const { id } = useParams();
  const monitor = useQuery({
    queryKey: ['monitors', id],
    queryFn: async () => (await api.get(`/monitors/${encodeURIComponent(id)}`)).monitor,
  });

  if (monitor.error?.status === 404) {
    return (
      <>
        <h1>Monitor not found</h1>
        <p>
          It may have been deleted. <Link to="/">Go to the dashboard</Link>
        </p>
      </>
    );
  }
  return (
    <QueryState query={monitor}>
      {(data) => (
        <>
          <MonitorHeader monitor={data} />
          <MonitorStats monitorId={data.id} />
          <MonitorIncidents monitorId={data.id} />
        </>
      )}
    </QueryState>
  );
}
