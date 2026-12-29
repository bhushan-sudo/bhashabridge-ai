/**
 * Central language configuration for the UI.
 * Mirrors backend/src/config/languages.js - keep the two in step.
 *
 * Each Sarvam model covers a different set of languages, so the capability is
 * stored per model: Mayura 11 (all modes), Sarvam Translate 22 + English
 * (formal only), Saaras 22 + English, Bulbul 11.
 */

export const MODEL_CAPABILITIES = {
  mayura: {
    id: 'mayura:v1',
    languages: ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN'],
    modes: ['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed'],
    maxChars: 1000,
  },
  sarvamTranslate: {
    id: 'sarvam-translate:v1',
    languages: [
      'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN',
      'as-IN', 'ur-IN', 'ne-IN', 'sa-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'mai-IN', 'doi-IN', 'mni-IN', 'brx-IN', 'sat-IN',
    ],
    modes: ['formal'],
    maxChars: 2000,
  },
  saaras: {
    id: 'saaras:v4',
    languages: [
      'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN',
      'as-IN', 'ur-IN', 'ne-IN', 'sa-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'mai-IN', 'doi-IN', 'mni-IN', 'brx-IN', 'sat-IN',
    ],
    maxSeconds: 30,
  },
  bulbul: {
    id: 'bulbul:v3',
    languages: ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN'],
    maxChars: 2500,
  },
};

const BASE_LANGUAGES = [
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ' },
  { code: 'ml-IN', name: 'Malayalam', nativeName: 'മലയാളം' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी' },
  { code: 'pa-IN', name: 'Punjabi', nativeName: 'ਪੰਜਾਬੀ' },
  { code: 'od-IN', name: 'Odia', nativeName: 'ଓଡ଼ିଆ' },
  { code: 'as-IN', name: 'Assamese', nativeName: 'অসমীয়া' },
  { code: 'ur-IN', name: 'Urdu', nativeName: 'اردو' },
  { code: 'ne-IN', name: 'Nepali', nativeName: 'नेपाली' },
  { code: 'sa-IN', name: 'Sanskrit', nativeName: 'संस्कृतम्' },
  { code: 'kok-IN', name: 'Konkani', nativeName: 'कोंकणी' },
  { code: 'ks-IN', name: 'Kashmiri', nativeName: 'कॉशुर' },
  { code: 'sd-IN', name: 'Sindhi', nativeName: 'سنڌي' },
  { code: 'mai-IN', name: 'Maithili', nativeName: 'मैथिली' },
  { code: 'doi-IN', name: 'Dogri', nativeName: 'डोगरी' },
  { code: 'mni-IN', name: 'Manipuri', nativeName: 'মৈতৈলোন্' },
  { code: 'brx-IN', name: 'Bodo', nativeName: 'बड़ो' },
  { code: 'sat-IN', name: 'Santali', nativeName: 'ᱥᱟᱱᱛᱟᱲᱤ' },
  { code: 'en-IN', name: 'English', nativeName: 'English' },
];

const sets = Object.fromEntries(
  Object.entries(MODEL_CAPABILITIES).map(([key, value]) => [key, new Set(value.languages)]),
);

export const LANGUAGES = BASE_LANGUAGES.map((language) => ({
  ...language,
  supports: {
    mayura: sets.mayura.has(language.code),
    sarvamTranslate: sets.sarvamTranslate.has(language.code),
    saaras: sets.saaras.has(language.code),
    bulbul: sets.bulbul.has(language.code),
  },
}));

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);
export const MAX_TRANSLATION_CHARS = MODEL_CAPABILITIES.sarvamTranslate.maxChars;
export const MAYURA_MAX_CHARS = MODEL_CAPABILITIES.mayura.maxChars;

/** The modes the UI offers. `value` is the real Sarvam mode name. */
export const TRANSLATION_MODES = [
  { value: 'modern-colloquial', label: 'Natural', description: 'Everyday conversational language' },
  { value: 'formal', label: 'Formal', description: 'Polite, official register' },
  { value: 'classic-colloquial', label: 'Classic', description: 'Traditional literary style' },
  { value: 'code-mixed', label: 'Code-mixed', description: 'Keeps common English words as they are' },
];

export function getLanguage(code) {
  return LANGUAGES.find((language) => language.code === code) ?? null;
}

export function getLanguageName(code) {
  if (code === 'auto') return 'Auto-detected';
  return getLanguage(code)?.name ?? code ?? 'Unknown';
}

/** Colloquial modes exist only for the 11 Mayura languages; the rest is formal only. */
export function supportsMode(code, mode) {
  if (!getLanguage(code)?.supports.mayura) return mode === 'formal';
  return MODEL_CAPABILITIES.mayura.modes.includes(mode);
}

export function modesForLanguage(code) {
  return TRANSLATION_MODES.filter((mode) => supportsMode(code, mode.value));
}

/** A pair can be submitted when both sides are translatable and they differ. */
export function isTranslationPairSupported(sourceLanguage, targetLanguage) {
  if (!LANGUAGE_CODES.includes(targetLanguage)) return false;
  if (sourceLanguage !== 'auto' && !LANGUAGE_CODES.includes(sourceLanguage)) return false;
  if (sourceLanguage !== 'auto' && sourceLanguage === targetLanguage) return false;
  return true;
}
