import mongoose from 'mongoose';
import { httpError } from '../utils/httpError.js';

// Usage: router.param('id', requireValidId).
// A malformed ID gets the same answer as one that does not exist.
export function requireValidId(req, res, next, id) {
  next(mongoose.isObjectIdOrHexString(id) ? undefined : httpError(404, 'Not found'));
}
