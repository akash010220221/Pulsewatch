import { Router } from 'express';
import { z } from 'zod';
import * as incidentController from '../controllers/incidentController.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { requireValidId } from '../middleware/requireValidId.js';
import { validate } from '../middleware/validate.js';

const listQuery = z.object({
  status: z.enum(['open', 'resolved'], 'Status must be open or resolved').optional(),
  monitorId: z
    .string()
    .regex(/^[0-9a-f]{24}$/i, 'Invalid monitor ID')
    .optional(),
  page: z.coerce
    .number('Page must be a number')
    .int('Page must be a whole number')
    .min(1, 'Page must be 1 or more')
    .max(100_000, 'Page is too high')
    .default(1),
});

const router = Router();

router.use(requireAuth);
router.param('id', requireValidId);

router.get('/', validate({ query: listQuery }), incidentController.list);
router.post('/:id/acknowledge', incidentController.acknowledge);

export default router;
