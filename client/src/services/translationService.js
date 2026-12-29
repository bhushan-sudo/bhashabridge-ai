import { api } from '../lib/api.js';

/** Text translation + saving a translation to the user's phrase book. */
export const translationService = {
  translate: (payload) => api.post('/translate', payload).then((res) => res.data.data),

  save: (translationId) => api.post('/saved-phrases', { translationId }).then((res) => res.data.data),
};
