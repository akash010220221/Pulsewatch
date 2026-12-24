import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api.js';
import { formatDateTime, formatDuration } from '../format.js';
import StateBadge from './StateBadge.jsx';

function incidentState({ status, acknowledgedAt }) {
  return status === 'open' && acknowledgedAt ? 'acknowledged' : status;
}

function Acknowledgement({ incident }) {
  const queryClient = useQueryClient();
  const acknowledge = useMutation({
    mutationFn: () => api.post(`/incidents/${incident.id}/acknowledge`),
    // Refreshes after an error too, because the incident may have just been resolved.
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['incidents'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });

  if (incident.acknowledgedAt) return formatDateTime(incident.acknowledgedAt);
  if (incident.status === 'resolved') return <span className="muted">Not acknowledged</span>;
  return (
    <>
      <button
        type="button"
        onClick={() => acknowledge.mutate()}
        disabled={acknowledge.isPending}
        aria-label={`Acknowledge incident for ${incident.monitor?.name ?? 'deleted monitor'}`}
      >
        Acknowledge
      </button>
      {acknowledge.error && (
        <p className="error-text" role="alert">
          {acknowledge.error.message}
        </p>
      )}
    </>
  );
}

export default function IncidentTable({ incidents, showMonitor = false }) {
  return (
    <div className="card table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Status</th>
            {showMonitor && <th scope="col">Monitor</th>}
            <th scope="col">Cause</th>
            <th scope="col">Opened</th>
            <th scope="col">Acknowledged</th>
            <th scope="col">Resolved</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident.id}>
              <td>
                <StateBadge state={incidentState(incident)} />
              </td>
              {showMonitor && (
                <td>
                  {incident.monitor ? (
                    <Link to={`/monitors/${incident.monitor.id}`}>{incident.monitor.name}</Link>
                  ) : (
                    <span className="muted">Deleted</span>
                  )}
                </td>
              )}
              <td>{incident.cause}</td>
              <td>{formatDateTime(incident.openedAt)}</td>
              <td>
                <Acknowledgement incident={incident} />
              </td>
              <td>
                {incident.resolvedAt ? (
                  <>
                    {formatDateTime(incident.resolvedAt)}{' '}
                    <span className="muted">
                      (after {formatDuration(new Date(incident.resolvedAt) - new Date(incident.openedAt))})
                    </span>
                  </>
                ) : (
                  <span className="muted">Ongoing</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
