import { api } from '../lib/api.js';

/** Saved phrases — the user's phrase book. */
export const phrasesService = {
  list: (params = {}) => api.get('/saved-phrases', { params }).then((res) => res.data.data),
  create: (translationId, note) => api.post('/saved-phrases', { translationId, ...(note ? { note } : {}) }).then((res) => res.data.data),
  updateNote: (id, note) => api.patch(`/saved-phrases/${id}`, { note }).then((res) => res.data.data),
  remove: (id) => api.delete(`/saved-phrases/${id}`).then((res) => res.data.data),
};
