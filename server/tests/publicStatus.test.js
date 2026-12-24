import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import Check from '../src/models/Check.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { useTestDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

useTestDatabase();

const minute = (n) => new Date(Date.UTC(2026, 0, 1, 12, n));
const checked = { lastCheckedAt: new Date() };

let ana;

beforeEach(async () => {
  ana = await createUser();
});

function addMonitor(owner, name, fields) {
  return Monitor.create({
    userId: owner.user.id,
    name,
    url: 'https://secret-host.example.com/',
    isPublic: true,
    ...fields,
  });
}

function addIncident(monitor, fields) {
  return Incident.create({
    userId: monitor.userId,
    monitorId: monitor.id,
    openedAt: minute(0),
    cause: 'secret-host refused',
    ...fields,
  });
}

const getStatus = (slug = ana.user.statusSlug) => request(app).get(`/api/status/${slug}`);

describe('public status', () => {
  it('returns exactly the public fields, without a login', async () => {
    const shop = await addMonitor(ana, 'Shop', {
      ...checked,
      consecutiveFailures: 3,
      lastError: 'secret-host refused',
    });
    await addMonitor(ana, 'Blog', checked);
    await Check.create([
      { monitorId: shop.id, checkedAt: new Date(), ok: true, responseTimeMs: 20 },
      { monitorId: shop.id, checkedAt: new Date(), ok: false, error: 'secret-host refused' },
    ]);
    await addIncident(shop, { status: 'resolved', resolvedAt: minute(4) });
    await addIncident(shop, { openedAt: minute(9), acknowledgedAt: minute(10) });

    const res = await getStatus();
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      state: 'down',
      monitors: [
        { name: 'Blog', state: 'up', uptime24h: null },
        { name: 'Shop', state: 'down', uptime24h: 50 },
      ],
      incidents: [
        { monitorName: 'Shop', openedAt: minute(9).toISOString(), resolvedAt: null },
        {
          monitorName: 'Shop',
          openedAt: minute(0).toISOString(),
          resolvedAt: minute(4).toISOString(),
        },
      ],
    });
    for (const secret of ['secret-host', ana.user.email, ana.user.id, shop.id]) {
      expect(res.text).not.toContain(secret);
    }
  });

  it("leaves out private monitors, their incidents and other users' monitors", async () => {
    const bob = await createUser();
    const hidden = await addMonitor(ana, 'Hidden', {
      ...checked,
      isPublic: false,
      consecutiveFailures: 3,
    });
    const bobs = await addMonitor(bob, 'Bob', checked);
    await addIncident(hidden);
    await addIncident(bobs);

    expect((await getStatus()).body).toEqual({ state: 'unknown', monitors: [], incidents: [] });
  });

  it.each([
    ['up', 'up', { ...checked, consecutiveFailures: 2 }],
    ['down', 'down', { ...checked, consecutiveFailures: 3 }],
    ['pending', 'unknown', {}],
    ['paused', 'unknown', { ...checked, isActive: false }],
  ])('shows a monitor as %s and the page as %s', async (state, overall, fields) => {
    await addMonitor(ana, 'Shop', fields);
    const res = await getStatus();
    expect(res.body.monitors[0].state).toBe(state);
    expect(res.body.state).toBe(overall);
  });

  it.each([
    ['down', 'down', { ...checked, consecutiveFailures: 1 }],
    ['down', 'down', {}],
    ['paused', 'unknown', { ...checked, isActive: false }],
  ])('with an open incident, shows %s and the page as %s', async (state, overall, fields) => {
    await addIncident(await addMonitor(ana, 'Shop', fields));
    const res = await getStatus();
    expect(res.body.monitors[0].state).toBe(state);
    expect(res.body.state).toBe(overall);
  });

  it('shows the 10 most recent incidents', async () => {
    const shop = await addMonitor(ana, 'Shop', checked);
    for (let n = 0; n < 12; n++) {
      await addIncident(shop, {
        status: 'resolved',
        openedAt: minute(n),
        resolvedAt: minute(n + 1),
      });
    }
    const { incidents } = (await getStatus()).body;
    expect(incidents).toHaveLength(10);
    expect(incidents[0].openedAt).toBe(minute(11).toISOString());
  });

  it('returns 404 for an unknown link', async () => {
    expect((await getStatus('nope')).status).toBe(404);
  });

  it('limits requests from one address', async () => {
    const get = (ip) => getStatus('nope').set('X-Forwarded-For', ip);
    for (let i = 0; i < 60; i++) expect((await get('203.0.113.1')).status).toBe(404);
    expect((await get('203.0.113.1')).status).toBe(429);
    expect((await get('203.0.113.2')).status).toBe(404);
  });
});
