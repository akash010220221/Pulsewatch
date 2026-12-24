import { rateLimit } from 'express-rate-limit';

// Counts requests per IP address, in memory.
export function limitRequests({ minutes, max }) {
  return rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Please try again later.' },
  });
}
