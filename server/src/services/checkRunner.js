import cron from 'node-cron';
import Monitor from '../models/Monitor.js';
import { recordResult } from './incidentService.js';
import { checkUrl } from './urlChecker.js';

const CONCURRENCY = 20;

// run() checks every active monitor once. stop() cancels checks in progress
// without recording them, so a shutdown is never saved as an outage.
export function createCheckRunner({ check = checkUrl, concurrency = CONCURRENCY } = {}) {
  const controller = new AbortController();
  const { signal } = controller;
  let currentRun = null;

  async function checkMonitor(monitor) {
    try {
      const result = await check(monitor.url, { signal });
      if (result) await recordResult(monitor, result);
    } catch (err) {
      // One monitor's problem must not stop the others.
      console.error(`Could not check monitor ${monitor._id}:`, err);
    }
  }

  async function checkAll() {
    try {
      const monitors = await Monitor.find({ isActive: true }).select('userId url').lean();
      // The workers share one iterator, so each monitor is taken once.
      const queue = monitors.values();
      const work = async () => {
        for (const monitor of queue) {
          if (signal.aborted) return;
          await checkMonitor(monitor);
        }
      };
      await Promise.all(Array.from({ length: concurrency }, work));
    } catch (err) {
      console.error('Could not run checks:', err);
    }
  }

  return {
    async run() {
      if (signal.aborted) return;
      if (currentRun) {
        console.warn('Skipped this minute: the previous checks are still running');
        return;
      }
      currentRun = checkAll();
      await currentRun;
      currentRun = null;
    },

    async stop() {
      controller.abort();
      await currentRun;
    },
  };
}

// Calls runner.run() at the start of every minute. Returns a function that stops everything.
export function scheduleChecks(runner = createCheckRunner()) {
  const task = cron.schedule('* * * * *', () => runner.run());
  return async () => {
    await task.stop();
    await runner.stop();
  };
}
