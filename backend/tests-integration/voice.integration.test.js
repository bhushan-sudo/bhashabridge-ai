/**
 * Live voice pipeline tests — real Sarvam calls.
 * Runs only with a real SARVAM_API_KEY (sk_...) in backend/.env.
 *
 *   cd backend && npm run test:integration
 */
import './setup-env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { env } from '../src/config/env.js';
import { bulbulService } from '../src/services/bulbulService.js';
import { translationOrchestrator } from '../src/services/translationOrchestrator.js';

const hasRealKey = env.SARVAM_API_KEY.startsWith('sk_') && !env.SARVAM_API_KEY.startsWith('sk_test');
const skip = hasRealKey ? false : 'no real SARVAM_API_KEY in backend/.env — live Sarvam tests skipped';

/** Synthesize a real clip with Bulbul, then push it through the whole pipeline. */
async function speakAndTranslate({ spokenText, spokenLanguage, targetLanguage }) {
  const spoken = await bulbulService.synthesize({ text: spokenText, languageCode: spokenLanguage });
  const buffer = Buffer.from(spoken.audioBase64, 'base64');
  assert.equal(buffer.subarray(0, 4).toString('ascii'), 'RIFF', 'Bulbul did not return a WAV');

  const result = await translationOrchestrator.translateVoice({
    file: { buffer, mimetype: 'audio/wav', size: buffer.length, originalname: 'clip.wav' },
    targetLanguage,
    sourceLanguage: 'auto',
  });

  const output = Buffer.from(result.audio.audioBase64, 'base64');
  console.log(`  ${spokenLanguage} → ${targetLanguage}: "${result.transcript}" → "${result.translation.translatedText}" (${output.length} bytes of audio, voice ${result.audio.speaker})`);

  assert.ok(result.transcript.length > 0, 'empty transcript');
  assert.ok(result.translation.translatedText.length > 0, 'empty translation');
  assert.ok(output.length > 1000, 'no real audio returned');
  assert.equal(output.subarray(0, 4).toString('ascii'), 'RIFF', 'translated audio is not a WAV');
  assert.equal(result.translation.targetLanguage, targetLanguage);
  return result;
}

test('Marathi voice → Hindi transcript, translation and speech', { skip }, async () => {
  const result = await speakAndTranslate({
    spokenText: 'तुम्ही कसे आहात?', spokenLanguage: 'mr-IN', targetLanguage: 'hi-IN',
  });
  assert.equal(result.sourceLanguage, 'mr-IN');
});

test('Hindi voice → Marathi transcript, translation and speech', { skip }, async () => {
  const result = await speakAndTranslate({
    spokenText: 'आप कैसे हैं?', spokenLanguage: 'hi-IN', targetLanguage: 'mr-IN',
  });
  assert.equal(result.sourceLanguage, 'hi-IN');
});

test('English voice → Hindi', { skip }, async () => {
  const result = await speakAndTranslate({
    spokenText: 'Where is the nearest railway station?', spokenLanguage: 'en-IN', targetLanguage: 'hi-IN',
  });
  assert.equal(result.sourceLanguage, 'en-IN');
});
