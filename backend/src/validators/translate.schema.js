import { z } from 'zod';
import { SARVAM_LIMITS } from '../config/constants.js';
import {
  languageCodeSchema, sourceLanguageSchema, translationModeSchema, outputScriptSchema,
  numeralsFormatSchema, speakerGenderSchema,
} from './common.schema.js';

/**
 * Body of POST /api/v1/translate.
 * The upper bound is the larger of the two Sarvam limits (sarvam-translate:v1);
 * the service picks the model and enforces the tighter mayura:v1 limit.
 */
export const translateBodySchema = z.object({
  text: z.string().trim().min(1, 'text is required').max(
    SARVAM_LIMITS.translateCharsSarvamTranslate,
    `text must be at most ${SARVAM_LIMITS.translateCharsSarvamTranslate} characters`,
  ),
  sourceLanguage: sourceLanguageSchema.default('auto'),
  targetLanguage: languageCodeSchema,
  mode: translationModeSchema.default('formal'),
  speakerGender: speakerGenderSchema.optional(),
  outputScript: outputScriptSchema.optional(),
  numeralsFormat: numeralsFormatSchema.default('international'),
}).strict();
