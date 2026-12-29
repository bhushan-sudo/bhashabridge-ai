/**
 * Live integration tests — these call the real Sarvam API.
 *
 * They run only when backend/.env holds a real SARVAM_API_KEY; with no key (or
 * a placeholder like "test-sarvam-key") every test is skipped.
 *
 *   cd backend
 *   npm run test:integration
 */
import './setup-env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { env } from '../src/config/env.js';
import { mayuraService } from '../src/services/mayuraService.js';
import { saarasService } from '../src/services/saarasService.js';
import { bulbulService } from '../src/services/bulbulService.js';
import { sarvamLLMService } from '../src/services/sarvamLLMService.js';
import { translationOrchestrator } from '../src/services/translationOrchestrator.js';

// Sarvam dashboard keys look like sk_... — a placeholder from .env.example is not a real key.
const hasRealKey = env.SARVAM_API_KEY.startsWith('sk_') && !env.SARVAM_API_KEY.startsWith('sk_test');
const skip = hasRealKey ? false : 'no real SARVAM_API_KEY in backend/.env — live Sarvam tests skipped';

/** Audio produced by Bulbul is reused as the input for Saaras. */
let sampleWav = null;

test('Mayura: Hindi → Tamil with auto-detected source', { skip }, async () => {
  const result = await mayuraService.translate({
    text: 'नमस्ते, आप कैसे हैं?', sourceLanguage: 'auto', targetLanguage: 'ta-IN', mode: 'modern-colloquial',
  });

  console.log('  mayura →', JSON.stringify(result));
  assert.ok(result.translatedText.length > 0, 'translated text is empty');
  assert.equal(result.sourceLanguageCode, 'hi-IN');
  assert.equal(result.modelUsed, 'mayura:v1');
});

test('Mayura: Assamese (outside Mayura) falls back to sarvam-translate:v1 in formal mode', { skip }, async () => {
  const result = await mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'as-IN' });
  console.log('  mayura fallback →', JSON.stringify(result));
  assert.equal(result.modelUsed, 'sarvam-translate:v1');
  assert.ok(result.translatedText.length > 0);
});

test('Bulbul: synthesizes Hindi speech and returns WAV audio', { skip }, async () => {
  const result = await bulbulService.synthesize({
    text: 'नमस्ते, आप कैसे हैं?', languageCode: 'hi-IN', speaker: 'priya',
  });

  const bytes = Buffer.from(result.audioBase64, 'base64');
  sampleWav = bytes;
  console.log(`  bulbul → ${bytes.length} bytes, ${result.mimeType}`);
  assert.ok(bytes.length > 1000, 'audio is suspiciously small');
  assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF', 'expected a WAV file');
});

test('Saaras: transcribes the audio Bulbul just produced', { skip }, async () => {
  if (!sampleWav) {
    const speech = await bulbulService.synthesize({ text: 'नमस्ते, आप कैसे हैं?', languageCode: 'hi-IN', speaker: 'priya' });
    sampleWav = Buffer.from(speech.audioBase64, 'base64');
  }

  const result = await saarasService.transcribe({
    file: { buffer: sampleWav, mimetype: 'audio/wav', size: sampleWav.length, originalname: 'roundtrip.wav' },
    languageCode: 'hi-IN',
  });

  console.log('  saaras →', JSON.stringify(result));
  assert.ok(result.transcript.length > 0, 'transcript is empty');
  assert.equal(result.languageCode, 'hi-IN');
});

test('Sarvam 105B: explains the context of a Hindi sentence', { skip }, async () => {
  const result = await sarvamLLMService.explainContext({
    sourceText: 'नमस्ते, कैसे हो?',
    translatedText: 'Hello, how are you?',
    sourceLanguage: 'hi-IN',
    targetLanguage: 'en-IN',
  });

  console.log('  sarvam-105b explain →', JSON.stringify({
    literalMeaning: result.literalMeaning,
    tone: result.tone,
    idioms: result.idioms.length,
    confidence: result.confidence,
    alternatives: result.alternatives,
  }));

  assert.ok(result.literalMeaning.length > 0);
  assert.ok(result.naturalMeaning.length > 0);
  assert.ok(result.tone.label.length > 0);
  assert.ok(result.alternatives.formal.length > 0);
  assert.equal(result.model, 'sarvam-105b');

  const rephrased = await sarvamLLMService.rephrase({
    sourceText: 'नमस्ते, कैसे हो?',
    translatedText: 'Hello, how are you?',
    sourceLanguage: 'hi-IN',
    targetLanguage: 'hi-IN',
    perspective: 'respectful',
  });
  console.log('  sarvam-105b rephrase (respectful) →', JSON.stringify(rephrased.alternative));
  assert.ok(rephrased.alternative.length > 0);
});

test('Orchestrator: full voice-to-voice pipeline (hi → ta)', { skip }, async () => {
  if (!sampleWav) {
    const speech = await bulbulService.synthesize({ text: 'नमस्ते', languageCode: 'hi-IN', speaker: 'priya' });
    sampleWav = Buffer.from(speech.audioBase64, 'base64');
  }

  const result = await translationOrchestrator.translateVoice({
    file: { buffer: sampleWav, mimetype: 'audio/wav', size: sampleWav.length, originalname: 'roundtrip.wav' },
    targetLanguage: 'ta-IN',
    speaker: 'priya',
  });

  console.log('  voice pipeline →', JSON.stringify({
    transcript: result.transcript,
    sourceLanguage: result.sourceLanguage,
    translatedText: result.translation.translatedText,
    audioBytes: Buffer.from(result.audio.audioBase64, 'base64').length,
  }));

  assert.ok(result.transcript.length > 0);
  assert.ok(result.translation.translatedText.length > 0);
  assert.ok(result.audio.audioBase64.length > 100);
});
