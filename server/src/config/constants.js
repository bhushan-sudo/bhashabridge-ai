/**
 * Verified against the official Sarvam API docs (docs.sarvam.ai), checked 2026-12-25.
 * Model IDs, limits and language codes live here so they are never scattered
 * across services.
 */

export const SARVAM_MODELS = {
  translate: 'mayura:v1', // 11 languages, all modes, source 'auto'
  translateAllLanguages: 'sarvam-translate:v1', // all 22 scheduled languages, formal only
  speechToText: 'saaras:v4',
  textToSpeech: 'bulbul:v3',
  chat: 'sarvam-105b',
};

export const SARVAM_LIMITS = {
  translateCharsMayura: 1000,
  translateCharsSarvamTranslate: 2000,
  speechToTextSeconds: 30,
  textToSpeechChars: 2500,
};

export const TRANSLATE_MODES = ['formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed'];

export const OUTPUT_SCRIPTS = ['roman', 'fully-native', 'spoken-form-in-native'];

export const NUMERALS_FORMATS = ['international', 'native'];

/** BCP-47 codes used by Sarvam (22 scheduled Indian languages + English). */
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
