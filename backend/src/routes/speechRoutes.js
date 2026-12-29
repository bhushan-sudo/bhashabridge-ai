import { Router } from 'express';
import { speechController } from '../controllers/speechController.js';
import { optionalAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  uploadAudio, cleanupUploadedAudio, validateAudioUpload,
} from '../middleware/uploadMiddleware.js';
import { speechTranslateBodySchema, speechTranscribeBodySchema } from '../validators/speech.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

// upload → schedule temp-file cleanup → validate type/size/duration
const audioUpload = [uploadAudio('audio'), cleanupUploadedAudio, validateAudioUpload];

router.post(
  '/transcribe',
  optionalAuth,
  ...audioUpload,
  validate({ body: speechTranscribeBodySchema }),
  asyncHandler(speechController.transcribe),
);

router.post(
  '/translate',
  optionalAuth,
  ...audioUpload,
  validate({ body: speechTranslateBodySchema }),
  asyncHandler(speechController.translateVoice),
);

export default router;
