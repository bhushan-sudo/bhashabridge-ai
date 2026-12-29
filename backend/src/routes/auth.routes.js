import { Router } from 'express';
import { authController } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileBodySchema } from '../validators/auth.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Sign-up, sign-in and password reset are done by the browser through
// Supabase Auth (supabase-js, anon key); the API only owns the profile.
router.get('/me', requireAuth, authController.getMe);
router.patch('/me', requireAuth, validate({ body: updateProfileBodySchema }), asyncHandler(authController.updateMe));

export default router;
