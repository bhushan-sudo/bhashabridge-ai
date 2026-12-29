import { Router } from 'express';
import { ttsController } from '../controllers/tts.controller.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { synthesizeBodySchema } from '../validators/tts.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post('/', requireAuth, validate({ body: synthesizeBodySchema }), asyncHandler(ttsController.synthesize));

export default router;
