import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '10000';

const { sarvamHttp } = await import('../src/config/sarvam.js');
const { createApp } = await import('../src/app.js');
const { TEMP_AUDIO_DIR } = await import('../src/utils/audioUtils.js');

// ---------------------------------------------------------------- audio
/** A real, silent 16 kHz mono 16-bit WAV of the requested length. */
function makeWav(seconds, sampleRate = 16000) {
  const dataSize = Math.floor(seconds * sampleRate) * 2;
  const buffer = Buffer.alloc(44 + dataSize);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);          // PCM
  buffer.writeUInt16LE(1, 22);          // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  return buffer;
}

// ---------------------------------------------------------------- fake Sarvam
const calls = [];
let sarvamHandler = async (config) => {
  if (config.url === '/speech-to-text') return { data: { transcript: 'तुम्ही कसे आहात?', language_code: 'mr-IN', language_probability: 0.96 } };
  if (config.url === '/translate') return { data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN' } };
  if (config.url === '/text-to-speech') return { data: { audios: ['UklGRg=='] } };
  throw new Error(`unexpected Sarvam call ${config.url}`);
};

sarvamHttp.defaults.adapter = async (config) => {
  const isForm = config.data instanceof FormData;
  calls.push({
    url: config.url,
    body: isForm ? null : JSON.parse(config.data),
    form: isForm ? Object.fromEntries(['model', 'mode', 'language_code'].map((k) => [k, config.data.get(k)])) : null,
  });
  const reply = await sarvamHandler(config);
  if (reply.error) throw reply.error;
  return { data: reply.data, status: 200, statusText: 'OK', headers: {}, config };
};

const axiosError = (status, data) => {
  const error = new Error(`Request failed with status code ${status}`);
  error.isAxiosError = true;
  error.response = { status, data, headers: {}, config: {} };
  return error;
};

// ---------------------------------------------------------------- server
let server;
let base;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  calls.length = 0;
  sarvamHandler = async (config) => {
    if (config.url === '/speech-to-text') return { data: { transcript: 'तुम्ही कसे आहात?', language_code: 'mr-IN', language_probability: 0.96 } };
    if (config.url === '/translate') return { data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN' } };
    if (config.url === '/text-to-speech') return { data: { audios: ['UklGRg=='] } };
    throw new Error(`unexpected Sarvam call ${config.url}`);
  };
});

const tempFiles = () => (fs.existsSync(TEMP_AUDIO_DIR) ? fs.readdirSync(TEMP_AUDIO_DIR) : []);

async function waitForTempDirEmpty(ms = 1500) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (tempFiles().length === 0) return true;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  return tempFiles().length === 0;
}

function form(overrides = {}) {
  const f = new FormData();
  f.append('audio', new Blob([makeWav(1)], { type: 'audio/wav' }), 'clip.wav');
  f.append('targetLanguage', 'hi-IN');
  f.append('durationMs', '1000');
  for (const [key, value] of Object.entries(overrides)) f.set(key, value);
  return f;
}

const postVoice = (formData, path = '/api/v1/speech/translate') => fetch(base + path, { method: 'POST', body: formData });

// ---------------------------------------------------------------- tests
test('voice translation: audio → Saaras transcript → Mayura translation → Bulbul speech', async () => {
  const res = await postVoice(form());
  assert.equal(res.status, 201);

  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.transcript, 'तुम्ही कसे आहात?');
  assert.equal(body.data.sourceLanguage, 'mr-IN');
  assert.equal(body.data.translation.translatedText, 'आप कैसे हैं?');
  assert.equal(body.data.translation.modelUsed, 'mayura:v1');
  assert.equal(body.data.audio.dataUri, 'data:audio/wav;base64,UklGRg==');
  assert.equal(body.data.audio.speaker, 'priya'); // default voice for hi-IN

  // the three Sarvam calls, in order, with the right parameters
  assert.deepEqual(calls.map((c) => c.url), ['/speech-to-text', '/translate', '/text-to-speech']);

  // Saaras: original-language transcription, NOT translation to English
  assert.equal(calls[0].form.mode, 'transcribe');
  assert.equal(calls[0].form.model, 'saaras:v4');
  assert.equal(calls[0].form.language_code, 'unknown');

  // Mayura: the detected source language is used, target as requested
  assert.equal(calls[1].body.model, 'mayura:v1');
  assert.equal(calls[1].body.source_language_code, 'mr-IN');
  assert.equal(calls[1].body.target_language_code, 'hi-IN');
  assert.equal(calls[1].body.input, 'तुम्ही कसे आहात?');

  // Bulbul: target language and the compatible default voice
  assert.equal(calls[2].body.model, 'bulbul:v3');
  assert.equal(calls[2].body.language_code, 'hi-IN');
  assert.equal(calls[2].body.speaker, 'priya');
  assert.equal(calls[2].body.text, 'आप कैसे हैं?');
});

test('the temporary audio file is deleted after the request', async () => {
  assert.equal(await waitForTempDirEmpty(), true);
  const res = await postVoice(form());
  assert.equal(res.status, 201);
  assert.equal(await waitForTempDirEmpty(), true, 'temp file was not cleaned up');
});

test('a chosen speaker is passed to Bulbul', async () => {
  const f = form();
  f.set('speaker', 'neha');
  const res = await postVoice(f);
  assert.equal(res.status, 201);
  assert.equal(calls[2].body.speaker, 'neha');
  assert.equal((await res.json()).data.audio.speaker, 'neha');
});

test('a spoken language chosen by the user is sent to Saaras instead of "unknown"', async () => {
  const f = form();
  f.set('sourceLanguage', 'mr-IN');
  await postVoice(f);
  assert.equal(calls[0].form.language_code, 'mr-IN');
});

