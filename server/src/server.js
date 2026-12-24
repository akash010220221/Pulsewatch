import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';

try {
  await mongoose.connect(env.mongoUri);
  // Wait for the unique indexes before accepting requests.
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
} catch (err) {
  console.error('Could not prepare MongoDB:', err.message);
  process.exit(1);
}

const server = app.listen(env.port, () => {
  console.log(`API listening on port ${env.port}`);
});

function shutdown() {
  server.close(async () => {
    await mongoose.disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
