import { z } from 'zod';
import { SARVAM_LIMITS } from '../config/constants.js';
import { isTranslationPairSupported, supportsMode } from '../config/languages.js';
import {
  languageCodeSchema, sourceLanguageSchema, outputScriptSchema,
  numeralsFormatSchema, speakerGenderSchema,
} from './common.schema.js';

/**
 * "natural" is the word the UI uses for the everyday conversational register;
 * Sarvam calls that mode "modern-colloquial". The alias is accepted here and
 * normalised to the real value before anything is sent to Sarvam.
 */
export const MODE_ALIASES = { natural: 'modern-colloquial' };
const acceptedModes = ['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed', 'natural'];

/**
 * Body of POST /api/v1/translate.
 * The upper bound is the larger of the two Sarvam limits (sarvam-translate:v1);
 * the service picks the model and enforces the tighter mayura:v1 limit.
 */
export const translationBodySchema = z.object({
  text: z.string().trim().min(1, 'text is required').max(
    SARVAM_LIMITS.translateCharsSarvamTranslate,
    `text must be at most ${SARVAM_LIMITS.translateCharsSarvamTranslate} characters`,
  ),
  sourceLanguage: sourceLanguageSchema.default('auto'),
  targetLanguage: languageCodeSchema,
  mode: z.enum(acceptedModes).default('formal').transform((value) => MODE_ALIASES[value] ?? value),
  speakerGender: speakerGenderSchema.optional(),
  outputScript: outputScriptSchema.optional(),
  numeralsFormat: numeralsFormatSchema.default('international'),
}).strict().superRefine((body, ctx) => {
  if (!isTranslationPairSupported(body.sourceLanguage, body.targetLanguage)) {
    ctx.addIssue({
      code: 'custom',
      path: ['targetLanguage'],
      message: body.sourceLanguage === body.targetLanguage
        ? 'Source and target languages must be different'
        : 'This language is not supported',
    });
  }
  // Colloquial modes exist only for the 11 Mayura languages. For the other 12
  // the service translates in formal mode and says so in the response notice.
  if (body.mode !== 'formal' && !supportsMode(body.targetLanguage, body.mode)) {
    ctx.addIssue({
      code: 'custom',
      path: ['mode'],
      message: 'This mode is only available for the 11 Mayura languages',
    });
  }
});
