import { Router } from 'express';
import { speechController } from '../controllers/speech.controller.js';
import { optionalAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { uploadAudio, ensureAudioUploaded } from '../middleware/upload.js';
import { speechTranslateBodySchema, speechTranscribeBodySchema } from '../validators/speech.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.post(
  '/transcribe',
  optionalAuth,
  uploadAudio('audio'),
  ensureAudioUploaded,
  validate({ body: speechTranscribeBodySchema }),
  asyncHandler(speechController.transcribe),
);

router.post(
  '/translate',
  optionalAuth,
  uploadAudio('audio'),
  ensureAudioUploaded,
  validate({ body: speechTranslateBodySchema }),
  asyncHandler(speechController.translateVoice),
);

export default router;
