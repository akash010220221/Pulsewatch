import { env } from '../config/env.js';
import { AUTH_COOKIE } from '../middleware/requireAuth.js';
import * as authService from '../services/authService.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.cookieSecure,
  path: '/',
};

function startSession(res, user) {
  res.cookie(AUTH_COOKIE, authService.createToken(user), {
    ...cookieOptions,
    maxAge: authService.SESSION_SECONDS * 1000,
  });
}

function toPublicUser(user) {
  return { id: user.id, email: user.email, statusSlug: user.statusSlug };
}

// Express 5 passes rejected promises to the error handler.
export async function signup(req, res) {
  const user = await authService.signup(req.valid.body);
  startSession(res, user);
  res.status(201).json({ user: toPublicUser(user) });
}

export async function login(req, res) {
  const user = await authService.login(req.valid.body);
  startSession(res, user);
  res.json({ user: toPublicUser(user) });
}

export function logout(req, res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
  res.status(204).end();
}

export async function me(req, res) {
  const user = await authService.getUser(req.userId);
  res.json({ user: toPublicUser(user) });
}
