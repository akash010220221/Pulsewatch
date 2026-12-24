import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/authController.js';
import { limitRequests } from '../middleware/rateLimit.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';

const email = z
  .string('Enter your email')
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email'));

// bcrypt ignores everything after 72 bytes, so longer passwords are rejected.
const password = z
  .string('Enter your password')
  .min(1, 'Enter your password')
  .refine((value) => Buffer.byteLength(value) <= 72, 'Password must be 72 bytes or fewer');

const loginBody = z.object({ email, password });
const signupBody = z.object({
  email,
  password: password.min(8, 'Password must be at least 8 characters'),
});

const router = Router();

router.post(
  '/signup',
  limitRequests({ minutes: 60, max: 10 }),
  validate({ body: signupBody }),
  authController.signup,
);
router.post(
  '/login',
  limitRequests({ minutes: 15, max: 10 }),
  validate({ body: loginBody }),
  authController.login,
);
router.post('/logout', authController.logout);
router.get('/me', requireAuth, authController.me);

export default router;
