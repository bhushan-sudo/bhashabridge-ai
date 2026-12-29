import { AppError } from '../utils/AppError.js';
import { translationsRepository } from '../repositories/translations.repository.js';
import { createUserClient } from '../config/supabase.js';

/**
 * Translation history — every query runs with the caller's own token (RLS)
 * and is filtered on the authenticated user's id. No user id is ever read
 * from the request body or query string.
 */
export const historyService = {
  async list({ user, accessToken, limit = 20, cursor, q, sourceLanguage, targetLanguage, inputType, sort }) {
    const client = createUserClient(accessToken);
    return translationsRepository.list(client, {
      userId: user.id, limit, cursor, q, sourceLanguage, targetLanguage, inputType, sort,
    });
  },

  async getById({ id, user, accessToken }) {
    const client = createUserClient(accessToken);
    const item = await translationsRepository.findById(client, id, user.id);
    if (!item) throw AppError.notFound('Translation not found');
    return item;
  },

  async remove({ id, user, accessToken }) {
    const client = createUserClient(accessToken);
    const removed = await translationsRepository.remove(client, id, user.id);
    if (!removed) throw AppError.notFound('Translation not found');
    return { deleted: true, id };
  },
};
