import request from 'supertest';
import app from '../../src/app.js';
import { AUTH_COOKIE } from '../../src/middleware/requireAuth.js';
import User from '../../src/models/User.js';
import { createToken } from '../../src/services/authService.js';

let count = 0;

// Creates a user directly, avoiding the signup rate limit, and returns a logged-in client.
export async function createUser() {
  const user = await User.create({ email: `user${++count}@example.com`, passwordHash: 'unused' });
  const agent = request.agent(app).set('Cookie', `${AUTH_COOKIE}=${createToken(user)}`);
  return { user, agent };
}
