import { z } from 'zod';
import { languageCodeSchema, ttsSpeakerSchema } from './common.schema.js';

/**
 * PUT /api/v1/preferences — partial update of the user's defaults.
 * preferredLanguage = the language the user usually speaks (source),
 * defaultTargetLanguage = what they usually translate into.
 */
export const preferencesBodySchema = z.object({
  preferredLanguage: languageCodeSchema.optional(),
  defaultTargetLanguage: languageCodeSchema.optional(),
  preferredVoice: ttsSpeakerSchema.optional(),
}).strict().refine((body) => Object.keys(body).length > 0, {
  message: 'Send at least one of preferredLanguage, defaultTargetLanguage, preferredVoice',
});
