import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { useTestDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

useTestDatabase();

const minute = (n) => new Date(Date.UTC(2026, 0, 1, 12, n));

let ana;
let bob;
let monitor;

beforeEach(async () => {
  ana = await createUser();
  bob = await createUser();
  monitor = await addMonitor(ana, 'Shop');
});

function addMonitor(owner, name) {
  return Monitor.create({ userId: owner.user.id, name, url: 'https://example.com/' });
}

function addIncident(fields) {
  return Incident.create({
    userId: ana.user.id,
    monitorId: monitor.id,
    openedAt: minute(0),
    cause: 'HTTP 500',
    ...fields,
  });
}

const resolved = (n) => ({ status: 'resolved', openedAt: minute(n), resolvedAt: minute(n + 1) });

describe('list', () => {
  it("returns the user's incidents with the monitor name, newest first", async () => {
    const older = await addIncident(resolved(1));
    const newer = await addIncident({ openedAt: minute(5) });
    const bobMonitor = await addMonitor(bob, 'Bob');
    await addIncident({ userId: bob.user.id, monitorId: bobMonitor.id });

    const res = await ana.agent.get('/api/incidents');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 2, page: 1, pageSize: 20 });
    expect(res.body.incidents.map(({ id }) => id)).toEqual([newer.id, older.id]);
    expect(res.body.incidents[0]).toEqual({
      id: newer.id,
      monitor: { id: monitor.id, name: 'Shop' },
      status: 'open',
      cause: 'HTTP 500',
      openedAt: minute(5).toISOString(),
      acknowledgedAt: null,
      resolvedAt: null,
    });
  });

  it('filters by status and monitor', async () => {
    const other = await addMonitor(ana, 'Blog');
    await addIncident(resolved(1));
    const open = await addIncident();
    const otherOpen = await addIncident({ monitorId: other.id, openedAt: minute(3) });

    const ids = async (query) =>
      (await ana.agent.get(`/api/incidents?${query}`)).body.incidents.map(({ id }) => id);
    expect(await ids('status=open')).toEqual([otherOpen.id, open.id]);
    expect(await ids(`status=open&monitorId=${monitor.id}`)).toEqual([open.id]);
  });

  it("returns nothing for another user's monitor", async () => {
    await addIncident();
    const res = await bob.agent.get(`/api/incidents?monitorId=${monitor.id}`);
    expect(res.body).toMatchObject({ incidents: [], total: 0 });
  });

  it('splits results into pages without repeats', async () => {
    for (let n = 0; n < 25; n++) await addIncident(resolved(1));
    const first = await ana.agent.get('/api/incidents');
    const second = await ana.agent.get('/api/incidents?page=2');
    expect(second.body.total).toBe(25);
    const ids = [...first.body.incidents, ...second.body.incidents].map(({ id }) => id);
    expect(new Set(ids).size).toBe(25);
    expect(first.body.incidents).toHaveLength(20);
  });

  it.each(['status=closed', 'monitorId=nope', 'page=0', 'page=x', 'page=1.5'])(
    'rejects ?%s',
    async (query) => {
      expect((await ana.agent.get(`/api/incidents?${query}`)).status).toBe(400);
    },
  );

  it('does not treat query parameters as database operators', async () => {
    const { id } = await addIncident();
    const res = await ana.agent.get(`/api/incidents?monitorId[$ne]=${monitor.id}`);
    expect(res.body.incidents.map((incident) => incident.id)).toEqual([id]);
  });
});

describe('acknowledge', () => {
  const acknowledge = (agent, id) => agent.post(`/api/incidents/${id}/acknowledge`);

  it('records the time and leaves the incident open', async () => {
    const { id } = await addIncident();
    const res = await acknowledge(ana.agent, id);
    expect(res.status).toBe(200);
    expect(res.body.incident).toMatchObject({
      id,
      monitor: { name: 'Shop' },
      status: 'open',
      acknowledgedAt: expect.any(String),
      resolvedAt: null,
    });
  });

  it('keeps the first time when repeated', async () => {
    const { id } = await addIncident({ acknowledgedAt: minute(2) });
    const res = await acknowledge(ana.agent, id);
    expect(res.status).toBe(200);
    expect(res.body.incident.acknowledgedAt).toBe(minute(2).toISOString());
  });

  it('returns 409 for a resolved incident', async () => {
    const { id } = await addIncident(resolved(1));
    expect((await acknowledge(ana.agent, id)).status).toBe(409);
    expect((await Incident.findById(id)).acknowledgedAt).toBeNull();
  });

  it("returns 404 for another user's incident, an unknown ID and a malformed ID", async () => {
    const { id } = await addIncident();
    expect((await acknowledge(bob.agent, id)).status).toBe(404);
    expect((await Incident.findById(id)).acknowledgedAt).toBeNull();
    expect((await acknowledge(ana.agent, new mongoose.Types.ObjectId())).status).toBe(404);
    expect((await acknowledge(ana.agent, 'nope')).status).toBe(404);
  });
});

it('returns 401 without a login', async () => {
  expect((await request(app).get('/api/incidents')).status).toBe(401);
  expect((await request(app).post('/api/incidents/nope/acknowledge')).status).toBe(401);
});
