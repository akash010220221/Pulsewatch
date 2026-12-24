import { once } from 'node:events';
import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';
import { scheduleChecks } from './services/checkRunner.js';

try {
  await mongoose.connect(env.mongoUri);
  // Wait for the unique indexes before accepting requests or running checks.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
} catch (err) {
  console.error('Could not prepare MongoDB:', err.message);
  process.exit(1);
}

const server = app.listen(env.port);
try {
  // Rejects if the server cannot start, for example because the port is in use.
  await once(server, 'listening');
} catch (err) {
  console.error('Could not start the API:', err.message);
  process.exit(1);
}
console.log(`API listening on port ${env.port}`);

const stopChecks = scheduleChecks();

async function shutdown() {
  await Promise.all([stopChecks(), new Promise((resolve) => server.close(resolve))]);
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
