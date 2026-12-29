import { Router } from 'express';
import { translateController } from '../controllers/translate.controller.js';
import { optionalAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { translateBodySchema } from '../validators/translate.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Guests may translate (optionalAuth); a signed-in user's result is saved.
router.post('/', optionalAuth, validate({ body: translateBodySchema }), asyncHandler(translateController.translateText));

export default router;
