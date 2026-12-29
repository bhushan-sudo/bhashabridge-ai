import { z } from 'zod';
import { SARVAM_LIMITS } from '../config/constants.js';
import {
  languageCodeSchema, sourceLanguageSchema, translationModeSchema, ttsSpeakerSchema,
} from './common.schema.js';

/**
 * Multipart form fields arrive as strings, so numbers are coerced.
 * The file itself is checked by the upload middleware, not by zod.
 */
export const speechTranslateBodySchema = z.object({
  targetLanguage: languageCodeSchema,
  sourceLanguage: sourceLanguageSchema.default('auto'),
  mode: translationModeSchema.default('formal'),
  speaker: ttsSpeakerSchema.optional(),
  durationMs: z.coerce.number().int().min(1).max(SARVAM_LIMITS.speechToTextSeconds * 1000).optional(),
}).strict();

export const speechTranscribeBodySchema = z.object({
  languageCode: z.union([z.literal('unknown'), languageCodeSchema]).default('unknown'),
  durationMs: z.coerce.number().int().min(1).max(SARVAM_LIMITS.speechToTextSeconds * 1000).optional(),
}).strict();
