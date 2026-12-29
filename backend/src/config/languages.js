/**
 * The one central language configuration.
 *
 * Each Sarvam model covers a different set of languages - Mayura 11, Sarvam
 * Translate 22+English, Saaras 22+English, Bulbul 11 - so the capability of
 * every model is kept here separately and never assumed to be the same.
 *
 * Verified against docs.sarvam.ai (26 Dec 2026).
 */

/** Capabilities per model: which languages, which modes, what limits. */
export const MODEL_CAPABILITIES = {
  mayura: {
    id: 'mayura:v1',
    label: 'Mayura',
    languages: ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN'],
    modes: ['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed'],
    maxChars: 1000,
    autoDetect: true,
    outputScript: true,
  },
  sarvamTranslate: {
    id: 'sarvam-translate:v1',
    label: 'Sarvam Translate',
    languages: [
      'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN',
      'as-IN', 'ur-IN', 'ne-IN', 'sa-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'mai-IN', 'doi-IN', 'mni-IN', 'brx-IN', 'sat-IN',
    ],
    modes: ['formal'],
    maxChars: 2000,
    autoDetect: false,
    outputScript: false,
  },
  saaras: {
    id: 'saaras:v4',
    label: 'Saaras v4',
    languages: [
      'hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN',
      'as-IN', 'ur-IN', 'ne-IN', 'sa-IN', 'kok-IN', 'ks-IN', 'sd-IN', 'mai-IN', 'doi-IN', 'mni-IN', 'brx-IN', 'sat-IN',
    ],
    maxSeconds: 30,
  },
  bulbul: {
    id: 'bulbul:v3',
    label: 'Bulbul v3',
    languages: ['hi-IN', 'bn-IN', 'ta-IN', 'te-IN', 'gu-IN', 'kn-IN', 'ml-IN', 'mr-IN', 'pa-IN', 'od-IN', 'en-IN'],
    maxChars: 2500,
  },
};

/** Languages with native names, in display order. */
export const LANGUAGES = [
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

export const LANGUAGE_CODES = LANGUAGES.map((language) => language.code);
export const LANGUAGE_NAMES = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.name]));
export const LANGUAGE_BY_CODE = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

export const MAYURA_LANGUAGES = MODEL_CAPABILITIES.mayura.languages;
export const TTS_LANGUAGES = MODEL_CAPABILITIES.bulbul.languages;
export const SPEECH_LANGUAGES = MODEL_CAPABILITIES.saaras.languages;
export const TRANSLATION_LANGUAGES = MODEL_CAPABILITIES.sarvamTranslate.languages;

const mayuraSet = new Set(MAYURA_LANGUAGES);
const ttsSet = new Set(TTS_LANGUAGES);
const speechSet = new Set(SPEECH_LANGUAGES);
const translationSet = new Set(TRANSLATION_LANGUAGES);

export function isLanguageSupported(code) {
  return translationSet.has(code);
}

/** Mayura (the colloquial modes) is available only for its 11 languages. */
export function supportsMode(code, mode) {
  if (!mayuraSet.has(code)) return mode === 'formal';
  return MODEL_CAPABILITIES.mayura.modes.includes(mode);
}

/** A pair is valid when both sides are translatable and they differ. */
export function isTranslationPairSupported(sourceLanguage, targetLanguage) {
  if (!translationSet.has(targetLanguage)) return false;
  if (sourceLanguage !== 'auto' && !translationSet.has(sourceLanguage)) return false;
  if (sourceLanguage !== 'auto' && sourceLanguage === targetLanguage) return false;
  return true;
}

/** Per-language capability view, served by GET /api/v1/languages. */
export function getLanguageSupport() {
  return LANGUAGES.map((language) => ({
    code: language.code,
    name: language.name,
    nativeName: language.nativeName,
    supports: {
      mayura: mayuraSet.has(language.code),
      sarvamTranslate: translationSet.has(language.code),
      saaras: speechSet.has(language.code),
      bulbul: ttsSet.has(language.code),
    },
  }));
}
