import { sarvamHttp, SARVAM_ENDPOINTS, SARVAM_MODEL_CONFIG } from '../config/sarvam.js';
import {
  LANGUAGE_CODES, LANGUAGE_NAMES, MAYURA_LANGUAGES, SARVAM_LIMITS,
  TRANSLATION_MODES, OUTPUT_SCRIPTS, NUMERALS_FORMATS, SPEAKER_GENDERS,
} from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { mapSarvamError, badSarvamResponse } from '../utils/sarvamError.js';

const mayuraLanguages = new Set(MAYURA_LANGUAGES);
const allLanguages = new Set(LANGUAGE_CODES);

/** Length in characters as a user counts them (code points, not UTF-16 units). */
const charCount = (text) => Array.from(text).length;

/**
 * Mayura (mayura:v1) - primary text translation.
 * 11 languages, 4 tone modes, source-language auto-detection, output script
 * and numeral format. sarvam-translate:v1 (all 22 scheduled languages, formal
 * only) is used automatically when the target language or the text length is
 * outside what Mayura can handle.
 */
export const mayuraService = {
  isMayuraLanguage(code) {
    return mayuraLanguages.has(code);
  },

  /** Which languages can be translated, and with which model. */
  languageSupport() {
    return LANGUAGE_CODES.map((code) => ({
      code,
      name: LANGUAGE_NAMES[code],
      mayura: mayuraLanguages.has(code),
      models: mayuraLanguages.has(code)
        ? [SARVAM_MODEL_CONFIG.translate, SARVAM_MODEL_CONFIG.translateFallback]
        : [SARVAM_MODEL_CONFIG.translateFallback],
    }));
  },

  /**
   * Picks the model and the options that will actually be sent.
   * Returns { model, modeUsed, notices[] }.
   */
  plan({ text, sourceLanguage = 'auto', targetLanguage, mode, outputScript }) {
    const notices = [];
    const length = charCount(text);
    const mayuraTarget = mayuraLanguages.has(targetLanguage);
    const mayuraSource = sourceLanguage === 'auto' || mayuraLanguages.has(sourceLanguage);
    const mayuraOk = mayuraTarget && mayuraSource;

    if (mayuraOk && length <= SARVAM_LIMITS.translateCharsMayura) {
      return { model: SARVAM_MODEL_CONFIG.translate, modeUsed: mode, notices };
    }

    const model = SARVAM_MODEL_CONFIG.translateFallback;
    let modeUsed = mode;

    if (!mayuraTarget) {
      if (mode !== 'formal') {
        modeUsed = 'formal';
        notices.push(`${LANGUAGE_NAMES[targetLanguage] ?? targetLanguage} is only available in formal mode; the requested mode was not applied.`);
      }
      if (outputScript) {
        notices.push('Output script is only available with mayura:v1 and was ignored.');
      }
    } else if (!mayuraSource) {
      // Mayura language target, but the source is one of the 12 languages
      // Mayura does not read (for example Assamese detected from speech).
      if (mode !== 'formal') {
        modeUsed = 'formal';
        notices.push('The source language is only available in formal mode; the requested mode was not applied.');
      }
      if (outputScript) {
        notices.push('Output script is only available with mayura:v1 and was ignored.');
      }
    } else {
      // Mayura language, but longer than its 1,000-character limit.
      if (mode !== 'formal') {
        modeUsed = 'formal';
        notices.push('Text is longer than 1,000 characters, so it was translated in formal mode.');
      }
    }

    return { model, modeUsed, notices };
  },

  /**
   * Translate text.
   * @param {object} input
   * @param {string} input.text             1-2000 characters
   * @param {string} [input.sourceLanguage] BCP-47 code or 'auto'
   * @param {string} input.targetLanguage   BCP-47 code
   * @param {string} [input.mode]           formal | modern-colloquial | classic-colloquial | code-mixed
   */
  async translate({
    text, sourceLanguage = 'auto', targetLanguage, mode = 'formal',
    speakerGender, outputScript, numeralsFormat = 'international',
  }) {
    // ---- validation (defence in depth: the route validator runs first)
    if (typeof text !== 'string' || text.trim() === '') {
      throw AppError.badRequest('text is required');
    }
    if (!allLanguages.has(targetLanguage)) {
      throw new AppError(`Unsupported target language "${targetLanguage}".`, 400, 'UNSUPPORTED_LANGUAGE');
    }
    if (sourceLanguage !== 'auto' && !allLanguages.has(sourceLanguage)) {
      throw new AppError(`Unsupported source language "${sourceLanguage}".`, 400, 'UNSUPPORTED_LANGUAGE');
    }
    if (!TRANSLATION_MODES.includes(mode)) {
      throw new AppError(`Unsupported translation mode "${mode}".`, 400, 'UNSUPPORTED_TRANSLATION_MODE');
    }
    if (outputScript && !OUTPUT_SCRIPTS.includes(outputScript)) {
      throw new AppError(`Unsupported output script "${outputScript}".`, 400, 'UNSUPPORTED_OUTPUT_SCRIPT');
    }
    if (!NUMERALS_FORMATS.includes(numeralsFormat)) {
      throw new AppError(`Unsupported numerals format "${numeralsFormat}".`, 400, 'UNSUPPORTED_NUMERALS_FORMAT');
    }
    if (speakerGender && !SPEAKER_GENDERS.includes(speakerGender)) {
      throw new AppError('speakerGender must be "Male" or "Female".', 400, 'INVALID_SPEAKER_GENDER');
    }
    if (charCount(text) > SARVAM_LIMITS.translateCharsSarvamTranslate) {
      throw new AppError(
        `Text is too long: ${charCount(text)} characters, the maximum is ${SARVAM_LIMITS.translateCharsSarvamTranslate}.`,
        400, 'TEXT_TOO_LONG',
      );
    }

    const { model, modeUsed, notices } = this.plan({ text, sourceLanguage, targetLanguage, mode, outputScript });

    const body = {
      input: text,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      model,
      mode: modeUsed,
    };
    if (speakerGender) body.speaker_gender = speakerGender;
    if (outputScript && model === SARVAM_MODEL_CONFIG.translate) body.output_script = outputScript;
    if (numeralsFormat) body.numerals_format = numeralsFormat;

    let data;
    try {
      ({ data } = await sarvamHttp.post(SARVAM_ENDPOINTS.translate, body));
    } catch (error) {
      throw mapSarvamError(error, 'TRANSLATION_UPSTREAM_ERROR');
    }

    if (!data || typeof data.translated_text !== 'string' || data.translated_text.trim() === '') {
      throw badSarvamResponse('Sarvam returned no translated text.');
    }

    return {
      translatedText: data.translated_text,
      sourceLanguageCode: data.source_language_code ?? (sourceLanguage === 'auto' ? null : sourceLanguage),
      targetLanguage,
      modelUsed: model,
      modeUsed,
      notice: notices.length > 0 ? notices.join(' ') : null,
      requestId: data.request_id ?? null,
    };
  },
};
