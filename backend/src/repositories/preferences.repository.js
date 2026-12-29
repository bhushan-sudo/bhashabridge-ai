import { AppError } from '../utils/AppError.js';

const COLUMNS = 'id, user_id, preferred_language, default_target_language, preferred_voice, created_at, updated_at';

function toPreferences(row) {
  return {
    id: row.id,
    preferredLanguage: row.preferred_language,
    defaultTargetLanguage: row.default_target_language,
    preferredVoice: row.preferred_voice,
    updatedAt: row.updated_at,
  };
}

/** user_preferences has one row per user (UNIQUE user_id) - the sign-up trigger creates it. */
export const preferencesRepository = {
  async get(client, userId) {
    const { data, error } = await client
      .from('user_preferences')
      .select(COLUMNS)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new AppError('Could not load your preferences', 500, 'DATABASE_ERROR');
    return data ? toPreferences(data) : null;
  },

  async upsert(client, userId, patch) {
    const changes = {};
    if (patch.preferredLanguage !== undefined) changes.preferred_language = patch.preferredLanguage;
    if (patch.defaultTargetLanguage !== undefined) changes.default_target_language = patch.defaultTargetLanguage;
    if (patch.preferredVoice !== undefined) changes.preferred_voice = patch.preferredVoice;

    const { data, error } = await client
      .from('user_preferences')
      .upsert({ user_id: userId, ...changes }, { onConflict: 'user_id' })
      .select(COLUMNS)
      .single();

    if (error) throw new AppError('Could not save your preferences', 500, 'DATABASE_ERROR');
    return toPreferences(data);
  },
};
