import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { api } from '../api.js';
import { formatDateTime, formatDuration } from '../format.js';
import StateBadge from './StateBadge.jsx';
import { useToast } from './Toast.jsx';

function incidentState({ status, acknowledgedAt }) {
  return status === 'open' && acknowledgedAt ? 'acknowledged' : status;
}

function Acknowledgement({ incident }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const acknowledge = useMutation({
    mutationFn: () => api.post(`/incidents/${incident.id}/acknowledge`),
    onSuccess: () => toast('Incident acknowledged'),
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

function Duration({ incident }) {
  const end = incident.resolvedAt ? new Date(incident.resolvedAt) : new Date();
  return formatDuration(end - new Date(incident.openedAt));
}

export default function IncidentTable({ incidents, showMonitor = false }) {
  return (
    <div className="table-card responsive">
      <table>
        <thead>
          <tr>
            <th scope="col">Status</th>
            {showMonitor && <th scope="col">Monitor</th>}
            <th scope="col">Cause</th>
            <th scope="col">Opened</th>
            <th scope="col">Acknowledged</th>
            <th scope="col">Resolved</th>
            <th scope="col">Duration</th>
          </tr>
        </thead>
        <tbody>
          {incidents.map((incident) => (
            <tr key={incident.id}>
              <td data-label="Status">
                <StateBadge state={incidentState(incident)} />
              </td>
              {showMonitor && (
                <td data-label="Monitor">
                  {incident.monitor ? (
                    <Link to={`/monitors/${incident.monitor.id}`}>{incident.monitor.name}</Link>
                  ) : (
                    <span className="muted">Deleted</span>
                  )}
                </td>
              )}
              <td data-label="Cause">{incident.cause}</td>
              <td data-label="Opened">{formatDateTime(incident.openedAt)}</td>
              <td data-label="Acknowledged">
                <Acknowledgement incident={incident} />
              </td>
              <td data-label="Resolved">
                {incident.resolvedAt ? (
                  formatDateTime(incident.resolvedAt)
                ) : (
                  <span className="muted">Ongoing</span>
                )}
              </td>
              <td data-label="Duration">
                <Duration incident={incident} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
