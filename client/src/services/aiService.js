import { api } from '../lib/api.js';

/**
 * Contextual translation endpoints (Sarvam 105B).
 * Mayura stays the primary translator; these calls only explain and rephrase.
 */
export const aiService = {
  explain: (payload) => api.post('/ai/explain', payload).then((res) => res.data.data),
  rephrase: (payload) => api.post('/ai/rephrase', payload).then((res) => res.data.data),
  compare: (payload) => api.post('/ai/compare', payload).then((res) => res.data.data),
};
