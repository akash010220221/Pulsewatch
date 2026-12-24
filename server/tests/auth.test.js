import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../src/app.js';
import User from '../src/models/User.js';
import { useTestDatabase } from './helpers/db.js';

useTestDatabase();

const account = { email: 'ana@example.com', password: 'correct horse' };

// Each call uses a new client address, so only the rate limit tests reach a limit.
let clients = 0;
const nextIp = () => `203.0.113.${++clients}`;

function post(path, body, ip = nextIp()) {
  return request(app).post(`/api/auth/${path}`).set('X-Forwarded-For', ip).send(body);
}

function getMe(cookie) {
  const req = request(app).get('/api/auth/me');
  return cookie ? req.set('Cookie', cookie) : req;
}

const cookieFrom = (res) => res.headers['set-cookie'][0].split(';')[0];

describe('test database', () => {
  it('runs the same MongoDB version as compose.yaml', async () => {
    const { version } = await mongoose.connection.db.admin().serverInfo();
    expect(version).toMatch(/^7\.0\./);
  });
});

describe('signup', () => {
  it('creates an account and logs in', async () => {
    const res = await post('signup', { ...account, email: ' Ana@Example.com ' });
    expect(res.status).toBe(201);
    expect(res.body.user).toEqual({
      id: expect.any(String),
      email: account.email,
      statusSlug: expect.stringMatching(/^[0-9a-f]{24}$/),
    });

    const me = await getMe(cookieFrom(res));
    expect(me.status).toBe(200);
    expect(me.body).toEqual(res.body);
  });

  it('sets an httpOnly, SameSite cookie', async () => {
    const res = await post('signup', account);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    expect(res.headers['set-cookie'][0]).toMatch(/SameSite=Lax/);
  });

  it('stores a hash, not the password', async () => {
    await post('signup', account);
    const user = await User.findOne().select('+passwordHash');
    expect(user.passwordHash).toMatch(/^\$2b\$12\$/);
  });

  it('allows only one account per email, even at the same time', async () => {
    const results = await Promise.all([post('signup', account), post('signup', account)]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409]);
    expect(await User.countDocuments()).toBe(1);
  });

  it.each([
    ['an invalid email', { ...account, email: 'nope' }, 'email'],
    ['a short password', { ...account, password: 'short' }, 'password'],
    ['a password over 72 bytes', { ...account, password: 'é'.repeat(37) }, 'password'],
    ['an object instead of an email', { ...account, email: { $ne: null } }, 'email'],
  ])('rejects %s', async (_, body, field) => {
    const res = await post('signup', body);
    expect(res.status).toBe(400);
    expect(res.body.fields).toHaveProperty(field);
  });
});

describe('login', () => {
  it('logs in with the right password', async () => {
    await post('signup', account);
    const res = await post('login', account);
    expect(res.status).toBe(200);
    expect((await getMe(cookieFrom(res))).status).toBe(200);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await post('signup', account);
    const wrong = await post('login', { ...account, password: 'wrong password' });
    const unknown = await post('login', { ...account, email: 'bob@example.com' });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrong.body);
    expect(wrong.headers['set-cookie']).toBeUndefined();
  });
});

describe('logout', () => {
  it('clears the cookie', async () => {
    const res = await post('logout');
    expect(res.status).toBe(204);
    expect(res.headers['set-cookie'][0]).toMatch(/^pulsewatch_session=;.*Expires=Thu, 01 Jan 1970/);
  });
});

describe('current user', () => {
  const sign = (secret, options) =>
    `pulsewatch_session=${jwt.sign({}, secret, {
      subject: new mongoose.Types.ObjectId().toString(),
      ...options,
    })}`;

  it.each([
    ['no cookie', () => undefined],
    ['a token signed with another secret', () => sign('another-secret')],
    ['an expired token', () => sign(process.env.JWT_SECRET, { expiresIn: -1 })],
    ['an unsigned token', () => sign('', { algorithm: 'none' })],
    ['a user that no longer exists', () => sign(process.env.JWT_SECRET)],
  ])('returns 401 for %s', async (_, makeCookie) => {
    expect((await getMe(makeCookie())).status).toBe(401);
  });
});

describe('rate limits', () => {
  it.each(['login', 'signup'])('blocks the 11th %s from one address only', async (path) => {
    const ip = nextIp();
    for (let i = 0; i < 10; i++) {
      expect((await post(path, {}, ip)).status).toBe(400);
    }

    const blocked = await post(path, {}, ip);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toMatch(/Too many/);
    expect((await post(path, {})).status).toBe(400);
  });
});