test('an unsupported MIME type is rejected with 422 and no Sarvam call', async () => {
  const f = new FormData();
  f.append('audio', new Blob(['not audio'], { type: 'text/plain' }), 'note.txt');
  f.append('targetLanguage', 'hi-IN');

  const res = await postVoice(f);
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error.code, 'UNPROCESSABLE_ENTITY');
  assert.equal(calls.length, 0);
  assert.equal(await waitForTempDirEmpty(), true);
});

test('a missing file is rejected with 400', async () => {
  const f = new FormData();
  f.append('targetLanguage', 'hi-IN');
  const res = await postVoice(f);
  assert.equal(res.status, 400);
  assert.equal(calls.length, 0);
});

test('a clip longer than 30 seconds is rejected - by the declared duration', async () => {
  const f = form();
  f.set('durationMs', '31000');
  const res = await postVoice(f);
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error.code, 'AUDIO_TOO_LONG');
  assert.equal(calls.length, 0);
});

test('a 31-second WAV is rejected by its real header length even without durationMs', async () => {
  const f = new FormData();
  f.append('audio', new Blob([makeWav(31)], { type: 'audio/wav' }), 'long.wav');
  f.append('targetLanguage', 'hi-IN');

  const res = await postVoice(f);
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.error.code, 'AUDIO_TOO_LONG');
  assert.match(body.message, /31 seconds/);
  assert.equal(calls.length, 0);
  assert.equal(await waitForTempDirEmpty(), true);
});

test('a file above the size cap is rejected with 413', async () => {
  const f = new FormData();
  f.append('audio', new Blob([Buffer.alloc(11 * 1024 * 1024)], { type: 'audio/webm' }), 'big.webm');
  f.append('targetLanguage', 'hi-IN');

  const res = await postVoice(f);
  assert.equal(res.status, 413);
  assert.equal(calls.length, 0);
});

test('Saaras failure → 502 SPEECH_UPSTREAM_ERROR, nothing else is called, temp file removed', async () => {
  sarvamHandler = async (config) => {
    if (config.url === '/speech-to-text') return { error: axiosError(503, { error: { message: 'unavailable' } }) };
    throw new Error('should not be reached');
  };

  const res = await postVoice(form());
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, 'SARVAM_UNAVAILABLE');
  assert.equal(calls.length, 1);
  assert.equal(await waitForTempDirEmpty(), true);
});

test('translation failure → 502 TRANSLATION_UPSTREAM_ERROR and no speech is generated', async () => {
  sarvamHandler = async (config) => {
    if (config.url === '/speech-to-text') return { data: { transcript: 'नमस्ते', language_code: 'hi-IN' } };
    if (config.url === '/translate') return { error: axiosError(500, { error: { message: 'boom' } }) };
    throw new Error('should not be reached');
  };

  const res = await postVoice(form());
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, 'SARVAM_UPSTREAM_ERROR');
  assert.equal(calls.length, 2);
});

test('Bulbul failure → 502 TTS_UPSTREAM_ERROR', async () => {
  sarvamHandler = async (config) => {
    if (config.url === '/speech-to-text') return { data: { transcript: 'नमस्ते', language_code: 'hi-IN' } };
    if (config.url === '/translate') return { data: { translated_text: 'Hello', source_language_code: 'hi-IN' } };
    return { error: axiosError(503, { error: { message: 'down' } }) };
  };

  const res = await postVoice(form());
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, 'SARVAM_UNAVAILABLE');
  assert.equal(calls.length, 3);
});

test('silence → 422 NO_SPEECH_DETECTED and the pipeline stops after Saaras', async () => {
  sarvamHandler = async () => ({ data: { transcript: '   ', language_code: 'hi-IN' } });

  const res = await postVoice(form());
  assert.equal(res.status, 422);
  assert.equal((await res.json()).error.code, 'NO_SPEECH_DETECTED');
  assert.equal(calls.length, 1);
});

test('a signed-in voice translation is saved to history with input_type voice', async () => {
  const { authGateway } = await import('../src/services/authGateway.js');
  const { translationsRepository } = await import('../src/repositories/translations.repository.js');

  const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
  authGateway.getUser = async (token) => (token === 'token-asha'
    ? { data: { user: USER }, error: null }
    : { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } });

  const rows = [];
  translationsRepository.insert = async (client, row) => { rows.push(row); return { id: 'tr-voice-1', createdAt: '2026-12-27T10:00:00Z' }; };

  const res = await fetch(base + '/api/v1/speech/translate', {
    method: 'POST',
    headers: { authorization: 'Bearer token-asha' },
    body: form(),
  });
  assert.equal(res.status, 201);

  const body = await res.json();
  assert.equal(body.data.saved, true);
  assert.equal(body.data.id, 'tr-voice-1');

  assert.equal(rows.length, 1);
  assert.equal(rows[0].userId, USER.id);
  assert.equal(rows[0].inputType, 'voice');
  assert.equal(rows[0].originalText, 'तुम्ही कसे आहात?');
  assert.equal(rows[0].translatedText, 'आप कैसे हैं?');
  assert.equal(rows[0].sourceLanguage, 'mr-IN');
  assert.equal(rows[0].targetLanguage, 'hi-IN');
  assert.equal(rows[0].modelUsed, 'mayura:v1');
});

test('transcribe endpoint returns the original-language transcript only', async () => {
  const f = new FormData();
  f.append('audio', new Blob([makeWav(1)], { type: 'audio/wav' }), 'clip.wav');

  const res = await postVoice(f, '/api/v1/speech/transcribe');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.transcript, 'तुम्ही कसे आहात?');
  assert.equal(body.data.languageCode, 'mr-IN');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].form.mode, 'transcribe');
});
