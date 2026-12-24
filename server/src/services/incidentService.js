import Check from '../models/Check.js';
import Incident from '../models/Incident.js';
import Monitor, { FAILURE_THRESHOLD } from '../models/Monitor.js';
import { httpError } from '../utils/httpError.js';

const DUPLICATE_KEY = 11000;
const PAGE_SIZE = 20;
const MONITOR_NAME = { path: 'monitorId', select: 'name' };

// Newest first. `status` and `monitorId` are optional filters.
export async function listIncidents(userId, { status, monitorId, page }) {
  const filter = { userId, ...(status && { status }), ...(monitorId && { monitorId }) };
  const [incidents, total] = await Promise.all([
    Incident.find(filter)
      .sort({ openedAt: -1, _id: -1 })
      .skip((page - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .populate(MONITOR_NAME),
    Incident.countDocuments(filter),
  ]);
  return { incidents, total, page, pageSize: PAGE_SIZE };
}

export async function acknowledgeIncident(userId, incidentId) {
  // Matching only unacknowledged incidents keeps the first timestamp.
  const acknowledged = await Incident.findOneAndUpdate(
    { _id: incidentId, userId, status: 'open', acknowledgedAt: null },
    { $set: { acknowledgedAt: new Date() } },
    { returnDocument: 'after' },
  ).populate(MONITOR_NAME);
  if (acknowledged) return acknowledged;

  const incident = await Incident.findOne({ _id: incidentId, userId }).populate(MONITOR_NAME);
  if (!incident) throw httpError(404, 'Not found');
  if (incident.status === 'resolved') throw httpError(409, 'This incident is already resolved');
  return incident;
}

async function openIncident(monitor, openedAt) {
  const { _id: monitorId, userId, lastError: cause } = monitor;
  try {
    // Does nothing if the monitor already has an open incident.
    await Incident.updateOne(
      { monitorId, status: 'open' },
      { $setOnInsert: { userId, openedAt, cause } },
      // Otherwise Mongoose would change updatedAt on every failed check.
      { upsert: true, timestamps: { createdAt: true, updatedAt: false } },
    );
  } catch (err) {
    // The unique index stopped a second incident opened at the same moment.
    if (err.code !== DUPLICATE_KEY) throw err;
  }

  // The monitor may have been deleted, with its incidents, just before the insert.
  if (!(await Monitor.exists({ _id: monitorId }))) await Incident.deleteMany({ monitorId });
}

function resolveIncident(monitorId, resolvedAt) {
  return Incident.updateOne(
    { monitorId, status: 'open' },
    { $set: { status: 'resolved', resolvedAt } },
  );
}

// Saves a result from checkUrl. `monitor` is the monitor as it was when the check started.
export async function recordResult(monitor, result, checkedAt = new Date()) {
  const { ok, statusCode, responseTimeMs, error } = result;
  const latest = { lastCheckedAt: checkedAt, lastResponseTimeMs: responseTimeMs, lastError: error };

  // No match means it was paused, deleted or given a new URL during the check,
  // so the result no longer applies.
  const updated = await Monitor.findOneAndUpdate(
    { _id: monitor._id, isActive: true, url: monitor.url },
    ok
      ? { $set: { ...latest, consecutiveFailures: 0 } }
      : { $set: latest, $inc: { consecutiveFailures: 1 } },
    { returnDocument: 'after', timestamps: false },
  );
  if (!updated) return;

  await Check.create({ monitorId: monitor._id, checkedAt, ok, statusCode, responseTimeMs, error });

  // Both steps run on every matching check, not only when the state changes, so
  // one missed because of a crash is made up by the next check.
  if (ok) {
    await resolveIncident(monitor._id, checkedAt);
  } else if (updated.consecutiveFailures >= FAILURE_THRESHOLD) {
    await openIncident(updated, checkedAt);
  }
}
