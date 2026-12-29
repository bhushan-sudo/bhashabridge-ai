import { z } from 'zod';
import { languageCodeSchema } from './common.schema.js';
import { PERSPECTIVES } from '../services/aiPrompts.js';

/** The sentence pair every AI endpoint works on. */
const pair = {
  sourceText: z.string().trim().min(1).max(2000),
  translatedText: z.string().trim().min(1).max(4000),
  sourceLanguage: languageCodeSchema,
  targetLanguage: languageCodeSchema,
};

/** POST /api/v1/ai/explain — meaning, tone, idioms, cultural context, alternatives. */
export const explainBodySchema = z.object(pair).strict();

/** POST /api/v1/ai/rephrase — the translation in one selectable perspective. */
export const rephraseBodySchema = z.object({
  ...pair,
  perspective: z.enum(PERSPECTIVES).default('normal'),
}).strict();

/** POST /api/v1/ai/compare — original vs primary vs alternative + tone comparison. */
export const compareBodySchema = z.object({
  ...pair,
  perspective: z.enum(PERSPECTIVES).default('normal'),
  primaryModel: z.string().trim().max(60).optional(),
}).strict();
