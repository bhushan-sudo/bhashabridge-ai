import { AppError } from '../utils/AppError.js';
import { sanitizeSearchTerm } from '../utils/search.js';

const PHRASE_COLUMNS = 'id, translation_id, note, created_at, translations(source_text, translated_text, source_language, target_language, model_used)';

function toPhrase(row) {
  const translation = row.translations ?? {};
  return {
    id: row.id,
    translationId: row.translation_id,
    note: row.note ?? null,
    createdAt: row.created_at,
    translation: {
      originalText: translation.source_text ?? null,
      translatedText: translation.translated_text ?? null,
      sourceLanguage: translation.source_language ?? null,
      targetLanguage: translation.target_language ?? null,
      modelUsed: translation.model_used ?? null,
    },
  };
}

/**
 * Data access for saved_phrases. The client carries the caller's token, so
 * Row Level Security decides what the user may save (only their own
 * translations) and the UNIQUE(user_id, translation_id) rule stops duplicates.
 */
export const savedPhrasesRepository = {
  async insert(client, { userId, translationId, note }) {
    const { data, error } = await client
      .from('saved_phrases')
      .insert({ user_id: userId, translation_id: translationId, note: note ?? null })
      .select('id, translation_id, note, created_at')
      .single();

    if (error) {
      if (error.code === '23505') throw AppError.conflict('This translation is already saved.');
      if (error.code === '42501') throw AppError.forbidden('You can only save your own translations.');
      if (error.code === '23503') throw AppError.notFound('Translation not found.');
      throw new AppError('Could not save the phrase', 500, 'DATABASE_ERROR');
    }

    return {
      id: data.id,
      translationId: data.translation_id,
      note: data.note ?? null,
      createdAt: data.created_at,
    };
  },

  /**
   * The phrase book, newest first.
   * A search term matches the note OR the text of the saved translation
   * (two small queries: matching translations, then the phrases).
   */
  async list(client, { userId, limit = 20, q }) {
    let query = client
      .from('saved_phrases')
      .select(PHRASE_COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (q) {
      const term = sanitizeSearchTerm(q);
      if (term) {
        const { data: matches, error: matchError } = await client
          .from('translations')
          .select('id')
          .or(`source_text.ilike.%${term}%,translated_text.ilike.%${term}%`)
          .limit(200);

        if (matchError) throw new AppError('Could not search saved phrases', 500, 'DATABASE_ERROR');

        const ids = (matches ?? []).map((row) => row.id);
        const filters = [`note.ilike.%${term}%`];
        if (ids.length > 0) filters.push(`translation_id.in.(${ids.join(',')})`);
        query = query.or(filters.join(','));
      }
    }

    const { data, error } = await query;
    if (error) throw new AppError('Could not load saved phrases', 500, 'DATABASE_ERROR');
    return { items: (data ?? []).map(toPhrase) };
  },

  async updateNote(client, id, note, userId) {
    const { data, error } = await client
      .from('saved_phrases')
      .update({ note })
      .eq('id', id)
      .eq('user_id', userId)
      .select(PHRASE_COLUMNS)
      .maybeSingle();

    if (error) throw new AppError('Could not update the phrase', 500, 'DATABASE_ERROR');
    return data ? toPhrase(data) : null;
  },

  async remove(client, id, userId) {
    const { data, error } = await client
      .from('saved_phrases')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id');

    if (error) throw new AppError('Could not delete the phrase', 500, 'DATABASE_ERROR');
    return (data ?? []).length > 0;
  },
};
