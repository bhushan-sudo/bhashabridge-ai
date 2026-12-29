import { createUserClient } from '../config/supabase.js';
import { preferencesRepository } from '../repositories/preferences.repository.js';

/** The user's default languages and voice, stored in user_preferences. */
export const preferencesService = {
  async get({ user, accessToken }) {
    const client = createUserClient(accessToken);
    const preferences = await preferencesRepository.get(client, user.id);

    // The sign-up trigger normally creates the row; fall back to the column defaults.
    return preferences ?? {
      preferredLanguage: 'hi-IN',
      defaultTargetLanguage: 'en-IN',
      preferredVoice: 'shubh',
      updatedAt: null,
    };
  },

  async update({ user, accessToken, ...patch }) {
    const client = createUserClient(accessToken);
    return preferencesRepository.upsert(client, user.id, patch);
  },
};
