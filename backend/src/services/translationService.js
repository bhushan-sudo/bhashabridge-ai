import { translationOrchestrator } from './translationOrchestrator.js';
import { translationsRepository } from '../repositories/translations.repository.js';
import { createUserClient } from '../config/supabase.js';
import { logger } from '../utils/logger.js';

/**
 * Writes one history row for a signed-in user. A failed history write never
 * fails the translation itself — the caller gets `saved: false` and a notice.
 */
async function saveHistory({
  user, accessToken, originalText, translatedText, sourceLanguage, targetLanguage,
  mode, modelUsed, inputType,
}) {
  try {
    const client = createUserClient(accessToken);
    const row = await translationsRepository.insert(client, {
      userId: user.id,
      originalText,
      translatedText,
      sourceLanguage: sourceLanguage ?? 'auto',
      targetLanguage,
      translationMode: mode,
      perspective: 'neutral',
      modelUsed,
      inputType,
    });
    return { saved: true, id: row.id, createdAt: row.createdAt, notice: null };
  } catch (error) {
    logger.error('Could not save translation history', { error: error?.message, userId: user.id });
    return { saved: false, id: null, createdAt: null, notice: 'The translation could not be saved to your history.' };
  }
}

/**
 * The text-to-text translation module.
 *
 *   validate (route) → Mayura via the orchestrator → shape the response
 *   → save one history row for a signed-in user
 *
 * The response is the application's contract:
 *   { originalText, translatedText, sourceLanguage, targetLanguage, modelUsed, ... }
 * and every value in it comes straight from the Sarvam answer - nothing is
 * ever filled in locally when the call fails.
 */
export const translationService = {
  async translateText({
    text, sourceLanguage = 'auto', targetLanguage, mode = 'formal',
    speakerGender, outputScript, numeralsFormat,
    user, accessToken,
  }) {
    const result = await translationOrchestrator.translateText({
      text, sourceLanguage, targetLanguage, mode, speakerGender, outputScript, numeralsFormat,
    });

    const data = {
      originalText: text,
      translatedText: result.translatedText,
      sourceLanguage: result.sourceLanguageCode ?? (sourceLanguage === 'auto' ? null : sourceLanguage),
      targetLanguage: result.targetLanguage,
      mode: result.modeUsed,
      modelUsed: result.modelUsed,
      notice: result.notice,
      saved: false,
      id: null,
      createdAt: null,
    };

    // Guests get the translation; only a signed-in user has a history to save to.
    if (!user || !accessToken) return data;

    const saved = await saveHistory({
      user,
      accessToken,
      originalText: text,
      translatedText: result.translatedText,
      sourceLanguage: data.sourceLanguage,
      targetLanguage,
      mode: result.modeUsed,
      modelUsed: result.modelUsed,
      inputType: 'text',
    });

    return {
      ...data,
      id: saved.id,
      createdAt: saved.createdAt,
      saved: saved.saved,
      notice: [data.notice, saved.notice].filter(Boolean).join(' ') || null,
    };
  },

  /**
   * Records a voice translation in the same history table (input_type "voice"),
   * so the History page's type filter and "Use again" work for spoken input too.
   */
  async saveVoiceTranslation({ user, accessToken, transcript, sourceLanguage, translation }) {
    if (!user || !accessToken) return { saved: false, id: null, createdAt: null, notice: null };

    return saveHistory({
      user,
      accessToken,
      originalText: transcript,
      translatedText: translation.translatedText,
      sourceLanguage,
      targetLanguage: translation.targetLanguage,
      mode: translation.modeUsed,
      modelUsed: translation.modelUsed,
      inputType: 'voice',
    });
  },
};
