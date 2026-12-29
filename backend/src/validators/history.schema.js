import { z } from 'zod';
import { languageCodeSchema, uuidSchema, paginationQuerySchema } from './common.schema.js';

/**
 * GET /api/v1/history
 *   q               full-text search on the original and translated text
 *   sourceLanguage  filter on the source language
 *   targetLanguage  filter on the target language
 *   inputType       text | voice | voice_to_voice
 *   sort            newest (default) | oldest
 *   limit, cursor   cursor pagination (cursor = created_at of the last row)
 */
export const historyListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  sourceLanguage: languageCodeSchema.optional(),
  targetLanguage: languageCodeSchema.optional(),
  inputType: z.enum(['text', 'voice', 'voice_to_voice']).optional(),
  sort: z.enum(['newest', 'oldest']).default('newest'),
});

export const historyIdParamSchema = z.object({ id: uuidSchema });
