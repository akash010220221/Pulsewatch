import mongoose from 'mongoose';
import Check from '../models/Check.js';
import Incident from '../models/Incident.js';
import Monitor from '../models/Monitor.js';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Each range is averaged into points of this size, to keep charts small.
const RANGES = {
  '24h': { length: DAY, point: { unit: 'minute', binSize: 5 } },
  '7d': { length: 7 * DAY, point: { unit: 'hour', binSize: 1 } },
  '30d': { length: 30 * DAY, point: { unit: 'hour', binSize: 6 } },
};

export const RANGE_NAMES = Object.keys(RANGES);

const ago = (ms) => new Date(Date.now() - ms);

// Response times count successful checks only, because a failing site often
// answers unusually fast.
const TOTALS = {
  checks: { $sum: 1 },
  successes: { $sum: { $cond: ['$ok', 1, 0] } },
  responseMs: { $sum: { $cond: ['$ok', '$responseTimeMs', 0] } },
};

// Null means there is no data, which is not the same as 0%.
function summarize({ checks = 0, successes = 0, responseMs = 0 } = {}) {
  return {
    // Rounded down, so 100% always means that no check failed.
    uptime: checks ? Math.floor((successes * 10_000) / checks) / 100 : null,
    averageResponseMs: successes ? Math.round(responseMs / successes) : null,
  };
}

function addTotals(rows) {
  const total = { checks: 0, successes: 0, responseMs: 0 };
  for (const row of rows) {
    for (const key of Object.keys(total)) total[key] += row[key];
  }
  return total;
}

function totalsByMonitor(monitorIds) {
  return Check.aggregate([
    { $match: { monitorId: { $in: monitorIds }, checkedAt: { $gte: ago(DAY) } } },
    { $group: { _id: '$monitorId', ...TOTALS } },
  ]);
}

// Returns a function that gives the last 24 hours' stats for one of the monitors.
export async function getDailyStats(monitors) {
  const rows = await totalsByMonitor(monitors.map((monitor) => monitor._id));
  const byId = new Map(rows.map((row) => [row._id.toString(), row]));
  return (monitor) => summarize(byId.get(monitor._id.toString()));
}

// The caller must already have checked that the user owns the monitor.
export async function getMonitorStats(monitor, range) {
  const { length, point } = RANGES[range];
  const rows = await Check.aggregate([
    { $match: { monitorId: monitor._id, checkedAt: { $gte: ago(length) } } },
    { $group: { _id: { $dateTrunc: { date: '$checkedAt', ...point } }, ...TOTALS } },
    { $sort: { _id: 1 } },
  ]);
  return {
    range,
    ...summarize(addTotals(rows)),
    points: rows.map((row) => ({ time: row._id, ...summarize(row) })),
  };
}

// Mean time to acknowledge and to resolve, for incidents opened in the last 30 days.
async function getIncidentTimes(userId) {
  // $subtract gives null when either date is missing, and $avg ignores nulls, so
  // incidents not yet acknowledged or resolved are left out.
  const [times] = await Incident.aggregate([
    {
      $match: {
        // Unlike find(), aggregate() does not convert strings to ObjectIds.
        userId: new mongoose.Types.ObjectId(userId),
        openedAt: { $gte: ago(30 * DAY) },
      },
    },
    {
      $group: {
        _id: null,
        mttaMs: { $avg: { $subtract: ['$acknowledgedAt', '$openedAt'] } },
        mttrMs: { $avg: { $subtract: ['$resolvedAt', '$openedAt'] } },
      },
    },
  ]);
  const round = (ms) => (ms == null ? null : Math.round(ms));
  return { mttaMs: round(times?.mttaMs), mttrMs: round(times?.mttrMs) };
}

export async function getDashboard(userId) {
  const monitors = await Monitor.find({ userId });
  const [totals, openIncidents, incidentTimes] = await Promise.all([
    totalsByMonitor(monitors.map((monitor) => monitor._id)),
    Incident.countDocuments({ userId, status: 'open' }),
    getIncidentTimes(userId),
  ]);

  const counts = { total: monitors.length, up: 0, failing: 0, down: 0, pending: 0, paused: 0 };
  for (const monitor of monitors) counts[monitor.state]++;

  return { monitors: counts, openIncidents, ...summarize(addTotals(totals)), ...incidentTimes };
}
