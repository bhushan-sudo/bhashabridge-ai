import { api } from '../lib/api.js';

/**
 * Voice endpoints. FormData is sent as multipart/form-data - axios lets the
 * browser set the boundary when the content type is multipart.
 */
const multipart = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 120000 };

export const speechService = {
  /** audio → transcript + translation + translated speech */
  translate: (formData) => api.post('/speech/translate', formData, multipart).then((res) => res.data.data),

  /** audio → transcript only */
  transcribe: (formData) => api.post('/speech/transcribe', formData, multipart).then((res) => res.data.data),
};
