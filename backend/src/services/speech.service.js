import { translationOrchestrator } from './translationOrchestrator.js';

/** Feature service for voice: transcription and the voice-to-voice pipeline. */
export const speechService = {
  transcribe(input) {
    return translationOrchestrator.transcribe(input);
  },
  translateVoice(input) {
    return translationOrchestrator.translateVoice(input);
  },
};
