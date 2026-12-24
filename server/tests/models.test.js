import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import Check from '../src/models/Check.js';
import Incident from '../src/models/Incident.js';
import Monitor from '../src/models/Monitor.js';
import { useTestDatabase } from './helpers/db.js';

useTestDatabase();

const newId = () => new mongoose.Types.ObjectId();
const findIndex = async (model, key) =>
  (await model.listIndexes()).find((index) => JSON.stringify(index.key) === JSON.stringify(key));

describe('Monitor state', () => {
  const checked = { lastCheckedAt: new Date() };

  it.each([
    ['pending', {}],
    ['up', { ...checked }],
    ['failing', { ...checked, consecutiveFailures: 2 }],
    ['down', { ...checked, consecutiveFailures: 3 }],
    ['paused', { ...checked, consecutiveFailures: 3, isActive: false }],
  ])('is %s', (state, fields) => {
    expect(new Monitor(fields).state).toBe(state);
  });
});

describe('indexes', () => {
  it('exist in the database for each main query', async () => {
    expect(await findIndex(Monitor, { userId: 1, createdAt: -1 })).toBeDefined();
    expect(await findIndex(Check, { monitorId: 1, checkedAt: -1 })).toBeDefined();
    expect(await findIndex(Incident, { userId: 1, openedAt: -1 })).toBeDefined();
    expect(await findIndex(Incident, { monitorId: 1, openedAt: -1 })).toBeDefined();
  });

  it('expire checks after 30 days', async () => {
    expect(await findIndex(Check, { checkedAt: 1 })).toMatchObject({
      expireAfterSeconds: 2_592_000,
    });
  });

  it('allow one open incident per monitor and any number of resolved ones', async () => {
    const incident = { userId: newId(), monitorId: newId(), openedAt: new Date() };
    await Incident.create({ ...incident, status: 'resolved' });
    await Incident.create({ ...incident, status: 'resolved' });
    await Incident.create(incident);

    await expect(Incident.create(incident)).rejects.toMatchObject({ code: 11000 });
    await expect(Incident.create({ ...incident, monitorId: newId() })).resolves.toBeDefined();
  });
});
