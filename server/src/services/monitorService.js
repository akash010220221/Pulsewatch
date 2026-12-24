import Check from '../models/Check.js';
import Incident from '../models/Incident.js';
import Monitor from '../models/Monitor.js';
import { httpError } from '../utils/httpError.js';

// All users share the checker, so one account must not be able to fill it.
export const MAX_MONITORS_PER_USER = 50;

const NO_RESULTS = {
  consecutiveFailures: 0,
  lastCheckedAt: null,
  lastResponseTimeMs: null,
  lastError: null,
};

// Another user's monitor gets the same answer as one that does not exist.
function orNotFound(monitor) {
  if (!monitor) throw httpError(404, 'Not found');
  return monitor;
}

export function listMonitors(userId) {
  return Monitor.find({ userId }).sort({ createdAt: -1 });
}

export async function createMonitor(userId, { name, url, isPublic }) {
  const monitor = await Monitor.create({ userId, name, url, isPublic });
  // Counting after saving means simultaneous requests cannot get past the limit.
  if ((await Monitor.countDocuments({ userId })) > MAX_MONITORS_PER_USER) {
    await deleteMonitor(userId, monitor.id);
    throw httpError(409, `You can have up to ${MAX_MONITORS_PER_USER} monitors`);
  }
  return monitor;
}

export async function getMonitor(userId, monitorId) {
  return orNotFound(await Monitor.findOne({ _id: monitorId, userId }));
}

export async function updateMonitor(userId, monitorId, changes) {
  const filter = { _id: monitorId, userId };
  const options = { returnDocument: 'after', runValidators: true };

  // Results for the old URL say nothing about the new one.
  if (changes.url) {
    const monitor = await Monitor.findOneAndUpdate(
      { ...filter, url: { $ne: changes.url } },
      { $set: { ...changes, ...NO_RESULTS } },
      options,
    );
    if (monitor) return monitor;
  }

  return orNotFound(await Monitor.findOneAndUpdate(filter, { $set: changes }, options));
}

export async function deleteMonitor(userId, monitorId) {
  // The monitor goes first so that a check in progress cannot record a result for it.
  orNotFound(await Monitor.findOneAndDelete({ _id: monitorId, userId }));
  await Promise.all([Check.deleteMany({ monitorId }), Incident.deleteMany({ monitorId, userId })]);
}
