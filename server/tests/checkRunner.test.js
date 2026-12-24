import mongoose from 'mongoose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Check from '../src/models/Check.js';
import Monitor from '../src/models/Monitor.js';
import { createCheckRunner, scheduleChecks } from '../src/services/checkRunner.js';
import { useTestDatabase } from './helpers/db.js';

useTestDatabase();

const up = { ok: true, statusCode: 200, responseTimeMs: 10, error: null };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function addMonitors(count, fields) {
  return Monitor.create(
    Array.from({ length: count }, (_, i) => ({
      userId: new mongoose.Types.ObjectId(),
      name: `Site ${i}`,
      url: `https://site${i}.test/`,
      ...fields,
    })),
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('run', () => {
  it('checks each active monitor once and skips paused ones', async () => {
    await addMonitors(5);
    await addMonitors(1, { url: 'https://paused.test/', isActive: false });
    const check = vi.fn(async () => up);
    await createCheckRunner({ check, concurrency: 2 }).run();

    expect(check.mock.calls.map(([url]) => url).sort()).toEqual(
      [0, 1, 2, 3, 4].map((i) => `https://site${i}.test/`),
    );
    expect(await Check.countDocuments()).toBe(5);
  });

  it('never runs more checks at once than the limit', async () => {
    await addMonitors(10);
    let running = 0;
    let highest = 0;
    const check = async () => {
      highest = Math.max(highest, ++running);
      await wait(10);
      running--;
      return up;
    };
    await createCheckRunner({ check, concurrency: 3 }).run();
    expect(highest).toBe(3);
  });

  it('skips a run while the previous one is still going, then runs again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await addMonitors(1);
    let finish;
    const check = vi.fn(() => new Promise((resolve) => (finish = () => resolve(up))));
    const runner = createCheckRunner({ check });

    const first = runner.run();
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(1));
    await runner.run();
    expect(check).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledOnce();

    finish();
    await first;
    const second = runner.run();
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(2));
    finish();
    await second;
  });

  it('carries on when one monitor cannot be checked', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await addMonitors(3);
    const check = async (url) => {
      if (url.includes('site1')) throw new Error('unexpected');
      return up;
    };
    await createCheckRunner({ check, concurrency: 1 }).run();
    expect(await Check.countDocuments()).toBe(2);
    expect(error).toHaveBeenCalledOnce();
  });

  it('can run again after the database fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    await addMonitors(1);
    const runner = createCheckRunner({ check: async () => up });
    const find = vi.spyOn(Monitor, 'find').mockImplementationOnce(() => {
      throw new Error('database unavailable');
    });
    await runner.run();
    find.mockRestore();
    await runner.run();
    expect(await Check.countDocuments()).toBe(1);
  });
});

describe('stop', () => {
  it('cancels checks in progress, records nothing and starts no more', async () => {
    await addMonitors(3);
    // Like checkUrl, returns null when cancelled.
    const check = vi.fn(
      (url, { signal }) =>
        new Promise((resolve) => signal.addEventListener('abort', () => resolve(null))),
    );
    const runner = createCheckRunner({ check, concurrency: 1 });
    const run = runner.run();
    await vi.waitFor(() => expect(check).toHaveBeenCalledTimes(1));

    await runner.stop();
    await run;
    await runner.run();
    expect(check).toHaveBeenCalledTimes(1);
    expect(await Check.countDocuments()).toBe(0);
    expect((await Monitor.find()).every((monitor) => monitor.state === 'pending')).toBe(true);
  });
});

describe('schedule', () => {
  it('runs once a minute until stopped', async () => {
    vi.useFakeTimers({ now: new Date('2026-01-01T12:00:30Z') });
    const runner = { run: vi.fn(async () => {}), stop: vi.fn(async () => {}) };
    const stop = scheduleChecks(runner);

    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(runner.run).toHaveBeenCalledTimes(3);

    await stop();
    await vi.advanceTimersByTimeAsync(3 * 60_000);
    expect(runner.run).toHaveBeenCalledTimes(3);
    expect(runner.stop).toHaveBeenCalledOnce();
  });
});
