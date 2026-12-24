import mongoose from 'mongoose';
import app from './app.js';
import { env } from './config/env.js';

try {
  await mongoose.connect(env.mongoUri);
} catch (err) {
  console.error('Could not connect to MongoDB:', err.message);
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
