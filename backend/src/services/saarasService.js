import { sarvamHttp, SARVAM_ENDPOINTS, SARVAM_MODEL_CONFIG } from '../config/sarvam.js';
import { env } from '../config/env.js';
import { AUDIO_MIME_TYPES, LANGUAGE_CODES, SARVAM_LIMITS, STT_MODES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { mapSarvamError, badSarvamResponse } from '../utils/sarvamError.js';

const allLanguages = new Set(LANGUAGE_CODES);
const maxAudioBytes = env.MAX_AUDIO_SIZE_MB * 1024 * 1024;

/**
 * Saaras v4 (saaras:v4) - speech recognition.
 * The REST endpoint takes one clip of at most 30 seconds (multipart/form-data)
 * and returns the transcript in the language it was spoken in.
 */
export const saarasService = {
  validateAudio(file, { durationMs } = {}) {
    if (!file || !file.buffer) {
      throw AppError.badRequest('An audio file is required in the "audio" form field');
    }
    if (file.size === 0 || file.buffer.length === 0) {
      throw new AppError('The uploaded audio file is empty.', 422, 'AUDIO_INVALID');
    }
    if (!AUDIO_MIME_TYPES.includes(file.mimetype)) {
      throw new AppError(
        `Unsupported audio type "${file.mimetype}". Send one of: ${AUDIO_MIME_TYPES.slice(0, 6).join(', ')} …`,
        422, 'AUDIO_INVALID',
      );
    }
    if (file.size > maxAudioBytes) {
      throw AppError.payloadTooLarge(`The audio file is larger than ${env.MAX_AUDIO_SIZE_MB} MB`);
    }

    const maxMs = SARVAM_LIMITS.speechToTextSeconds * 1000;
    if (durationMs !== undefined && durationMs !== null && Number(durationMs) > maxMs) {
      throw new AppError(
        `Audio is ${Math.round(Number(durationMs) / 1000)} seconds long — the maximum is ${SARVAM_LIMITS.speechToTextSeconds} seconds`,
        422, 'AUDIO_TOO_LONG',
      );
    }
  },

  /**
   * Transcribe an audio clip.
   * @param {object} input
   * @param {{buffer: Buffer, mimetype: string, size: number, originalname?: string}} input.file
   * @param {string} [input.languageCode] BCP-47 code or 'unknown' for auto-detection
   * @param {string} [input.mode]         transcribe (default) | translate | verbatim | translit | codemix
   * @param {number} [input.durationMs]   duration reported by the browser, if known
   * @param {string[]} [input.keyterms]   up to 50 terms to bias recognition (saaras:v4)
   */
  async transcribe({ file, languageCode = 'unknown', mode = 'transcribe', durationMs, keyterms }) {
    this.validateAudio(file, { durationMs });

    if (!STT_MODES.includes(mode)) {
      throw new AppError(`Unsupported speech mode "${mode}".`, 400, 'UNSUPPORTED_SPEECH_MODE');
    }
    if (languageCode !== 'unknown' && !allLanguages.has(languageCode)) {
      throw new AppError(`Unsupported language "${languageCode}".`, 400, 'UNSUPPORTED_LANGUAGE');
    }
    if (keyterms && (!Array.isArray(keyterms) || keyterms.length > 50)) {
      throw new AppError('keyterms must be an array of at most 50 terms.', 400, 'INVALID_KEYTERMS');
    }

    const form = new FormData();
    form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || 'audio.webm');
    form.append('model', SARVAM_MODEL_CONFIG.speechToText);
    form.append('mode', mode);
    form.append('language_code', languageCode);
    if (keyterms?.length) form.append('keyterms', JSON.stringify(keyterms));

    let data;
    try {
      ({ data } = await sarvamHttp.post(SARVAM_ENDPOINTS.speechToText, form));
    } catch (error) {
      throw mapSarvamError(error, 'SPEECH_UPSTREAM_ERROR');
    }

    if (!data || typeof data.transcript !== 'string') {
      throw badSarvamResponse('Sarvam returned no transcript.');
    }

    return {
      transcript: data.transcript,
      languageCode: data.language_code ?? null,
      languageProbability: data.language_probability ?? null,
      durationMs: durationMs ?? null,
      requestId: data.request_id ?? null,
    };
  },
};
