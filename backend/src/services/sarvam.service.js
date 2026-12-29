import { sarvamHttp, SARVAM_ENDPOINTS } from '../config/sarvam.js';
import { SARVAM_MODELS } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';

/** Turns an axios failure into the API's own AppError with a stable code. */
function upstreamError(error, code) {
  if (error?.response) {
    const { status, data } = error.response;
    const detail = typeof data === 'string' ? data : (data?.detail ?? data?.message ?? data?.error?.message);
    const suffix = detail ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : '';
    if (status === 429) return new AppError(`Sarvam rate limit reached${suffix}`, 429, 'SARVAM_RATE_LIMITED');
    if (status === 401 || status === 403) return AppError.badGateway(code, `Sarvam rejected the API key${suffix}`);
    return AppError.badGateway(code, `Sarvam request failed (${status})${suffix}`);
  }
  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return AppError.gatewayTimeout(code, 'Sarvam API request timed out');
  }
  return AppError.badGateway(code, 'Could not reach the Sarvam API');
}

/**
 * The only module that knows the Sarvam request and response shapes.
 * Every method returns plain camelCase data; no axios object leaks upward.
 */
export const sarvamService = {
  /** POST /translate — mayura:v1 (11 languages, all modes) or sarvam-translate:v1. */
  async translate({
    text, sourceLanguage = 'auto', targetLanguage, mode, speakerGender, outputScript, numeralsFormat,
    model = SARVAM_MODELS.translate,
  }) {
    const body = {
      input: text,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      model,
      mode,
    };
    if (speakerGender) body.speaker_gender = speakerGender;
    if (outputScript) body.output_script = outputScript;
    if (numeralsFormat) body.numerals_format = numeralsFormat;

    try {
      const { data } = await sarvamHttp.post(SARVAM_ENDPOINTS.translate, body);
      return {
        translatedText: data.translated_text,
        sourceLanguageCode: data.source_language_code,
        requestId: data.request_id ?? null,
      };
    } catch (error) {
      throw upstreamError(error, 'TRANSLATION_UPSTREAM_ERROR');
    }
  },

  /** POST /speech-to-text — saaras:v4, multipart, clip of at most 30 seconds. */
  async transcribe({ buffer, filename = 'audio.webm', mimetype, languageCode = 'unknown', model = SARVAM_MODELS.speechToText }) {
    const form = new FormData();
    form.append('file', new Blob([buffer], { type: mimetype }), filename);
    form.append('model', model);
    form.append('mode', 'transcribe');
    form.append('language_code', languageCode);

    try {
      const { data } = await sarvamHttp.post(SARVAM_ENDPOINTS.speechToText, form);
      return {
        transcript: data.transcript,
        languageCode: data.language_code ?? null,
        languageProbability: data.language_probability ?? null,
        requestId: data.request_id ?? null,
      };
    } catch (error) {
      throw upstreamError(error, 'SPEECH_UPSTREAM_ERROR');
    }
  },

  /** POST /text-to-speech — bulbul:v3, returns base64 audio. */
  async synthesize({ text, languageCode, speaker, pace, model = SARVAM_MODELS.textToSpeech }) {
    const body = { text, language_code: languageCode, model };
    if (speaker) body.speaker = speaker;
    if (pace) body.pace = pace;

    try {
      const { data } = await sarvamHttp.post(SARVAM_ENDPOINTS.textToSpeech, body);
      return {
        audioBase64: data.audios?.[0] ?? null,
        mimeType: 'audio/wav',
        requestId: data.request_id ?? null,
      };
    } catch (error) {
      throw upstreamError(error, 'TTS_UPSTREAM_ERROR');
    }
  },

  /** POST /v2/chat/completions — sarvam-105b, OpenAI-compatible. */
  async chat({ messages, temperature = 0.3, maxTokens = 1024, model = SARVAM_MODELS.chat }) {
    try {
      const { data } = await sarvamHttp.post(SARVAM_ENDPOINTS.chatCompletions, {
        model, messages, temperature, max_tokens: maxTokens,
      });
      return {
        content: data.choices?.[0]?.message?.content ?? null,
        model: data.model ?? model,
        usage: data.usage ?? null,
        requestId: data.id ?? null,
      };
    } catch (error) {
      throw upstreamError(error, 'CONTEXT_UPSTREAM_ERROR');
    }
  },
};
