import { Router } from 'express';
import * as publicStatusController from '../controllers/publicStatusController.js';
import { limitRequests } from '../middleware/rateLimit.js';

const router = Router();

// No login needed.
router.get('/:slug', limitRequests({ minutes: 1, max: 60 }), publicStatusController.read);

export default router;
