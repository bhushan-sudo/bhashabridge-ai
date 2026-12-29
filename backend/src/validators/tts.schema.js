import { z } from 'zod';
import { SARVAM_LIMITS } from '../config/constants.js';
import { languageCodeSchema, ttsSpeakerSchema } from './common.schema.js';

export const synthesizeBodySchema = z.object({
  text: z.string().trim().min(1, 'text is required').max(
    SARVAM_LIMITS.textToSpeechChars,
    `text must be at most ${SARVAM_LIMITS.textToSpeechChars} characters`,
  ),
  languageCode: languageCodeSchema,
  speaker: ttsSpeakerSchema.optional(),
  pace: z.coerce.number().min(0.5).max(2.0).optional(),
}).strict();
