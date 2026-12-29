import { translationOrchestrator } from './translationOrchestrator.js';
import { cached } from '../utils/responseCache.js';

/** Explanations are stable for the same inputs - keep them for ten minutes. */
const CACHE_TTL_MS = 10 * 60 * 1000;

const keyOf = (scope, input, extra = []) => `${scope}:${JSON.stringify([
  input.sourceText, input.translatedText, input.sourceLanguage, input.targetLanguage, ...extra,
])}`;

/**
 * Contextual translation service. Mayura remains the primary translator; this
 * service only explains the translation and offers alternatives.
 */
export const aiService = {
  explainContext(input) {
    return cached(keyOf('explain', input), CACHE_TTL_MS, () => translationOrchestrator.explainContext(input));
  },

  rephrase(input) {
    const perspective = input.perspective ?? 'normal';
    return cached(keyOf('rephrase', input, [perspective]), CACHE_TTL_MS,
      () => translationOrchestrator.rephrase({ ...input, perspective }));
  },

  compare(input) {
    const perspective = input.perspective ?? 'normal';
    return cached(keyOf('compare', input, [perspective, input.primaryModel ?? '']), CACHE_TTL_MS,
      () => translationOrchestrator.compare({ ...input, perspective }));
  },
};
