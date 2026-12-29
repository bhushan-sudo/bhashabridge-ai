import { Router } from 'express';
import { translationController } from '../controllers/translationController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { translationBodySchema } from '../validators/translationValidator.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Guests may translate (optionalAuth); a signed-in user's result is saved to history.
router.post('/', optionalAuth, validate({ body: translationBodySchema }), asyncHandler(translationController.translateText));

export default router;
