import { api } from '../lib/api.js';

/** Text-to-speech (Bulbul v3) — used by the Listen button on a translation. */
export const ttsService = {
  synthesize: (payload) => api.post('/tts', payload).then((res) => res.data.data),
};
