import { sarvamHttp, SARVAM_ENDPOINTS, SARVAM_MODEL_CONFIG } from '../config/sarvam.js';
import {
  SARVAM_LIMITS, TTS_LANGUAGES, TTS_SPEAKERS, DEFAULT_SPEAKER_BY_LANGUAGE, FALLBACK_SPEAKER,
} from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { mapSarvamError, badSarvamResponse } from '../utils/sarvamError.js';

const ttsLanguages = new Set(TTS_LANGUAGES);
const speakers = new Set(TTS_SPEAKERS);
const charCount = (text) => Array.from(text).length;

/**
 * Bulbul v3 (bulbul:v3) - text to speech.
 * 11 languages, 37 named speakers. The REST endpoint returns base64 WAV audio
 * (22,050 Hz by default) in audios[0].
 */
export const bulbulService = {
  listSpeakers() {
    return [...TTS_SPEAKERS];
  },

  isLanguageSupported(code) {
    return ttsLanguages.has(code);
  },

  /** The voice that will be used when the caller does not pick one. */
  defaultSpeaker(languageCode) {
    return DEFAULT_SPEAKER_BY_LANGUAGE[languageCode] ?? FALLBACK_SPEAKER;
  },

  /**
   * Synthesize speech.
   * @param {object} input
   * @param {string} input.text          1-2500 characters
   * @param {string} input.languageCode  BCP-47 code (one of the 11 TTS languages)
   * @param {string} [input.speaker]     bulbul:v3 speaker name (default: the language's voice)
   * @param {number} [input.pace]        0.5 - 2.0
   */
  async synthesize({ text, languageCode, speaker, pace }) {
    if (typeof text !== 'string' || text.trim() === '') {
      throw AppError.badRequest('text is required');
    }
    if (charCount(text) > SARVAM_LIMITS.textToSpeechChars) {
      throw new AppError(
        `Text is too long for speech: ${charCount(text)} characters, the maximum is ${SARVAM_LIMITS.textToSpeechChars}.`,
        400, 'TEXT_TOO_LONG',
      );
    }
    if (!ttsLanguages.has(languageCode)) {
      throw new AppError(
        `Text-to-speech is not available for "${languageCode}". Supported: ${TTS_LANGUAGES.join(', ')}.`,
        400, 'UNSUPPORTED_LANGUAGE',
      );
    }

    const voice = speaker ?? this.defaultSpeaker(languageCode);
    if (!speakers.has(voice)) {
      throw new AppError(`Unknown speaker "${voice}". Use one of the bulbul:v3 voices.`, 400, 'UNSUPPORTED_SPEAKER');
    }
    if (pace !== undefined && (Number(pace) < 0.5 || Number(pace) > 2)) {
      throw new AppError('pace must be between 0.5 and 2.0.', 400, 'INVALID_PACE');
    }

    const body = {
      text,
      language_code: languageCode,
      model: SARVAM_MODEL_CONFIG.textToSpeech,
      speaker: voice,
      speech_sample_rate: 22050,
      output_audio_codec: 'wav',
    };
    if (pace !== undefined) body.pace = Number(pace);

    let data;
    try {
      ({ data } = await sarvamHttp.post(SARVAM_ENDPOINTS.textToSpeech, body));
    } catch (error) {
      throw mapSarvamError(error, 'TTS_UPSTREAM_ERROR');
    }

    const audioBase64 = data?.audios?.[0];
    if (typeof audioBase64 !== 'string' || audioBase64.length === 0) {
      throw badSarvamResponse('Sarvam returned no audio.');
    }

    return {
      audioBase64,
      mimeType: 'audio/wav',
      sampleRate: 22050,
      // ready to drop into an <audio src> or an <a download>
      dataUri: `data:audio/wav;base64,${audioBase64}`,
      speaker: voice,
      languageCode,
      requestId: data.request_id ?? null,
    };
  },
};
