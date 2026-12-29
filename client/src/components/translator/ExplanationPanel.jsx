import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lightbulb, Loader2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth.js';
import { aiService } from '../../services/aiService.js';
import { getApiError } from '../../lib/api.js';
import { PERSPECTIVES, PERSPECTIVE_LABELS, ALTERNATIVE_KINDS } from '../../config/perspectives.js';

function Meaning({ label, text }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
      <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-sm text-slate-800">{text}</dd>
    </div>
  );
}

function CompareRow({ label, text, tone, lang }) {
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p lang={lang} className="mt-1 text-sm text-slate-800">{text}</p>
      <p className="mt-1 text-xs text-slate-500">Tone: {tone}</p>
    </div>
  );
}

/**
 * Contextual explanation of a finished translation.
 * The primary translation (Mayura) is never replaced — the panel only adds
 * meaning, tone, culture, idioms, alternatives and a comparison.
 */
export default function ExplanationPanel({ result }) {
  const { user } = useAuth();

  const [explanation, setExplanation] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [perspective, setPerspective] = useState('normal');
  const [alternative, setAlternative] = useState(null);
  const [rephrasing, setRephrasing] = useState(false);
  const [rephraseError, setRephraseError] = useState('');

  const [comparison, setComparison] = useState(null);
  const [comparing, setComparing] = useState(false);
  const [compareError, setCompareError] = useState('');

  const payload = {
    sourceText: result.originalText,
    translatedText: result.translatedText,
    sourceLanguage: result.sourceLanguage,
    targetLanguage: result.targetLanguage,
  };

  const explain = async () => {
    setLoading(true);
    setError('');
    try {
      setExplanation(await aiService.explain(payload));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  };

  const rephrase = async () => {
    setRephrasing(true);
    setRephraseError('');
    try {
      setAlternative(await aiService.rephrase({ ...payload, perspective }));
    } catch (err) {
      setRephraseError(getApiError(err).message);
    } finally {
      setRephrasing(false);
    }
  };

  const compare = async () => {
    setComparing(true);
    setCompareError('');
    try {
      setComparison(await aiService.compare({ ...payload, perspective, primaryModel: result.modelUsed }));
    } catch (err) {
      setCompareError(getApiError(err).message);
    } finally {
      setComparing(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-brand-600" aria-hidden="true" />
          <div>
            <h2 className="text-sm font-semibold text-slate-800">Contextual explanation</h2>
            <p className="text-xs text-slate-500">Sarvam 105B explains the Mayura translation — it never replaces it.</p>
          </div>
        </div>

        {user && (
          <button
            type="button"
            onClick={explain}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg border border-brand-300 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {loading ? 'Reading the context…' : explanation ? 'Explain again' : 'Explain meaning'}
          </button>
        )}
      </header>

      {!user && (
        <p className="mt-3 text-sm text-slate-600">
          <Link to="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>{' '}
          to see the meaning, tone, cultural context, alternatives and a side-by-side comparison.
        </p>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {explanation && (
        <div className="mt-4 space-y-5">
          <dl className="grid gap-3 sm:grid-cols-3">
            <Meaning label="Literal meaning" text={explanation.literalMeaning} />
            <Meaning label="Natural meaning" text={explanation.naturalMeaning} />
            <Meaning label="Conversational meaning" text={explanation.conversationalMeaning} />
          </dl>

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Tone</p>
            <p className="mt-1 text-sm font-medium text-slate-800">
              {explanation.tone.label} · {explanation.tone.formality}
            </p>
            <p className="text-sm text-slate-600">{explanation.tone.description}</p>
            <p className="mt-2 text-xs text-slate-500">Confidence: {explanation.confidence}</p>
            {explanation.ambiguity && (
              <p className="mt-1 text-xs text-amber-700">Could also mean: {explanation.ambiguity}</p>
            )}
          </div>

          <div>
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">Cultural context</h3>
            {explanation.culturalContext.relevant && explanation.culturalContext.notes.length > 0 ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                {explanation.culturalContext.notes.map((note) => <li key={note}>{note}</li>)}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-600">No specific cultural context applies to this sentence.</p>
            )}
            {explanation.culturalContext.caveat && (
              <p className="mt-1 text-xs text-slate-500">{explanation.culturalContext.caveat}</p>
            )}
          </div>

          <div>
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">Idioms and expressions</h3>
            {explanation.idioms.length === 0 ? (
              <p className="mt-2 text-sm text-slate-600">No idioms, slang or figurative speech found.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {explanation.idioms.map((idiom) => (
                  <li key={idiom.phrase} className="rounded-lg border border-slate-200 p-3">
                    <p className="text-sm font-medium text-slate-800">
                      {idiom.phrase}{' '}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-normal text-slate-600">
                        {idiom.kind}
                      </span>
                    </p>
                    <p className="mt-1 text-sm text-slate-700">{idiom.meaning}</p>
                    <p className="text-xs text-slate-500">{idiom.explanation}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">Alternative translations</h3>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {ALTERNATIVE_KINDS.map(({ key, label }) => (
                <div key={key} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</p>
                  <p lang={result.targetLanguage} className="mt-1 text-sm text-slate-800">
                    {explanation.alternatives[key]}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 p-3">
            <h3 className="text-xs font-medium uppercase tracking-wide text-slate-500">Ask for another phrasing</h3>

            <div role="radiogroup" aria-label="Perspective" className="mt-2 flex flex-wrap gap-2">
              {PERSPECTIVES.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={perspective === option.value}
                  onClick={() => setPerspective(option.value)}
                  title={option.description}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium ${
                    perspective === option.value
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={rephrase}
              disabled={rephrasing}
              className="mt-3 flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {rephrasing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {rephrasing ? 'Rewriting…' : `Rewrite as ${PERSPECTIVE_LABELS[perspective]}`}
            </button>

            {rephraseError && (
              <p role="alert" className="mt-2 text-sm text-red-700">{rephraseError}</p>
            )}

            {alternative && (
              <div className="mt-3 rounded-xl border border-brand-200 bg-brand-50 p-3">
                <p className="text-xs font-medium uppercase tracking-wide text-brand-700">
                  Alternative · {PERSPECTIVE_LABELS[alternative.perspective] ?? alternative.perspective}
                </p>
                <p lang={result.targetLanguage} className="mt-1 text-base text-slate-900">{alternative.alternative}</p>
                <p className="mt-1 text-xs text-slate-600">{alternative.note}</p>
                <p className="mt-1 text-xs text-slate-500">Tone: {alternative.tone.label} — {alternative.tone.description}</p>
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              onClick={compare}
              disabled={comparing}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {comparing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {comparing ? 'Comparing…' : 'Compare original, primary and alternative'}
            </button>

            {compareError && <p role="alert" className="mt-2 text-sm text-red-700">{compareError}</p>}

            {comparison && (
              <div className="mt-3 space-y-2">
                <CompareRow
                  label="Original sentence"
                  text={comparison.original.text}
                  tone={comparison.toneComparison.original}
                  lang={comparison.original.language}
                />
                <CompareRow
                  label={`Primary translation${comparison.primaryTranslation.model ? ` · ${comparison.primaryTranslation.model}` : ''}`}
                  text={comparison.primaryTranslation.text}
                  tone={comparison.toneComparison.primary}
                  lang={comparison.primaryTranslation.language}
                />
                <CompareRow
                  label={`Alternative · ${PERSPECTIVE_LABELS[comparison.alternative.perspective] ?? comparison.alternative.perspective}`}
                  text={comparison.alternative.text}
                  tone={comparison.toneComparison.alternative}
                  lang={result.targetLanguage}
                />
                <p className="text-xs text-slate-600">{comparison.toneComparison.summary}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
