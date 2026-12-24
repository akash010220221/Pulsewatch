import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import { httpError } from '../utils/httpError.js';

const BCRYPT_ROUNDS = 12;
const ALGORITHM = 'HS256';
const DUPLICATE_KEY = 11000;

export const SESSION_SECONDS = 7 * 24 * 60 * 60;

// Compared against when the email is unknown, so both failures take the same time.
const dummyHash = bcrypt.hash(randomBytes(16).toString('hex'), BCRYPT_ROUNDS);

export async function signup({ email, password }) {
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  try {
    return await User.create({ email, passwordHash });
  } catch (err) {
    if (err.code === DUPLICATE_KEY && err.keyPattern?.email) {
      throw httpError(409, 'An account with this email already exists');
    }
    throw err;
  }
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user?.passwordHash ?? (await dummyHash));
  if (!user || !matches) throw httpError(401, 'Incorrect email or password');
  return user;
}

export async function getUser(userId) {
  const user = await User.findById(userId);
  if (!user) throw httpError(401, 'Please log in');
  return user;
}

export function createToken(user) {
  return jwt.sign({}, env.jwtSecret, {
    algorithm: ALGORITHM,
    subject: user.id,
    expiresIn: SESSION_SECONDS,
  });
}

// Returns the user ID, or throws if the token is invalid or expired.
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: [ALGORITHM] }).sub;
}
