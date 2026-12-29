import { AppError } from '../utils/AppError.js';
import { sanitizeSearchTerm } from '../utils/search.js';

const COLUMNS = 'id, source_text, translated_text, source_language, target_language, translation_mode, perspective, model_used, input_type, created_at';

function toTranslation(row) {
  return {
    id: row.id,
    originalText: row.source_text,
    translatedText: row.translated_text,
    sourceLanguage: row.source_language,
    targetLanguage: row.target_language,
    mode: row.translation_mode,
    perspective: row.perspective,
    modelUsed: row.model_used,
    inputType: row.input_type,
    createdAt: row.created_at,
  };
}

/**
 * Data access for the translations table.
 * The client passed in carries the caller's access token (createUserClient),
 * so Row Level Security decides which rows a user may read or write; every
 * query also filters on user_id as a second guard.
 */
export const translationsRepository = {
  async insert(client, row) {
    const { data, error } = await client
      .from('translations')
      .insert({
        user_id: row.userId,
        source_text: row.originalText,
        translated_text: row.translatedText,
        source_language: row.sourceLanguage,
        target_language: row.targetLanguage,
        translation_mode: row.translationMode,
        perspective: row.perspective ?? 'neutral',
        model_used: row.modelUsed,
        input_type: row.inputType ?? 'text',
      })
      .select('id, created_at')
      .single();

    if (error) throw new AppError('Could not save the translation to history', 500, 'DATABASE_ERROR');
    return { id: data.id, createdAt: data.created_at };
  },

  /**
   * Filtered, sorted, cursor-paginated history.
   * The cursor is the created_at of the last item of the previous page.
   */
  async list(client, {
    userId, limit = 20, cursor, q, sourceLanguage, targetLanguage, inputType, sort = 'newest',
  }) {
    const ascending = sort === 'oldest';

    let query = client
      .from('translations')
      .select(COLUMNS)
      .eq('user_id', userId)
      .order('created_at', { ascending })
      .limit(limit + 1);

    if (q) {
      const term = sanitizeSearchTerm(q);
      if (term) query = query.or(`source_text.ilike.%${term}%,translated_text.ilike.%${term}%`);
    }
    if (sourceLanguage) query = query.eq('source_language', sourceLanguage);
    if (targetLanguage) query = query.eq('target_language', targetLanguage);
    if (inputType) query = query.eq('input_type', inputType);
    if (cursor) query = ascending ? query.gt('created_at', cursor) : query.lt('created_at', cursor);

    const { data, error } = await query;
    if (error) throw new AppError('Could not load the translation history', 500, 'DATABASE_ERROR');

    const rows = data ?? [];
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];

    return {
      items: page.map(toTranslation),
      nextCursor: hasMore && last ? last.created_at : null,
    };
  },

  async findById(client, id, userId) {
    const { data, error } = await client
      .from('translations')
      .select(COLUMNS)
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();

    if (error) throw new AppError('Could not load the translation', 500, 'DATABASE_ERROR');
    return data ? toTranslation(data) : null;
  },

  async remove(client, id, userId) {
    const { data, error } = await client
      .from('translations')
      .delete()
      .eq('id', id)
      .eq('user_id', userId)
      .select('id');

    if (error) throw new AppError('Could not delete the translation', 500, 'DATABASE_ERROR');
    return (data ?? []).length > 0;
  },
};
