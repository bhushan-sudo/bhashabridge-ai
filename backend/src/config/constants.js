import { MODEL_CAPABILITIES } from './languages.js';

export {
  LANGUAGES, LANGUAGE_CODES, LANGUAGE_NAMES, MAYURA_LANGUAGES, TTS_LANGUAGES,
} from './languages.js';

/**
 * Constants verified against the official Sarvam API docs (docs.sarvam.ai),
 * checked 2026-12-26. Model IDs, limits and language codes live here so they
 * are never scattered across services. The model ids and limits come from the
 * central language configuration (config/languages.js).
 */

export const APP_INFO = {
  name: 'bhashabridge-ai-api',
  version: '0.1.0',
};

export const SARVAM_MODELS = {
  translate: MODEL_CAPABILITIES.mayura.id, // 11 languages, all modes, source 'auto'
  translateAllLanguages: MODEL_CAPABILITIES.sarvamTranslate.id, // 22 scheduled languages, formal only
  speechToText: MODEL_CAPABILITIES.saaras.id,
  textToSpeech: MODEL_CAPABILITIES.bulbul.id,
  chat: 'sarvam-105b',
};

export const SARVAM_LIMITS = {
  translateCharsMayura: MODEL_CAPABILITIES.mayura.maxChars,
  translateCharsSarvamTranslate: MODEL_CAPABILITIES.sarvamTranslate.maxChars,
  speechToTextSeconds: MODEL_CAPABILITIES.saaras.maxSeconds,
  textToSpeechChars: MODEL_CAPABILITIES.bulbul.maxChars,
  /** sarvam-105b context window is 128K tokens; the app keeps prompts far smaller. */
  chatMaxOutputTokens: 1200,
};

export const TRANSLATION_MODES = ['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed'];
export const OUTPUT_SCRIPTS = ['roman', 'fully-native', 'spoken-form-in-native'];
export const NUMERALS_FORMATS = ['international', 'native'];
export const SPEAKER_GENDERS = ['Male', 'Female'];

/** Speech-to-text modes of saaras:v4. "transcribe" keeps the original language. */
export const STT_MODES = ['transcribe', 'translate', 'verbatim', 'translit', 'codemix'];

/** Sarvam Bulbul v3 speaker names (37). A speaker must belong to the model. */
export const TTS_SPEAKERS = [
  'shubh', 'aditya', 'ritu', 'priya', 'neha', 'rahul', 'pooja', 'rohan', 'simran', 'kavya',
  'amit', 'dev', 'ishita', 'shreya', 'ratan', 'varun', 'manan', 'sumit', 'roopa', 'kabir',
  'aayan', 'ashutosh', 'advait', 'anand', 'tanya', 'tarun', 'sunny', 'mani', 'gokul', 'vijay',
  'shruti', 'suhani', 'mohit', 'kavitha', 'rehan', 'soham', 'rupali',
];

/**
 * Default Bulbul v3 voice per target language. The Sarvam voice guide lists
 * these pairings for English, Hindi, Telugu and Gujarati; every other
 * language falls back to FALLBACK_SPEAKER. Any v3 speaker can speak any of
 * the 11 TTS languages, so this is a preference, not a restriction.
 */
export const DEFAULT_SPEAKER_BY_LANGUAGE = {
  'en-IN': 'ishita',
  'hi-IN': 'priya',
  'te-IN': 'neha',
  'gu-IN': 'priya',
};
export const FALLBACK_SPEAKER = 'shubh';

/** MIME types accepted for uploaded audio (browser MediaRecorder sends webm/opus). */
export const AUDIO_MIME_TYPES = [
  'audio/webm', 'video/webm', 'audio/ogg', 'audio/opus', 'audio/mpeg', 'audio/mp3',
  'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/mp4', 'audio/m4a', 'audio/x-m4a',
  'audio/flac', 'audio/aac', 'audio/aiff', 'audio/amr', 'audio/x-ms-wma',
];
