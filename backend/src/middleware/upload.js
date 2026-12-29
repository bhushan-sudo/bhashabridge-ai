import multer from 'multer';
import { env } from '../config/env.js';
import { AUDIO_MIME_TYPES, SARVAM_LIMITS } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';

const maxBytes = env.MAX_AUDIO_SIZE_MB * 1024 * 1024;

/**
 * Audio upload: kept in memory (no file ever touches the disk), one file,
 * a size cap and a MIME allow-list. Multer errors are translated to AppError
 * by the centralized error handler.
 */
const uploader = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: maxBytes, files: 1 },
  fileFilter: (req, file, cb) => {
    if (!AUDIO_MIME_TYPES.includes(file.mimetype)) {
      return cb(AppError.unprocessable(
        `Unsupported audio type "${file.mimetype}". Send one of: ${AUDIO_MIME_TYPES.slice(0, 6).join(', ')} …`,
      ));
    }
    return cb(null, true);
  },
});

/** uploadAudio() → middleware for a single file in the "audio" field. */
export const uploadAudio = (field = 'audio') => uploader.single(field);

/**
 * Runs after multer: the file must exist and be non-empty, and the optional
 * durationMs field (sent by the browser) must respect the 30-second limit of
 * the Sarvam REST speech endpoint.
 */
export function ensureAudioUploaded(req, res, next) {
  if (!req.file) {
    return next(AppError.badRequest('An audio file is required in the "audio" form field'));
  }
  if (!req.file.size) {
    return next(AppError.unprocessable('The uploaded audio file is empty'));
  }

  const declared = req.body?.durationMs !== undefined ? Number(req.body.durationMs) : null;
  const maxMs = SARVAM_LIMITS.speechToTextSeconds * 1000;
  if (declared !== null && Number.isFinite(declared) && declared > maxMs) {
    return next(AppError.unprocessable(
      `Audio is ${Math.round(declared / 1000)} seconds long — the maximum is ${SARVAM_LIMITS.speechToTextSeconds} seconds`,
    ));
  }

  return next();
}
