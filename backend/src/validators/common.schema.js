import { z } from 'zod';
import {
  LANGUAGE_CODES, TRANSLATION_MODES, OUTPUT_SCRIPTS, NUMERALS_FORMATS, SPEAKER_GENDERS, TTS_SPEAKERS,
} from '../config/constants.js';

export const languageCodeSchema = z.enum(LANGUAGE_CODES);
export const sourceLanguageSchema = z.union([z.literal('auto'), languageCodeSchema]);
export const translationModeSchema = z.enum(TRANSLATION_MODES);
export const outputScriptSchema = z.enum(OUTPUT_SCRIPTS);
export const numeralsFormatSchema = z.enum(NUMERALS_FORMATS);
export const speakerGenderSchema = z.enum(SPEAKER_GENDERS);
export const ttsSpeakerSchema = z.enum(TTS_SPEAKERS);
export const uuidSchema = z.uuid();

/** Cursor pagination: ?limit=20&cursor=<created_at>_<id> */
export const paginationQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  cursor: z.string().trim().min(1).max(120).optional(),
});
