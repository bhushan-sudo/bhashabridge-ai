import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';

const { sarvamHttp, sarvamLlmHttp } = await import('../src/config/sarvam.js');
const { mayuraService } = await import('../src/services/mayuraService.js');
const { saarasService } = await import('../src/services/saarasService.js');
const { bulbulService } = await import('../src/services/bulbulService.js');
const { sarvamLLMService } = await import('../src/services/sarvamLLMService.js');
const { translationOrchestrator } = await import('../src/services/translationOrchestrator.js');

// ------------------------------------------------------------ fake Sarvam
// Every service goes through the two axios instances. Replacing their adapter
// intercepts the HTTP call, so the real request building and response parsing
// code still runs.
const requests = [];
let handler = async () => ({ data: {} });

function installFake(client) {
  client.defaults.adapter = async (config) => {
    const entry = { url: config.url, method: config.method, data: config.data };
    requests.push(entry);
    const result = await handler(entry);
    if (result.error) throw result.error;
    return { data: result.data, status: result.status ?? 200, statusText: 'OK', headers: {}, config };
  };
}
installFake(sarvamHttp);
installFake(sarvamLlmHttp);

beforeEach(() => { requests.length = 0; handler = async () => ({ data: {} }); });

const last = () => requests[requests.length - 1];
const lastJson = () => JSON.parse(last().data);
const axiosError = (status, data, code) => {
  const error = new Error(`Request failed with status code ${status}`);
  error.isAxiosError = true;
  error.code = code;
  error.response = { status, data, headers: {}, config: {} };
  return error;
};

const audioFile = (overrides = {}) => ({
  buffer: Buffer.from('fake audio bytes'),
  mimetype: 'audio/webm',
  size: 16,
  originalname: 'clip.webm',
  ...overrides,
});

// =================================================================== Mayura
test('mayura: sends the documented request body and maps the response', async () => {
  handler = async () => ({ data: { request_id: 'req-1', translated_text: 'வணக்கம்', source_language_code: 'hi-IN' } });

  const result = await mayuraService.translate({
    text: 'नमस्ते', sourceLanguage: 'auto', targetLanguage: 'ta-IN', mode: 'modern-colloquial',
  });

  assert.equal(last().url, '/translate');
  assert.equal(last().method, 'post');
  assert.deepEqual(lastJson(), {
    input: 'नमस्ते',
    source_language_code: 'auto',
    target_language_code: 'ta-IN',
    model: 'mayura:v1',
    mode: 'modern-colloquial',
    numerals_format: 'international',
  });
  assert.equal(result.translatedText, 'வணக்கம்');
  assert.equal(result.sourceLanguageCode, 'hi-IN');
  assert.equal(result.modelUsed, 'mayura:v1');
  assert.equal(result.notice, null);
});

test('mayura: optional options are sent only when provided', async () => {
  handler = async () => ({ data: { translated_text: 'x', source_language_code: 'hi-IN' } });
  await mayuraService.translate({
    text: 'नमस्ते', targetLanguage: 'ta-IN', speakerGender: 'Female', outputScript: 'roman', numeralsFormat: 'native',
  });
  const body = lastJson();
  assert.equal(body.speaker_gender, 'Female');
  assert.equal(body.output_script, 'roman');
  assert.equal(body.numerals_format, 'native');
});

test('mayura: a language outside Mayura falls back to sarvam-translate:v1 in formal mode with a notice', async () => {
  handler = async () => ({ data: { translated_text: 'নমস্কাৰ', source_language_code: 'hi-IN' } });

  const result = await mayuraService.translate({
    text: 'नमस्ते', targetLanguage: 'as-IN', mode: 'modern-colloquial',
  });

  const body = lastJson();
  assert.equal(body.model, 'sarvam-translate:v1');
  assert.equal(body.mode, 'formal');
  assert.equal(result.modelUsed, 'sarvam-translate:v1');
  assert.equal(result.modeUsed, 'formal');
  assert.match(result.notice, /formal mode/i);
});

