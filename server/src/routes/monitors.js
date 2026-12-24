import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import * as monitorController from '../controllers/monitorController.js';
import * as statsController from '../controllers/statsController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireValidId } from '../middleware/requireValidId.js';
import { validate } from '../middleware/validate.js';
import { RANGE_NAMES } from '../services/statsService.js';
import { isPublicAddress, literalAddress } from '../utils/ipAddress.js';

const name = z
  .string('Enter a name')
  .trim()
  .min(1, 'Enter a name')
  .max(100, 'Name must be 100 characters or fewer');

// Domain names that point to private addresses are caught when the check runs.
const url = z
  .string('Enter a URL')
  .trim()
  .max(2048, 'URL is too long')
  .transform((value, ctx) => {
    const fail = (message) => {
      ctx.addIssue({ code: 'custom', message });
      return z.NEVER;
    };

    const parsed = URL.parse(value);
    if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) {
      return fail('Enter a URL starting with http:// or https://');
    }
    if (parsed.username || parsed.password) {
      return fail('URL must not contain a username or password');
    }
    const address = literalAddress(parsed.hostname);
    if (address && !env.allowPrivateAddresses && !isPublicAddress(address)) {
      return fail('URL must not use a private or reserved address');
    }
    return parsed.href;
  });

const createBody = z.object({ name, url, isPublic: z.boolean().default(false) });

const updateBody = z
  .object({ name, url, isPublic: z.boolean(), isActive: z.boolean() })
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to update');

const statsQuery = z.object({
  range: z.enum(RANGE_NAMES, `Range must be one of: ${RANGE_NAMES.join(', ')}`).default('24h'),
});

const router = Router();

router.use(requireAuth);
router.param('id', requireValidId);

router.get('/', monitorController.list);
router.post('/', validate({ body: createBody }), monitorController.create);
router.get('/:id', monitorController.read);
router.patch('/:id', validate({ body: updateBody }), monitorController.update);
router.delete('/:id', monitorController.remove);
router.get('/:id/stats', validate({ query: statsQuery }), statsController.monitorStats);

export default router;
