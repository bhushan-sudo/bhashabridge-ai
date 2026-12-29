import { AppError } from '../utils/AppError.js';
import { savedPhrasesRepository } from '../repositories/savedPhrases.repository.js';
import { createUserClient } from '../config/supabase.js';

/**
 * Saved phrases — the user's phrase book. Every query runs with the user's
 * token (RLS) and carries the authenticated user's id as a second guard.
 */
export const savedPhrasesService = {
  async create({ user, accessToken, translationId, note }) {
    const client = createUserClient(accessToken);
    return savedPhrasesRepository.insert(client, { userId: user.id, translationId, note });
  },

  async list({ user, accessToken, limit = 20, q }) {
    const client = createUserClient(accessToken);
    return savedPhrasesRepository.list(client, { userId: user.id, limit, q });
  },

  async update({ id, note, user, accessToken }) {
    const client = createUserClient(accessToken);
    const phrase = await savedPhrasesRepository.updateNote(client, id, note, user.id);
    if (!phrase) throw AppError.notFound('Saved phrase not found');
    return phrase;
  },

  async remove({ id, user, accessToken }) {
    const client = createUserClient(accessToken);
    const removed = await savedPhrasesRepository.remove(client, id, user.id);
    if (!removed) throw AppError.notFound('Saved phrase not found');
    return { deleted: true, id };
  },
};
