import multer from 'multer';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { AUDIO_MIME_TYPES, SARVAM_LIMITS } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import {
  ensureTempDir, extensionForMime, removeTempFile, probeWavDurationMs,
} from '../utils/audioUtils.js';

const maxBytes = env.MAX_AUDIO_SIZE_MB * 1024 * 1024;

/**
 * Audio upload, part 1: multer writes the clip to a temporary folder with a
 * random name (never a user-supplied name), one file, a size cap and a MIME
 * allow-list. Multer removes the partial file itself when the size cap trips.
 */
const storage = multer.diskStorage({
  destination(req, file, cb) {
    try { cb(null, ensureTempDir()); } catch (error) { cb(error); }
  },
  filename(req, file, cb) {
    cb(null, `voice-${Date.now()}-${randomUUID()}${extensionForMime(file.mimetype)}`);
  },
});

const uploader = multer({
  storage,
  limits: { fileSize: maxBytes, files: 1, fields: 10 },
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
 * Audio upload, part 2: the temp file is deleted when the response ends -
 * success or failure. Registered right after multer so it always runs.
 */
export function cleanupUploadedAudio(req, res, next) {
  const filePath = req.file?.path;
  if (filePath) {
    let done = false;
    const cleanup = () => {
      if (done) return;
      done = true;
      removeTempFile(filePath);
    };
    res.on('finish', cleanup);
    res.on('close', cleanup);
  }
  next();
}

/**
 * Audio upload, part 3: the file must exist, be non-empty, and its duration
 * must respect the 30-second limit of the Sarvam REST speech endpoint. The
 * duration comes from the WAV header when the clip is a WAV, otherwise from
 * the durationMs field the browser sent. The bytes are read into memory for
 * the service call; the temp file is removed afterwards by the cleanup above.
 */
export async function validateAudioUpload(req, res, next) {
  try {
    if (!req.file) throw AppError.badRequest('An audio file is required in the "audio" form field');
    if (!req.file.size) throw new AppError('The uploaded audio file is empty.', 422, 'AUDIO_INVALID');

    const buffer = await fs.promises.readFile(req.file.path);
    req.file.buffer = buffer;

    const probed = probeWavDurationMs(buffer);
    const declaredRaw = req.body?.durationMs;
    const declared = declaredRaw !== undefined && declaredRaw !== '' ? Number(declaredRaw) : null;
    // Take the longer of the two: a WAV header can be measured, a webm clip
    // only reports its length. Being conservative here is the safe choice.
    const known = [probed, Number.isFinite(declared) ? declared : null].filter((value) => value !== null);
    const durationMs = known.length > 0 ? Math.max(...known) : null;

    const maxMs = SARVAM_LIMITS.speechToTextSeconds * 1000;
    if (durationMs !== null && durationMs > maxMs) {
      throw new AppError(
        `Audio is ${Math.round(durationMs / 1000)} seconds long — the maximum is ${SARVAM_LIMITS.speechToTextSeconds} seconds`,
        422, 'AUDIO_TOO_LONG',
      );
    }

    req.audio = { durationMs };
    next();
  } catch (error) {
    next(error);
  }
}
