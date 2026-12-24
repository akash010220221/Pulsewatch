import Incident from '../models/Incident.js';
import Monitor from '../models/Monitor.js';
import User from '../models/User.js';
import { httpError } from '../utils/httpError.js';
import { getDailyStats } from './statsService.js';

const MAX_INCIDENTS = 10;

function publicState(monitor, hasOpenIncident) {
  if (monitor.state === 'paused') return 'paused';
  // After a URL change the failure count restarts while the incident is still open.
  if (hasOpenIncident) return 'down';
  // One or two failures are not a confirmed outage, so visitors still see "up".
  return monitor.state === 'failing' ? 'up' : monitor.state;
}

function overallState(states) {
  if (states.includes('down')) return 'down';
  return states.includes('up') ? 'up' : 'unknown';
}

// Anyone with the link can read this. List every field by hand, and never add
// URLs, IDs, emails or incident causes, which can contain a hostname.
export async function getPublicStatus(statusSlug) {
  const user = await User.findOne({ statusSlug });
  if (!user) throw httpError(404, 'Not found');

  const monitors = await Monitor.find({ userId: user._id, isPublic: true }).sort({
    name: 1,
    _id: 1,
  });
  const names = new Map(monitors.map((monitor) => [monitor.id, monitor.name]));
  const filter = { userId: user._id, monitorId: { $in: [...names.keys()] } };
  const [dailyStats, incidents, openIncidents] = await Promise.all([
    getDailyStats(monitors),
    Incident.find(filter).sort({ openedAt: -1, _id: -1 }).limit(MAX_INCIDENTS),
    Incident.find({ ...filter, status: 'open' }).select('monitorId'),
  ]);
  const withOpenIncident = new Set(openIncidents.map(({ monitorId }) => monitorId.toString()));
  const publicMonitors = monitors.map((monitor) => ({
    name: monitor.name,
    state: publicState(monitor, withOpenIncident.has(monitor.id)),
    uptime24h: dailyStats(monitor).uptime,
  }));

  return {
    state: overallState(publicMonitors.map((monitor) => monitor.state)),
    monitors: publicMonitors,
    incidents: incidents.map((incident) => ({
      monitorName: names.get(incident.monitorId.toString()),
      openedAt: incident.openedAt,
      resolvedAt: incident.resolvedAt,
    })),
  };
}
