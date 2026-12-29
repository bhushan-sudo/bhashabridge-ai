import { getLanguageSupport, MODEL_CAPABILITIES } from '../config/languages.js';
import { SARVAM_MODELS, TRANSLATION_MODES } from '../config/constants.js';

/** Static reference data — no database call needed. */
export const languagesService = {
  list() {
    return getLanguageSupport();
  },

  meta() {
    return {
      count: getLanguageSupport().length,
      translationModel: SARVAM_MODELS.translate,
      allLanguagesModel: SARVAM_MODELS.translateAllLanguages,
      modes: TRANSLATION_MODES,
      maxChars: MODEL_CAPABILITIES.sarvamTranslate.maxChars,
      mayuraMaxChars: MODEL_CAPABILITIES.mayura.maxChars,
      models: Object.fromEntries(
        Object.entries(MODEL_CAPABILITIES).map(([key, value]) => [key, {
          id: value.id,
          languages: value.languages.length,
          modes: value.modes ?? null,
          maxChars: value.maxChars ?? null,
          maxSeconds: value.maxSeconds ?? null,
        }]),
      ),
    };
  },
};
