import mongoose from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Check from '../src/models/Check.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { recordResult } from '../src/services/incidentService.js';
import { updateMonitor } from '../src/services/monitorService.js';
import { useTestDatabase } from './helpers/db.js';

useTestDatabase();

const up = { ok: true, statusCode: 200, responseTimeMs: 80, error: null };
const down = { ok: false, statusCode: 500, responseTimeMs: 40, error: 'HTTP 500' };
const minute = (n) => new Date(Date.UTC(2026, 0, 1, 12, n));

let monitor;

beforeEach(async () => {
  monitor = await Monitor.create({
    userId: new mongoose.Types.ObjectId(),
    name: 'Example',
    url: 'https://example.com/',
  });
});

async function record(...results) {
  for (const result of results) await recordResult(monitor, result);
}

const state = async () => (await Monitor.findById(monitor._id)).state;

describe('recording', () => {
  it('saves the check and the latest result', async () => {
    await recordResult(monitor, down, minute(1));
    expect(await Check.findOne().lean()).toMatchObject({
      monitorId: monitor._id,
      checkedAt: minute(1),
      ...down,
    });
    expect(await Monitor.findById(monitor._id)).toMatchObject({
      consecutiveFailures: 1,
      lastCheckedAt: minute(1),
      lastResponseTimeMs: 40,
      lastError: 'HTTP 500',
    });
  });
});

describe('opening', () => {
  it('opens one incident at exactly the third failure in a row', async () => {
    await recordResult(monitor, down, minute(1));
    await recordResult(monitor, down, minute(2));
    expect(await Incident.countDocuments()).toBe(0);
    expect(await state()).toBe('failing');

    await recordResult(monitor, down, minute(3));
    expect(await state()).toBe('down');
    expect(await Incident.find().lean()).toMatchObject([
      {
        userId: monitor.userId,
        monitorId: monitor._id,
        status: 'open',
        openedAt: minute(3),
        acknowledgedAt: null,
        resolvedAt: null,
        cause: 'HTTP 500',
      },
    ]);
  });

  it('does not open another while one is open', async () => {
    await record(down, down, down);
    const first = await Incident.findOne().lean();
    await record(down, down);
    expect(await Incident.find().lean()).toEqual([first]);
  });

  it('starts counting again after a success', async () => {
    await record(down, down, up, down, down);
    expect(await Incident.countDocuments()).toBe(0);
  });

  it('opens only one when failures are recorded at the same time', async () => {
    await record(down, down);
    await Promise.all(Array.from({ length: 5 }, () => recordResult(monitor, down)));
    expect(await Incident.countDocuments()).toBe(1);
  });

  it('opens a missed incident on the next failure', async () => {
    await Monitor.updateOne({ _id: monitor._id }, { consecutiveFailures: 3 });
    await record(down);
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);
  });
});

describe('recovery', () => {
  it('resolves the incident on the first success', async () => {
    await record(down, down, down);
    await recordResult(monitor, up, minute(9));
    expect(await Incident.find()).toMatchObject([{ status: 'resolved', resolvedAt: minute(9) }]);
    expect(await state()).toBe('up');
  });

  it('leaves resolved incidents alone and opens a new one for a new outage', async () => {
    await record(down, down, down);
    await recordResult(monitor, up, minute(9));
    await record(up, down, down, down);
    const incidents = await Incident.find().sort({ _id: 1 });
    expect(incidents.map((incident) => incident.status)).toEqual(['resolved', 'open']);
    expect(incidents[0].resolvedAt).toEqual(minute(9));
  });

  it('keeps the acknowledged time', async () => {
    await record(down, down, down);
    await Incident.updateOne({}, { acknowledgedAt: minute(5) });
    await record(down, up);
    expect(await Incident.find()).toMatchObject([
      { status: 'resolved', acknowledgedAt: minute(5) },
    ]);
  });

  it('waits for a success after a pause and resume', async () => {
    await record(down, down, down);
    const { userId, id } = monitor;
    await updateMonitor(userId, id, { isActive: false });
    await record(up);
    await updateMonitor(userId, id, { isActive: true });
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);

    await record(up);
    expect(await Incident.find()).toMatchObject([{ status: 'resolved' }]);
  });

  it('resolves when a new URL works', async () => {
    await record(down, down, down);
    const changed = await updateMonitor(monitor.userId, monitor.id, { url: 'https://b.test/' });
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);

    await recordResult(changed, up);
    expect(await Incident.find()).toMatchObject([{ status: 'resolved' }]);
  });

  it("does not touch another monitor's incident", async () => {
    await Incident.create({
      userId: monitor.userId,
      monitorId: new mongoose.Types.ObjectId(),
      openedAt: minute(0),
    });
    await record(up);
    expect(await Incident.countDocuments({ status: 'open' })).toBe(1);
  });
});

describe('results that no longer apply', () => {
  it.each([
    ['paused', () => Monitor.updateOne({ _id: monitor._id }, { isActive: false })],
    ['given a new URL', () => Monitor.updateOne({ _id: monitor._id }, { url: 'https://b.test/' })],
    ['deleted', () => Monitor.deleteOne({ _id: monitor._id })],
  ])('are dropped when the monitor was %s during the check', async (_, change) => {
    await record(down, down);
    await change();
    await record(down);
    expect(await Check.countDocuments()).toBe(2);
    expect(await Incident.countDocuments()).toBe(0);
  });

  it('leave no incident when the monitor is deleted while one is being opened', async () => {
    await record(down, down);
    const spy = vi.spyOn(Check, 'create').mockImplementationOnce(async () => {
      await Monitor.deleteOne({ _id: monitor._id });
    });
    await record(down);
    spy.mockRestore();
    expect(await Incident.countDocuments()).toBe(0);
  });
});
