import { api } from '../lib/api.js';

/** The user's default languages and voice. */
export const preferencesService = {
  get: () => api.get('/preferences').then((res) => res.data.data),
  update: (patch) => api.put('/preferences', patch).then((res) => res.data.data),
};
