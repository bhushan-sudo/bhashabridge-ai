import { z } from 'zod';
import { uuidSchema, paginationQuerySchema } from './common.schema.js';

export const createPhraseBodySchema = z.object({
  translationId: uuidSchema,
  note: z.string().trim().max(500).optional(),
}).strict();

export const updatePhraseBodySchema = z.object({
  note: z.string().trim().max(500).nullable(),
}).strict();

export const phraseIdParamSchema = z.object({ id: uuidSchema });

/** GET /api/v1/saved-phrases?q=… searches the note and the translation text. */
export const phraseListQuerySchema = paginationQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
});
