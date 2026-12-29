import { translationOrchestrator } from './translationOrchestrator.js';

/** Feature service for text-to-speech - delegates to the orchestrator. */
export const ttsService = {
  synthesize(input) {
    return translationOrchestrator.synthesizeSpeech(input);
  },
};
