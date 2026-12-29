import { Router } from 'express';
import { preferencesController } from '../controllers/preferences.controller.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { preferencesBodySchema } from '../validators/preferences.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);

router.get('/', asyncHandler(preferencesController.get));
router.put('/', validate({ body: preferencesBodySchema }), asyncHandler(preferencesController.update));

export default router;
