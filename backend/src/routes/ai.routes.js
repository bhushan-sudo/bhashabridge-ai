import { Router } from 'express';
import { aiController } from '../controllers/ai.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { contextBodySchema, alternativesBodySchema } from '../validators/ai.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/context', requireAuth, validate({ body: contextBodySchema }), asyncHandler(aiController.explainContext));
router.post('/alternatives', requireAuth, validate({ body: alternativesBodySchema }), asyncHandler(aiController.suggestAlternatives));

export default router;
