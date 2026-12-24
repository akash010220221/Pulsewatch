import * as incidentService from '../services/incidentService.js';

function toResponse(incident) {
  // The service replaces monitorId with the monitor, or null if it was just deleted.
  const monitor = incident.monitorId;
  return {
    id: incident.id,
    monitor: monitor && { id: monitor.id, name: monitor.name },
    status: incident.status,
    cause: incident.cause,
    openedAt: incident.openedAt,
    acknowledgedAt: incident.acknowledgedAt,
    resolvedAt: incident.resolvedAt,
  };
}

export async function list(req, res) {
  const result = await incidentService.listIncidents(req.userId, req.valid.query);
  res.json({ ...result, incidents: result.incidents.map(toResponse) });
}

export async function acknowledge(req, res) {
  const incident = await incidentService.acknowledgeIncident(req.userId, req.params.id);
  res.json({ incident: toResponse(incident) });
}
