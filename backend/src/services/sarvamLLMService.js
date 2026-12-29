import { z } from 'zod';
import { sarvamLlmHttp, SARVAM_ENDPOINTS, SARVAM_MODEL_CONFIG } from '../config/sarvam.js';
import { SARVAM_LIMITS, LANGUAGE_NAMES } from '../config/constants.js';
import { AppError } from '../utils/AppError.js';
import { mapSarvamError, badSarvamResponse } from '../utils/sarvamError.js';
import {
  buildExplainPrompt, buildRephrasePrompt, buildComparePrompt, PERSPECTIVES,
} from './aiPrompts.js';

/**
 * Sarvam 105B (sarvam-105b) via POST /v2/chat/completions.
 *
 * It explains a translation and offers alternatives - it never replaces the
 * primary translation, which stays with Mayura. Answers come back as
 * Structured Outputs (response_format json_schema) and are validated with zod.
 */

const toneSchema = z.object({
  label: z.string().min(1),
  formality: z.enum(['formal', 'neutral', 'informal']),
  description: z.string().min(1),
});

const culturalContextSchema = z.object({
  relevant: z.boolean(),
  notes: z.array(z.string()).max(5),
  caveat: z.string(),
});

const idiomSchema = z.object({
  phrase: z.string().min(1),
  kind: z.enum(['idiom', 'slang', 'local expression', 'figurative']),
  meaning: z.string().min(1),
  explanation: z.string().min(1),
});

const alternativesSchema = z.object({
  simple: z.string().min(1),
  natural: z.string().min(1),
  formal: z.string().min(1),
  casual: z.string().min(1),
});

const explanationSchema = z.object({
  literalMeaning: z.string().min(1),
  naturalMeaning: z.string().min(1),
  conversationalMeaning: z.string().min(1),
  tone: toneSchema,
  culturalContext: culturalContextSchema,
  idioms: z.array(idiomSchema).max(8),
  alternatives: alternativesSchema,
  confidence: z.enum(['high', 'medium', 'low']),
  ambiguity: z.string(),
});

const rephraseSchema = z.object({
  alternative: z.string().min(1),
  note: z.string().min(1),
  tone: z.object({ label: z.string().min(1), description: z.string().min(1) }),
});

const compareSchema = z.object({
  explanation: explanationSchema,
  alternative: z.string().min(1),
  toneComparison: z.object({
    original: z.string().min(1),
    primary: z.string().min(1),
    alternative: z.string().min(1),
    summary: z.string().min(1),
  }),
});

/** Pulls the JSON object out of the model's answer (tolerates ``` fences). */
function parseJsonAnswer(content) {
  if (typeof content !== 'string' || content.trim() === '') {
    throw badSarvamResponse('The language model returned an empty answer.');
  }
  let text = content.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw badSarvamResponse('The language model did not return JSON.');
  }
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    throw badSarvamResponse('The language model returned malformed JSON.');
  }
}

async function completeJson({ name, system, schema, user, maxTokens }) {
  const body = {
    model: SARVAM_MODEL_CONFIG.chat,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: JSON.stringify(user) },
    ],
    temperature: 0.2,
    max_tokens: maxTokens ?? SARVAM_LIMITS.chatMaxOutputTokens,
    reasoning_effort: 'none', // deterministic structured answer, faster and cheaper
    response_format: {
      type: 'json_schema',
      json_schema: { name, strict: true, schema },
    },
  };

  let data;
  try {
    ({ data } = await sarvamLlmHttp.post(SARVAM_ENDPOINTS.chatCompletions, body));
  } catch (error) {
    throw mapSarvamError(error, 'CONTEXT_UPSTREAM_ERROR');
  }

  const content = data?.choices?.[0]?.message?.content;
  return {
    parsed: parseJsonAnswer(content),
    model: data?.model ?? SARVAM_MODEL_CONFIG.chat,
    requestId: data?.id ?? null,
    usage: data?.usage ?? null,
  };
}

function assertPerspective(perspective) {
  if (!PERSPECTIVES.includes(perspective)) {
    throw new AppError(`Unknown perspective "${perspective}". Use one of: ${PERSPECTIVES.join(', ')}.`, 400, 'UNSUPPORTED_PERSPECTIVE');
  }
}

const languageNames = (sourceLanguage, targetLanguage) => ({
  sourceLanguageName: LANGUAGE_NAMES[sourceLanguage] ?? sourceLanguage,
  targetLanguageName: LANGUAGE_NAMES[targetLanguage] ?? targetLanguage,
});

export const sarvamLLMService = {
  /**
   * Explain a translation: literal / natural / conversational meaning, tone,
   * idioms, cultural context and four alternative phrasings. One API call.
   */
  async explainContext({ sourceText, translatedText, sourceLanguage, targetLanguage }) {
    const { parsed, model, requestId, usage } = await completeJson({
      ...buildExplainPrompt(),
      user: {
        sourceText, translatedText, sourceLanguage, targetLanguage,
        ...languageNames(sourceLanguage, targetLanguage),
      },
    });

    const result = explanationSchema.safeParse(parsed);
    if (!result.success) throw badSarvamResponse('The language model answer did not match the expected shape.');

    return { ...result.data, model, requestId, usage };
  },

  /** Rewrite the translation in one perspective (normal, casual, formal, friendly, professional, respectful, emotional). */
  async rephrase({ sourceText, translatedText, sourceLanguage, targetLanguage, perspective = 'normal' }) {
    assertPerspective(perspective);

    const { parsed, model, requestId, usage } = await completeJson({
      ...buildRephrasePrompt(perspective),
      maxTokens: 600,
      user: {
        sourceText, translatedText, sourceLanguage, targetLanguage, perspective,
        ...languageNames(sourceLanguage, targetLanguage),
      },
    });

    const result = rephraseSchema.safeParse(parsed);
    if (!result.success) throw badSarvamResponse('The language model answer did not match the expected shape.');

    return { perspective, ...result.data, model, requestId, usage };
  },

  /**
   * Side-by-side comparison: original, primary translation (echoed from the
   * caller - never rewritten), an alternative, the explanation and a tone
   * comparison. One API call.
   */
  async compare({ sourceText, translatedText, sourceLanguage, targetLanguage, perspective = 'normal', primaryModel }) {
    assertPerspective(perspective);

    const { parsed, model, requestId, usage } = await completeJson({
      ...buildComparePrompt(perspective),
      user: {
        sourceText, translatedText, sourceLanguage, targetLanguage, perspective,
        ...languageNames(sourceLanguage, targetLanguage),
      },
    });

    const result = compareSchema.safeParse(parsed);
    if (!result.success) throw badSarvamResponse('The language model answer did not match the expected shape.');

    return {
      original: { text: sourceText, language: sourceLanguage },
      primaryTranslation: { text: translatedText, language: targetLanguage, model: primaryModel ?? null },
      alternative: { text: result.data.alternative, perspective },
      explanation: result.data.explanation,
      toneComparison: result.data.toneComparison,
      model,
      requestId,
      usage,
    };
  },
};
