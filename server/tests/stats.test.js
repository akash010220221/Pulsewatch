import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import Check from '../src/models/Check.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { useTestDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

useTestDatabase();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);

const noData = { uptime: null, averageResponseMs: null };

let ana;
let bob;
let monitor;

beforeEach(async () => {
  ana = await createUser();
  bob = await createUser();
  monitor = await addMonitor(ana);
});

function addMonitor(owner, fields) {
  return Monitor.create({
    userId: owner.user.id,
    name: 'Shop',
    url: 'https://example.com/',
    ...fields,
  });
}

// A number is a successful check's response time. Null is a failed check.
function addChecks(target, responseTimes, checkedAt = ago(HOUR)) {
  return Check.create(
    responseTimes.map((ms) => ({
      monitorId: target.id,
      checkedAt,
      ok: ms !== null,
      responseTimeMs: ms,
    })),
  );
}

describe('monitor list', () => {
  it("gives each monitor's own figures for the last 24 hours", async () => {
    const empty = await addMonitor(ana, { name: 'Empty' });
    const other = await addMonitor(ana, { name: 'Other' });
    await addChecks(monitor, [100, 200, 300, null]);
    await addChecks(monitor, [null, null], ago(25 * HOUR));
    await addChecks(other, [50]);

    const res = await ana.agent.get('/api/monitors');
    const stats = Object.fromEntries(res.body.monitors.map(({ id, last24h }) => [id, last24h]));
    expect(stats).toEqual({
      [monitor.id]: { uptime: 75, averageResponseMs: 200 },
      [other.id]: { uptime: 100, averageResponseMs: 50 },
      [empty.id]: noData,
    });
  });

  it('leaves failed checks out of the average response time', async () => {
    await addChecks(monitor, [200]);
    await Check.create({
      monitorId: monitor.id,
      checkedAt: ago(HOUR),
      ok: false,
      statusCode: 500,
      responseTimeMs: 2,
    });
    const res = await ana.agent.get('/api/monitors');
    expect(res.body.monitors[0].last24h).toEqual({ uptime: 50, averageResponseMs: 200 });
  });

  it('shows 0% when every check failed', async () => {
    await addChecks(monitor, [null, null]);
    const res = await ana.agent.get('/api/monitors');
    expect(res.body.monitors[0].last24h).toEqual({ uptime: 0, averageResponseMs: null });
  });

  it('never rounds up to 100%', async () => {
    const at = ago(HOUR);
    await Check.insertMany(
      Array.from({ length: 30_000 }, (_, i) => ({
        monitorId: monitor._id,
        checkedAt: at,
        ok: i > 0,
        responseTimeMs: 10,
      })),
    );
    const res = await ana.agent.get('/api/monitors');
    expect(res.body.monitors[0].last24h.uptime).toBe(99.99);
  });
});

describe('monitor stats', () => {
  const getStats = (agent, query = '') => agent.get(`/api/monitors/${monitor.id}/stats${query}`);

  it.each([
    ['24h', 5 * MINUTE],
    ['7d', HOUR],
    ['30d', 6 * HOUR],
  ])('averages %s into points of the right size', async (range, size) => {
    // The start of a point that finished within the last day.
    const start = Math.floor((Date.now() - 2 * size) / size) * size;
    await addChecks(monitor, [100], new Date(start));
    await addChecks(monitor, [201, null], new Date(start + size - 1));
    await addChecks(monitor, [400], new Date(start + size));

    const res = await getStats(ana.agent, `?range=${range}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      range,
      uptime: 75,
      averageResponseMs: 234,
      points: [
        { time: new Date(start).toISOString(), uptime: 66.66, averageResponseMs: 151 },
        { time: new Date(start + size).toISOString(), uptime: 100, averageResponseMs: 400 },
      ],
    });
  });

  it('includes only checks inside the range, which defaults to 24h', async () => {
    await addChecks(monitor, [100], ago(HOUR));
    await addChecks(monitor, [200], ago(2 * DAY));
    await addChecks(monitor, [300], ago(8 * DAY));

    const averages = [];
    for (const query of ['', '?range=7d', '?range=30d']) {
      averages.push((await getStats(ana.agent, query)).body.averageResponseMs);
    }
    expect(averages).toEqual([100, 150, 200]);
  });

  it('returns nulls and no points without data', async () => {
    const res = await getStats(ana.agent);
    expect(res.body).toEqual({ range: '24h', ...noData, points: [] });
  });

  it("rejects an unknown range, another user's monitor and a missing login", async () => {
    expect((await getStats(ana.agent, '?range=1y')).status).toBe(400);
    expect((await getStats(bob.agent)).status).toBe(404);
    expect((await getStats(request(app))).status).toBe(401);
  });
});

describe('dashboard', () => {
  function addIncident(owner, target, openedAgo, { ackAfter, resolveAfter } = {}) {
    const openedAt = ago(openedAgo);
    const after = (ms) => (ms === undefined ? null : new Date(openedAt.getTime() + ms));
    return Incident.create({
      userId: owner.user.id,
      monitorId: target.id,
      status: resolveAfter === undefined ? 'open' : 'resolved',
      openedAt,
      acknowledgedAt: after(ackAfter),
      resolvedAt: after(resolveAfter),
    });
  }

  it('returns zeros and nulls for a new account', async () => {
    const res = await bob.agent.get('/api/dashboard');
    expect(res.body).toEqual({
      monitors: { total: 0, up: 0, failing: 0, down: 0, pending: 0, paused: 0 },
      openIncidents: 0,
      ...noData,
      mttaMs: null,
      mttrMs: null,
    });
  });

  it('averages acknowledge and resolve times over the last 30 days', async () => {
    // Acknowledged and resolved.
    await addIncident(ana, monitor, DAY, { ackAfter: 2 * MINUTE, resolveAfter: 10 * MINUTE });
    // Resolved without being acknowledged, so it counts towards MTTR only.
    await addIncident(ana, monitor, 2 * DAY, { resolveAfter: 30 * MINUTE });
    // Still open, so it counts towards MTTA only.
    await addIncident(ana, monitor, HOUR, { ackAfter: 4 * MINUTE });
    // Too old.
    await addIncident(ana, monitor, 31 * DAY, { ackAfter: DAY, resolveAfter: DAY });
    // Another user's.
    const bobMonitor = await addMonitor(bob);
    await addIncident(bob, bobMonitor, DAY, { ackAfter: HOUR, resolveAfter: HOUR });

    const res = await ana.agent.get('/api/dashboard');
    expect(res.body).toMatchObject({
      openIncidents: 1,
      mttaMs: 3 * MINUTE,
      mttrMs: 20 * MINUTE,
    });
  });

  it("counts states and checks across the user's own monitors", async () => {
    const checked = { lastCheckedAt: new Date() };
    const up = await addMonitor(ana, checked);
    await addMonitor(ana, { ...checked, consecutiveFailures: 1 });
    const down = await addMonitor(ana, { ...checked, consecutiveFailures: 3 });
    await addMonitor(ana, { isActive: false });
    const bobMonitor = await addMonitor(bob, checked);
    await addChecks(up, [100, 100, 100]);
    await addChecks(down, [null]);
    await addChecks(bobMonitor, [null, null, null]);

    const res = await ana.agent.get('/api/dashboard');
    expect(res.body).toMatchObject({
      monitors: { total: 5, up: 1, failing: 1, down: 1, pending: 1, paused: 1 },
      uptime: 75,
      averageResponseMs: 100,
    });
  });

  it('returns 401 without a login', async () => {
    expect((await request(app).get('/api/dashboard')).status).toBe(401);
  });
});
