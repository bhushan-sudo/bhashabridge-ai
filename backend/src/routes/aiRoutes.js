import { Router } from 'express';
import { aiController } from '../controllers/aiController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { explainBodySchema, rephraseBodySchema, compareBodySchema } from '../validators/ai.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);

router.post('/explain', validate({ body: explainBodySchema }), asyncHandler(aiController.explain));
router.post('/rephrase', validate({ body: rephraseBodySchema }), asyncHandler(aiController.rephrase));
router.post('/compare', validate({ body: compareBodySchema }), asyncHandler(aiController.compare));

export default router;
