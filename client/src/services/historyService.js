import { api } from '../lib/api.js';

/** Translation history (GET /history, GET/DELETE /history/:id). */
export const historyService = {
  list: (params = {}) => api.get('/history', { params }).then((res) => res.data.data),
  get: (id) => api.get(`/history/${id}`).then((res) => res.data.data),
  remove: (id) => api.delete(`/history/${id}`).then((res) => res.data.data),
};
