import { mayuraService } from './mayuraService.js';
import { saarasService } from './saarasService.js';
import { bulbulService } from './bulbulService.js';
import { sarvamLLMService } from './sarvamLLMService.js';
import { AppError } from '../utils/AppError.js';

/**
 * Puts the model services together into the flows the app exposes.
 * It holds no provider details - each model service owns its own request and
 * response shape; the orchestrator only decides the order of calls.
 */
export const translationOrchestrator = {
  /** Text translation (Mayura). */
  translateText(input) {
    return mayuraService.translate(input);
  },

  /**
   * Speech to text only (Saaras v4).
   * mode stays "transcribe": the transcript is in the language that was
   * spoken. It is never turned into English here - translation is Mayura's job.
   */
  transcribe(input) {
    return saarasService.transcribe({ ...input, mode: 'transcribe' });
  },

  /** Text to speech only (Bulbul v3). */
  synthesizeSpeech(input) {
    return bulbulService.synthesize(input);
  },

  /**
   * Voice to voice:
   *   audio → Saaras v4 transcript (original language)
   *         → Mayura translation (target language)
   *         → Bulbul v3 speech (target language, compatible voice)
   */
  async translateVoice({
    file, targetLanguage, sourceLanguage = 'auto', mode = 'formal', speaker, pace, durationMs,
  }) {
    const speech = await saarasService.transcribe({
      file,
      languageCode: sourceLanguage === 'auto' ? 'unknown' : sourceLanguage,
      mode: 'transcribe',
      durationMs,
    });

    if (!speech.transcript.trim()) {
      throw new AppError('No speech was recognised in the recording. Please try again.', 422, 'NO_SPEECH_DETECTED');
    }

    const detectedSource = speech.languageCode ?? (sourceLanguage === 'auto' ? null : sourceLanguage);
    if (!detectedSource) {
      throw new AppError('Could not detect the language of the recording. Please choose the source language and try again.', 422, 'LANGUAGE_NOT_DETECTED');
    }

    const translation = await mayuraService.translate({
      text: speech.transcript,
      sourceLanguage: detectedSource,
      targetLanguage,
      mode,
    });

    const audio = await bulbulService.synthesize({
      text: translation.translatedText,
      languageCode: targetLanguage,
      speaker,
      pace,
    });

    return {
      transcript: speech.transcript,
      sourceLanguage: detectedSource,
      sourceLanguageProbability: speech.languageProbability,
      translation,
      audio,
    };
  },

  /** Contextual explanation of a translation (Sarvam 105B). */
  explainContext(input) {
    return sarvamLLMService.explainContext(input);
  },

  /** Rewrite the translation in one perspective (Sarvam 105B). */
  rephrase(input) {
    return sarvamLLMService.rephrase(input);
  },

  /** Original vs primary vs alternative, with explanation and tone comparison. */
  compare(input) {
    return sarvamLLMService.compare(input);
  },
};
