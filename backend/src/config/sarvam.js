import axios from 'axios';
import { env } from './env.js';
import { SARVAM_MODELS } from './constants.js';

/**
 * Sarvam AI endpoints - verified against docs.sarvam.ai (26 Dec 2026).
 * Paths are relative to SARVAM_API_BASE_URL (https://api.sarvam.ai).
 */
export const SARVAM_ENDPOINTS = {
  translate: '/translate',
  speechToText: '/speech-to-text',
  textToSpeech: '/text-to-speech',
  chatCompletions: '/v2/chat/completions',
};

/**
 * Model ids in one place. An environment variable can override each one
 * without touching code; the defaults are the verified ids from constants.js.
 */
export const SARVAM_MODEL_CONFIG = {
  translate: env.SARVAM_TRANSLATE_MODEL || SARVAM_MODELS.translate,                    // mayura:v1
  translateFallback: env.SARVAM_TRANSLATE_FALLBACK_MODEL || SARVAM_MODELS.translateAllLanguages, // sarvam-translate:v1
  speechToText: env.SARVAM_STT_MODEL || SARVAM_MODELS.speechToText,                   // saaras:v4
  textToSpeech: env.SARVAM_TTS_MODEL || SARVAM_MODELS.textToSpeech,                   // bulbul:v3
  chat: env.SARVAM_LLM_MODEL || SARVAM_MODELS.chat,                                   // sarvam-105b
};

/**
 * The one axios instance that talks to Sarvam for text and audio.
 * The api-subscription-key header is added here and nowhere else, so the key
 * never appears in a service, a controller or a response.
 */
export const sarvamHttp = axios.create({
  baseURL: env.SARVAM_API_BASE_URL,
  timeout: env.SARVAM_TIMEOUT_MS,
  headers: { 'api-subscription-key': env.SARVAM_API_KEY },
  maxBodyLength: Infinity,
  maxContentLength: Infinity,
});

/**
 * A second instance for the language model: the same key and base URL, but a
 * longer timeout because sarvam-105b answers more slowly than the speech APIs.
 */
export const sarvamLlmHttp = axios.create({
  baseURL: env.SARVAM_API_BASE_URL,
  timeout: env.SARVAM_LLM_TIMEOUT_MS,
  headers: { 'api-subscription-key': env.SARVAM_API_KEY },
  maxBodyLength: Infinity,
  maxContentLength: Infinity,
});
