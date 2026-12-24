import mongoose from 'mongoose';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import app from '../src/app.js';
import Check from '../src/models/Check.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { MAX_MONITORS_PER_USER } from '../src/services/monitorService.js';
import { useTestDatabase } from './helpers/db.js';
import { createUser } from './helpers/users.js';

useTestDatabase();

const input = { name: 'Example', url: 'https://example.com/' };
const results = {
  consecutiveFailures: 2,
  lastCheckedAt: new Date(),
  lastResponseTimeMs: 120,
  lastError: 'HTTP 500',
};

let ana;
let bob;

beforeEach(async () => {
  ana = await createUser();
  bob = await createUser();
});

async function createMonitor(agent = ana.agent, body = input) {
  const res = await agent.post('/api/monitors').send(body);
  expect(res.status).toBe(201);
  return res.body.monitor;
}

describe('create', () => {
  it('adds an active, private monitor waiting for its first check', async () => {
    expect(await createMonitor()).toEqual({
      ...input,
      id: expect.any(String),
      isActive: true,
      isPublic: false,
      state: 'pending',
      lastCheckedAt: null,
      lastResponseTimeMs: null,
      lastError: null,
      createdAt: expect.any(String),
    });
  });

  it('ignores fields the user may not set', async () => {
    const monitor = await createMonitor(ana.agent, {
      ...input,
      userId: bob.user.id,
      consecutiveFailures: 9,
    });
    const saved = await Monitor.findById(monitor.id);
    expect(saved.userId.toString()).toBe(ana.user.id);
    expect(saved.consecutiveFailures).toBe(0);
  });

  it.each([
    'ftp://example.com',
    'javascript:alert(1)',
    'example.com',
    'https://user:pass@example.com',
    'http://127.0.0.1',
    'http://2130706433',
    'http://0x7f.1',
    'http://169.254.169.254/latest/meta-data',
    'http://[::1]:5000',
    'http://[::ffff:10.0.0.1]',
    { $ne: null },
  ])('rejects the URL %s', async (url) => {
    const res = await ana.agent.post('/api/monitors').send({ ...input, url });
    expect(res.status).toBe(400);
    expect(res.body.fields).toHaveProperty('url');
    expect(await Monitor.countDocuments()).toBe(0);
  });

  it.each(['http://example.com:8080/health?full=1', 'https://8.8.8.8/'])(
    'accepts the URL %s',
    async (url) => {
      expect((await createMonitor(ana.agent, { ...input, url })).url).toBe(url);
    },
  );
});

describe('monitor limit', () => {
  const addMonitors = (owner, count) =>
    Monitor.insertMany(Array.from({ length: count }, () => ({ ...input, userId: owner.user.id })));

  it('refuses a monitor over the limit, for that user only', async () => {
    await addMonitors(ana, MAX_MONITORS_PER_USER - 1);
    await createMonitor();

    const res = await ana.agent.post('/api/monitors').send(input);
    expect(res.status).toBe(409);
    expect(res.body.error).toContain(`${MAX_MONITORS_PER_USER}`);
    expect(await Monitor.countDocuments({ userId: ana.user.id })).toBe(MAX_MONITORS_PER_USER);
    await createMonitor(bob.agent);
  });

  it('holds when requests arrive at the same time', async () => {
    await addMonitors(ana, MAX_MONITORS_PER_USER - 1);
    await Promise.all(
      Array.from({ length: 5 }, () => ana.agent.post('/api/monitors').send(input)),
    );
    expect(await Monitor.countDocuments()).toBeLessThanOrEqual(MAX_MONITORS_PER_USER);
  });
});

describe('list', () => {
  it("returns only the user's own monitors, newest first", async () => {
    await createMonitor(ana.agent, { ...input, name: 'First' });
    await createMonitor(ana.agent, { ...input, name: 'Second' });
    await createMonitor(bob.agent, { ...input, name: 'Bob' });

    const res = await ana.agent.get('/api/monitors');
    expect(res.body.monitors.map((monitor) => monitor.name)).toEqual(['Second', 'First']);
  });
});

describe('update', () => {
  it('pauses and resumes', async () => {
    const { id } = await createMonitor();
    const paused = await ana.agent.patch(`/api/monitors/${id}`).send({ isActive: false });
    expect(paused.body.monitor).toMatchObject({ isActive: false, state: 'paused', ...input });

    const resumed = await ana.agent.patch(`/api/monitors/${id}`).send({ isActive: true });
    expect(resumed.body.monitor).toMatchObject({ isActive: true, state: 'pending' });
  });

  it('clears old results when the URL changes', async () => {
    const { id } = await createMonitor();
    await Monitor.updateOne({ _id: id }, results);

    const res = await ana.agent.patch(`/api/monitors/${id}`).send({ url: 'https://example.org' });
    expect(res.body.monitor).toMatchObject({
      url: 'https://example.org/',
      state: 'pending',
      lastError: null,
    });
    expect((await Monitor.findById(id)).consecutiveFailures).toBe(0);
  });

  it('keeps results when the URL is sent unchanged', async () => {
    const { id } = await createMonitor();
    await Monitor.updateOne({ _id: id }, results);

    const res = await ana.agent.patch(`/api/monitors/${id}`).send({ ...input, name: 'Renamed' });
    expect(res.body.monitor).toMatchObject({ name: 'Renamed', state: 'failing' });
  });

  it.each([{}, { unknown: 1 }, { url: 'http://10.0.0.1' }, { isActive: 'no' }, { name: ' ' }])(
    'rejects %j',
    async (body) => {
      const { id } = await createMonitor();
      expect((await ana.agent.patch(`/api/monitors/${id}`).send(body)).status).toBe(400);
    },
  );
});

describe('delete', () => {
  it('removes the monitor with its checks and incidents, and nothing else', async () => {
    const removed = await createMonitor();
    const kept = await createMonitor();
    for (const { id } of [removed, kept]) {
      await Check.create({ monitorId: id, checkedAt: new Date(), ok: false });
      await Incident.create({ userId: ana.user.id, monitorId: id, openedAt: new Date() });
    }

    expect((await ana.agent.delete(`/api/monitors/${removed.id}`)).status).toBe(204);
    expect((await ana.agent.get(`/api/monitors/${removed.id}`)).status).toBe(404);
    for (const model of [Check, Incident]) {
      const left = await model.find();
      expect(left.map((doc) => doc.monitorId.toString())).toEqual([kept.id]);
    }
  });
});

describe('access', () => {
  const requests = [
    ['get', undefined],
    ['patch', { name: 'Taken' }],
    ['patch', { url: 'https://example.org' }],
    ['delete', undefined],
  ];

  it.each(requests)("returns 404 for %s %j on another user's monitor", async (method, body) => {
    const { id } = await createMonitor();
    await Check.create({ monitorId: id, checkedAt: new Date(), ok: true });

    const res = await bob.agent[method](`/api/monitors/${id}`).send(body);
    expect(res.status).toBe(404);
    expect(await Monitor.findById(id)).toMatchObject(input);
    expect(await Check.countDocuments()).toBe(1);
  });

  it.each(['nope', new mongoose.Types.ObjectId().toString()])(
    'returns 404 for the ID %s',
    async (id) => {
      expect((await ana.agent.get(`/api/monitors/${id}`)).status).toBe(404);
    },
  );

  it('returns 401 without a login', async () => {
    expect((await request(app).get('/api/monitors')).status).toBe(401);
    expect((await request(app).post('/api/monitors').send(input)).status).toBe(401);
    expect((await request(app).delete('/api/monitors/nope')).status).toBe(401);
  });
});
