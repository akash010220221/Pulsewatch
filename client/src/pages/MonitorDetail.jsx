import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api.js';
import Dialog from '../components/Dialog.jsx';
import EmptyState from '../components/EmptyState.jsx';
import IncidentTable from '../components/IncidentTable.jsx';
import MonitorForm from '../components/MonitorForm.jsx';
import QueryState from '../components/QueryState.jsx';
import ResponseChart from '../components/ResponseChart.jsx';
import StateBadge from '../components/StateBadge.jsx';
import StatTile from '../components/StatTile.jsx';
import { useToast } from '../components/Toast.jsx';
import UptimeBar from '../components/UptimeBar.jsx';
import { formatDateTime, formatResponseTime, formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

const DAY = 24 * 60 * 60 * 1000;

const RANGES = [
  ['24h', '24 hours', DAY],
  ['7d', '7 days', 7 * DAY],
  ['30d', '30 days', 30 * DAY],
];

function MonitorHeader({ monitor }) {
  usePageTitle(monitor.name);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toggle = useMutation({
    mutationFn: () => api.patch(`/monitors/${monitor.id}`, { isActive: !monitor.isActive }),
    onSuccess: ({ monitor: saved }) => {
      queryClient.setQueryData(['monitors', saved.id], saved);
      queryClient.invalidateQueries();
      toast(saved.isActive ? 'Monitor resumed' : 'Monitor paused');
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/monitors/${monitor.id}`),
    onSuccess: () => {
      // Otherwise the dashboard would list it until its next refresh.
      queryClient.setQueryData(['monitors'], (list) =>
        list?.filter(({ id }) => id !== monitor.id),
      );
      toast('Monitor deleted');
      navigate('/dashboard', { replace: true });
    },
  });
  return (
    <>
      <div className="row spread">
        <div>
          <div className="row">
            <h1>{monitor.name}</h1>
            <StateBadge state={monitor.state} />
          </div>
          <a href={monitor.url} target="_blank" rel="noreferrer" className="long-text">
            {monitor.url}
          </a>
        </div>
        <div className="row">
          <button type="button" onClick={() => setIsEditing(true)}>
            Edit
          </button>
          <button type="button" onClick={() => toggle.mutate()} disabled={toggle.isPending}>
            {monitor.isActive ? 'Pause' : 'Resume'}
          </button>
          <button type="button" className="danger" onClick={() => setIsDeleting(true)}>
            Delete
          </button>
        </div>
      </div>
      <div className="row">
        <span className="muted">
          {monitor.lastCheckedAt
            ? `Last checked ${formatDateTime(monitor.lastCheckedAt)}`
            : 'Waiting for the first check, which can take a minute'}
        </span>
        {monitor.lastError && <span>Last error: {monitor.lastError}</span>}
      </div>
      {toggle.error && (
        <p className="error-text" role="alert">
          {toggle.error.message}
        </p>
      )}
      {isEditing && <MonitorForm monitor={monitor} onDone={() => setIsEditing(false)} />}
      {isDeleting && (
        <Dialog title="Delete this monitor?" onClose={() => setIsDeleting(false)}>
          <p>
            <strong>{monitor.name}</strong> will be deleted with all its checks and incidents. This
            cannot be undone.
          </p>
          {remove.error && (
            <p className="error-text" role="alert">
              {remove.error.message}
            </p>
          )}
          <div className="row">
            <button
              type="button"
              className="danger"
              onClick={() => remove.mutate()}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Deleting…' : 'Delete monitor'}
            </button>
            <button type="button" data-autofocus onClick={() => setIsDeleting(false)}>
              Keep it
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function MonitorStats({ monitorId }) {
  const [range, setRange] = useState('24h');
  const lengthOf = (name) => RANGES.find(([value]) => value === name)[2];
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
      <div>
        <div className="segments" role="group" aria-label="Time range">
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
      </div>
      <QueryState query={stats} height={480}>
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
            {data.points.length > 0 && (
              <div className="card stack">
                <h2>Uptime history</h2>
                <UptimeBar
                  points={data.points}
                  start={data.loadedAt - lengthOf(data.range)}
                  end={data.loadedAt}
                  uptime={data.uptime}
                />
                <p className="muted small">
                  Oldest to newest. Green: every check passed. Amber: some failed. Red: all failed.
                  Grey: no checks.
                </p>
              </div>
            )}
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
            <EmptyState title="No incidents">
              One opens here if this monitor fails 3 checks in a row.
            </EmptyState>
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
          It may have been deleted. <Link to="/dashboard">Go to the dashboard</Link>
        </p>
      </>
    );
  }
  return (
    <QueryState query={monitor} height={400}>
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
