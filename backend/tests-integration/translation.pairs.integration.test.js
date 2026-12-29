/**
 * Live translation tests — real Sarvam API calls for the language pairs the
 * module promises. Runs only with a real SARVAM_API_KEY (sk_...) in backend/.env.
 *
 *   cd backend && npm run test:integration
 */
import './setup-env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { env } from '../src/config/env.js';
import { translationService } from '../src/services/translationService.js';

const hasRealKey = env.SARVAM_API_KEY.startsWith('sk_') && !env.SARVAM_API_KEY.startsWith('sk_test');
const skip = hasRealKey ? false : 'no real SARVAM_API_KEY in backend/.env — live Sarvam tests skipped';

const PAIRS = [
  { name: 'Marathi → Hindi', text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'modern-colloquial' },
  { name: 'Hindi → Marathi', text: 'आप कैसे हैं?', sourceLanguage: 'hi-IN', targetLanguage: 'mr-IN', mode: 'formal' },
  { name: 'English → Marathi', text: 'Where is the nearest railway station?', sourceLanguage: 'en-IN', targetLanguage: 'mr-IN', mode: 'formal' },
  { name: 'Hindi → Tamil', text: 'नमस्ते, आप कैसे हैं?', sourceLanguage: 'hi-IN', targetLanguage: 'ta-IN', mode: 'modern-colloquial' },
  { name: 'Tamil → Bengali', text: 'வணக்கம்', sourceLanguage: 'ta-IN', targetLanguage: 'bn-IN', mode: 'formal' },
  { name: 'Assamese → Hindi (sarvam-translate:v1 fallback)', text: 'নমস্কাৰ', sourceLanguage: 'as-IN', targetLanguage: 'hi-IN', mode: 'formal' },
];

for (const pair of PAIRS) {
  test(`${pair.name}: real translation through translationService`, { skip }, async () => {
    const result = await translationService.translateText({
      text: pair.text,
      sourceLanguage: pair.sourceLanguage,
      targetLanguage: pair.targetLanguage,
      mode: pair.mode,
    });

    console.log(`  ${pair.name} → ${JSON.stringify(result.translatedText)} (${result.modelUsed})`);

    assert.equal(result.originalText, pair.text);
    assert.ok(result.translatedText.length > 0, 'empty translation');
    assert.equal(result.targetLanguage, pair.targetLanguage);
    assert.ok(['mayura:v1', 'sarvam-translate:v1'].includes(result.modelUsed));
    assert.equal(result.saved, false, 'no user → nothing saved');
  });
}
