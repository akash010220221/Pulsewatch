import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';

const JWT_SECRET = 'x'.repeat(32);

describe('loadEnv', () => {
  it('fails when JWT_SECRET is missing or too short', () => {
    expect(() => loadEnv({})).toThrow('JWT_SECRET');
    expect(() => loadEnv({ JWT_SECRET: 'short' })).toThrow('JWT_SECRET');
  });

  it('keeps optional settings off by default', () => {
    const env = loadEnv({ JWT_SECRET });
    expect(env.cookieSecure).toBe(false);
    expect(env.allowPrivateAddresses).toBe(false);
  });

  it('turns optional settings on only for "true"', () => {
    const env = loadEnv({ JWT_SECRET, COOKIE_SECURE: 'true', ALLOW_PRIVATE_ADDRESSES: '1' });
    expect(env.cookieSecure).toBe(true);
    expect(env.allowPrivateAddresses).toBe(false);
  });
});
