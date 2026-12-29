import { translationOrchestrator } from './translationOrchestrator.js';

/**
 * Text translation service — temporarily delegates directly to
 * translationOrchestrator so guests can test live Sarvam translations
 * before Supabase persistence is configured.
 */
export const translateService = {
  async translateText({ user: _user, ...input }) {
    return translationOrchestrator.translateText(input);
  },
};
