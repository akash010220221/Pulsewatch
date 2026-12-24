import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// The root .env can set MONGOMS_SYSTEM_BINARY to use a local MongoDB.
// Without it, mongodb-memory-server downloads the version set in package.json.
const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default defineConfig({
  test: {
    // These override .env, so local settings cannot change test results.
    env: {
      JWT_SECRET: 'test-only-secret-that-is-long-enough',
      COOKIE_SECURE: 'false',
      ALLOW_PRIVATE_ADDRESSES: 'false',
    },
    // The first run may need to download MongoDB.
    hookTimeout: 300_000,
  },
});
