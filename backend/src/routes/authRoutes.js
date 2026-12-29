import { Router } from 'express';
import { authController } from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import {
  registerBodySchema, loginBodySchema, forgotPasswordBodySchema,
  resetPasswordBodySchema, updateProfileBodySchema,
} from '../validators/auth.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// Public — rate limited to slow down credential stuffing.
router.post('/register', authLimiter, validate({ body: registerBodySchema }), asyncHandler(authController.register));
router.post('/login', authLimiter, validate({ body: loginBodySchema }), asyncHandler(authController.login));
router.post('/forgot-password', authLimiter, validate({ body: forgotPasswordBodySchema }), asyncHandler(authController.forgotPassword));
router.post('/reset-password', authLimiter, validate({ body: resetPasswordBodySchema }), asyncHandler(authController.resetPassword));

// Protected — a valid Supabase access token is required.
router.post('/logout', requireAuth, asyncHandler(authController.logout));
router.get('/me', requireAuth, asyncHandler(authController.getMe));
router.patch('/me', requireAuth, validate({ body: updateProfileBodySchema }), asyncHandler(authController.updateMe));

export default router;