test('mayura: a source language outside Mayura falls back to sarvam-translate:v1', async () => {
  handler = async () => ({ data: { translated_text: 'नमस्ते', source_language_code: 'as-IN' } });
  const result = await mayuraService.translate({
    text: 'নমস্কাৰ', sourceLanguage: 'as-IN', targetLanguage: 'hi-IN', mode: 'formal',
  });
  assert.equal(lastJson().model, 'sarvam-translate:v1');
  assert.equal(result.modelUsed, 'sarvam-translate:v1');
});

test('mayura: text over 1,000 characters switches to sarvam-translate:v1', async () => {
  handler = async () => ({ data: { translated_text: 'ok', source_language_code: 'hi-IN' } });
  const result = await mayuraService.translate({ text: 'क'.repeat(1200), targetLanguage: 'ta-IN', mode: 'formal' });
  assert.equal(lastJson().model, 'sarvam-translate:v1');
  assert.equal(result.modelUsed, 'sarvam-translate:v1');
});

test('mayura: text over 2,000 characters is rejected before any API call', async () => {
  await assert.rejects(
    () => mayuraService.translate({ text: 'क'.repeat(2001), targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 400 && error.code === 'TEXT_TOO_LONG',
  );
  assert.equal(requests.length, 0);
});

test('mayura: an unknown language is rejected before any API call', async () => {
  await assert.rejects(
    () => mayuraService.translate({ text: 'hello', targetLanguage: 'xx-XX' }),
    (error) => error.statusCode === 400 && error.code === 'UNSUPPORTED_LANGUAGE',
  );
  assert.equal(requests.length, 0);
});

test('mayura: a response without translated_text is SARVAM_BAD_RESPONSE', async () => {
  handler = async () => ({ data: { request_id: 'r', source_language_code: 'hi-IN' } });
  await assert.rejects(
    () => mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_BAD_RESPONSE',
  );
});

test('mayura: Sarvam 429 → 429 SARVAM_RATE_LIMITED', async () => {
  handler = async () => ({ error: axiosError(429, { error: { message: 'Rate limit exceeded', code: 'rate_limit_exceeded_error' } }) });
  await assert.rejects(
    () => mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 429 && error.code === 'SARVAM_RATE_LIMITED',
  );
});

test('mayura: Sarvam 401 → 502 SARVAM_AUTH_FAILED', async () => {
  handler = async () => ({ error: axiosError(401, { error: { message: 'Invalid api subscription key' } }) });
  await assert.rejects(
    () => mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_AUTH_FAILED',
  );
});

test('mayura: a timeout → 504 SARVAM_TIMEOUT and a dead network → 502 SARVAM_UNREACHABLE', async () => {
  handler = async () => ({ error: axiosError(undefined, undefined, 'ECONNABORTED') });
  await assert.rejects(
    () => mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 504 && error.code === 'SARVAM_TIMEOUT',
  );

  const networkError = new Error('connect ECONNREFUSED');
  networkError.code = 'ECONNREFUSED';
  networkError.request = {};
  handler = async () => ({ error: networkError });
  await assert.rejects(
    () => mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_UNREACHABLE',
  );
});

test('mayura: languageSupport marks the 11 Mayura languages', () => {
  const support = mayuraService.languageSupport();
  assert.equal(support.length, 23);
  assert.equal(support.find((l) => l.code === 'ta-IN').mayura, true);
  assert.equal(support.find((l) => l.code === 'as-IN').mayura, false);
});

// =================================================================== Saaras
test('saaras: sends multipart with saaras:v4 and returns the transcript', async () => {
  handler = async () => ({ data: { request_id: 'r1', transcript: 'नमस्ते', language_code: 'hi-IN', language_probability: 0.97 } });

  const result = await saarasService.transcribe({ file: audioFile(), languageCode: 'unknown' });

  assert.equal(last().url, '/speech-to-text');
  assert.ok(last().data instanceof FormData);
  assert.equal(last().data.get('model'), 'saaras:v4');
  assert.equal(last().data.get('mode'), 'transcribe');
  assert.equal(last().data.get('language_code'), 'unknown');
  assert.equal(result.transcript, 'नमस्ते');
  assert.equal(result.languageCode, 'hi-IN');
  assert.equal(result.languageProbability, 0.97);
});

test('saaras: rejects a wrong MIME type, an empty file, a long clip and an oversized file', async () => {
  await assert.rejects(() => saarasService.transcribe({ file: audioFile({ mimetype: 'text/plain' }) }),
    (error) => error.statusCode === 422 && error.code === 'AUDIO_INVALID');
  await assert.rejects(() => saarasService.transcribe({ file: audioFile({ buffer: Buffer.alloc(0), size: 0 }) }),
    (error) => error.statusCode === 422 && error.code === 'AUDIO_INVALID');
  await assert.rejects(() => saarasService.transcribe({ file: audioFile(), durationMs: 31000 }),
    (error) => error.statusCode === 422 && error.code === 'AUDIO_TOO_LONG');
  await assert.rejects(() => saarasService.transcribe({ file: audioFile({ size: 11 * 1024 * 1024 }) }),
    (error) => error.statusCode === 413 && error.code === 'PAYLOAD_TOO_LARGE');
  assert.equal(requests.length, 0);
});

test('saaras: rejects an unsupported language code', async () => {
  await assert.rejects(() => saarasService.transcribe({ file: audioFile(), languageCode: 'xx-XX' }),
    (error) => error.statusCode === 400 && error.code === 'UNSUPPORTED_LANGUAGE');
  assert.equal(requests.length, 0);
});

// =================================================================== Bulbul
test('bulbul: sends the voice request and returns playback-ready audio', async () => {
  handler = async () => ({ data: { request_id: 'r2', audios: ['UklGRg=='] } });

  const result = await bulbulService.synthesize({ text: 'வணக்கம்', languageCode: 'ta-IN', speaker: 'priya', pace: 1.1 });

  assert.equal(last().url, '/text-to-speech');
  assert.deepEqual(lastJson(), {
    text: 'வணக்கம்',
    language_code: 'ta-IN',
    model: 'bulbul:v3',
    speaker: 'priya',
    speech_sample_rate: 22050,
    output_audio_codec: 'wav',
    pace: 1.1,
  });
  assert.equal(result.audioBase64, 'UklGRg==');
  assert.equal(result.mimeType, 'audio/wav');
  assert.equal(result.dataUri, 'data:audio/wav;base64,UklGRg==');
});

test('bulbul: rejects an unknown speaker, an unsupported language and text over 2,500 characters', async () => {
  await assert.rejects(() => bulbulService.synthesize({ text: 'hi', languageCode: 'hi-IN', speaker: 'not-a-voice' }),
    (error) => error.statusCode === 400 && error.code === 'UNSUPPORTED_SPEAKER');
  await assert.rejects(() => bulbulService.synthesize({ text: 'hi', languageCode: 'as-IN' }),
    (error) => error.statusCode === 400 && error.code === 'UNSUPPORTED_LANGUAGE');
  await assert.rejects(() => bulbulService.synthesize({ text: 'क'.repeat(2501), languageCode: 'hi-IN' }),
    (error) => error.statusCode === 400 && error.code === 'TEXT_TOO_LONG');
  assert.equal(requests.length, 0);
});

test('bulbul: a response without audio is SARVAM_BAD_RESPONSE', async () => {
  handler = async () => ({ data: { request_id: 'r3', audios: [] } });
  await assert.rejects(() => bulbulService.synthesize({ text: 'hi', languageCode: 'hi-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_BAD_RESPONSE');
});

// ================================================================ Sarvam 105B
const EXPLANATION = {
  literalMeaning: 'Hello, how are you?',
  naturalMeaning: 'A casual greeting.',
  conversationalMeaning: 'A friendly way of asking how someone is doing.',
  tone: { label: 'informal and friendly', formality: 'informal', description: 'Short greeting, everyday words.' },
  culturalContext: { relevant: false, notes: [], caveat: 'Nothing specific to this sentence.' },
  idioms: [{ phrase: 'कैसे हो', kind: 'idiom', meaning: 'how are you', explanation: 'Everyday greeting between friends.' }],
  alternatives: { simple: 'नमस्ते, कैसे हो?', natural: 'नमस्ते, आप कैसे हैं?', formal: 'नमस्कार, आप कैसे हैं?', casual: 'हाय, कैसा है?' },
  confidence: 'high',
  ambiguity: '',
};

const chatReply = (content) => ({
  data: {
    id: 'chat-1',
    model: 'sarvam-105b',
    choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }],
    usage: { total_tokens: 120 },
  },
});

test('sarvam-105b explain: requests structured output and returns the validated explanation', async () => {
  handler = async () => chatReply(EXPLANATION);

  const result = await sarvamLLMService.explainContext({
    sourceText: 'नमस्ते, कैसे हो?', translatedText: 'Hello, how are you?', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN',
  });

  assert.equal(last().url, '/v2/chat/completions');
  const body = lastJson();
  assert.equal(body.model, 'sarvam-105b');
  assert.equal(body.response_format.type, 'json_schema');
  assert.equal(body.response_format.json_schema.strict, true);
  assert.equal(body.response_format.json_schema.name, 'context_explanation');
  assert.equal(body.reasoning_effort, 'none');
  assert.equal(body.messages[0].role, 'system');
  assert.match(body.messages[0].content, /MEANING/);
  assert.match(body.messages[0].content, /TONE/);
  assert.match(body.messages[0].content, /CULTURAL CONTEXT/);
  assert.match(body.messages[0].content, /IDIOMS AND EXPRESSIONS/);
  assert.match(body.messages[0].content, /ALTERNATIVES/);
  assert.deepEqual(JSON.parse(body.messages[1].content).sourceText, 'नमस्ते, कैसे हो?');

  assert.equal(result.literalMeaning, 'Hello, how are you?');
  assert.equal(result.tone.formality, 'informal');
  assert.equal(result.alternatives.formal, 'नमस्कार, आप कैसे हैं?');
  assert.equal(result.idioms[0].kind, 'idiom');
  assert.equal(result.culturalContext.relevant, false);
  assert.equal(result.confidence, 'high');
  assert.equal(result.model, 'sarvam-105b');
});

test('sarvam-105b: tolerates a JSON answer wrapped in code fences', async () => {
  handler = async () => chatReply('```json\n' + JSON.stringify(EXPLANATION) + '\n```');
  const result = await sarvamLLMService.explainContext({
    sourceText: 'a', translatedText: 'b', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN',
  });
  assert.equal(result.tone.label, 'informal and friendly');
});

test('sarvam-105b: malformed JSON and a schema mismatch are SARVAM_BAD_RESPONSE', async () => {
  handler = async () => chatReply('not json at all');
  await assert.rejects(
    () => sarvamLLMService.explainContext({ sourceText: 'a', translatedText: 'b', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_BAD_RESPONSE',
  );

  handler = async () => chatReply({ tone: 'x' });
  await assert.rejects(
    () => sarvamLLMService.explainContext({ sourceText: 'a', translatedText: 'b', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN' }),
    (error) => error.statusCode === 502 && error.code === 'SARVAM_BAD_RESPONSE',
  );
});

test('sarvam-105b rephrase: uses the perspective prompt and its own schema', async () => {
  handler = async () => chatReply({
    alternative: 'सर, कृपया मेरी सहायता कीजिए।',
    note: 'Uses a polite request form.',
    tone: { label: 'respectful', description: 'Polite request form addressed to the listener.' },
  });

  const result = await sarvamLLMService.rephrase({
    sourceText: 'मेरी मदद करो', translatedText: 'मेरी मदद करो', sourceLanguage: 'hi-IN', targetLanguage: 'hi-IN', perspective: 'respectful',
  });

  assert.equal(lastJson().response_format.json_schema.name, 'translation_rephrase');
  assert.match(lastJson().messages[0].content, /respectful/i);
  assert.equal(result.perspective, 'respectful');
  assert.equal(result.alternative, 'सर, कृपया मेरी सहायता कीजिए।');
});

test('sarvam-105b rephrase: an unknown perspective is rejected before any call', async () => {
  await assert.rejects(
    () => sarvamLLMService.rephrase({
      sourceText: 'a', translatedText: 'b', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN', perspective: 'sarcastic',
    }),
    (error) => error.statusCode === 400 && error.code === 'UNSUPPORTED_PERSPECTIVE',
  );
  assert.equal(requests.length, 0);
});

test('sarvam-105b compare: echoes the primary translation and adds alternative + tone comparison', async () => {
  handler = async () => chatReply({
    explanation: EXPLANATION,
    alternative: 'नमस्ते, आप कैसे हैं?',
    toneComparison: {
      original: 'informal', primary: 'neutral', alternative: 'friendly',
      summary: 'The alternative is warmer than the primary translation.',
    },
  });

  const result = await sarvamLLMService.compare({
    sourceText: 'नमस्ते, कैसे हो?', translatedText: 'Hello, how are you?',
    sourceLanguage: 'hi-IN', targetLanguage: 'en-IN', perspective: 'friendly', primaryModel: 'mayura:v1',
  });

  assert.equal(lastJson().response_format.json_schema.name, 'translation_compare');
  assert.equal(result.original.text, 'नमस्ते, कैसे हो?');
  assert.equal(result.primaryTranslation.text, 'Hello, how are you?'); // the Mayura answer, untouched
  assert.equal(result.primaryTranslation.model, 'mayura:v1');
  assert.equal(result.alternative.text, 'नमस्ते, आप कैसे हैं?');
  assert.equal(result.alternative.perspective, 'friendly');
  assert.equal(result.toneComparison.summary, 'The alternative is warmer than the primary translation.');
});

// =============================================================== Orchestrator
test('orchestrator: voice translation runs Saaras → Mayura → Bulbul in order', async () => {
  handler = async (request) => {
    if (request.url === '/speech-to-text') return { data: { transcript: 'नमस्ते', language_code: 'hi-IN', language_probability: 0.95 } };
    if (request.url === '/translate') return { data: { translated_text: 'வணக்கம்', source_language_code: 'hi-IN' } };
    if (request.url === '/text-to-speech') return { data: { audios: ['QUJD'] } };
    throw new Error(`unexpected call ${request.url}`);
  };

  const result = await translationOrchestrator.translateVoice({
    file: audioFile(), targetLanguage: 'ta-IN', speaker: 'priya',
  });

  assert.deepEqual(requests.map((r) => r.url), ['/speech-to-text', '/translate', '/text-to-speech']);
  assert.equal(result.transcript, 'नमस्ते');
  assert.equal(result.sourceLanguage, 'hi-IN');
  assert.equal(result.translation.translatedText, 'வணக்கம்');
  assert.equal(result.audio.dataUri, 'data:audio/wav;base64,QUJD');
});

test('orchestrator: silence stops the pipeline before translation', async () => {
  handler = async (request) => {
    if (request.url === '/speech-to-text') return { data: { transcript: '   ', language_code: 'hi-IN' } };
    throw new Error(`unexpected call ${request.url}`);
  };

  await assert.rejects(
    () => translationOrchestrator.translateVoice({ file: audioFile(), targetLanguage: 'ta-IN' }),
    (error) => error.statusCode === 422 && error.code === 'NO_SPEECH_DETECTED',
  );
  assert.deepEqual(requests.map((r) => r.url), ['/speech-to-text']);
});
