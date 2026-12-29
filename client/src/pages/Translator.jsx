import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Mic, Languages } from 'lucide-react';
import LanguageSelector from '../components/translator/LanguageSelector.jsx';
import PerspectiveSelector from '../components/translator/PerspectiveSelector.jsx';
import TextInput from '../components/translator/TextInput.jsx';
import TranslationToolbar from '../components/translator/TranslationToolbar.jsx';
import TranslationLoader from '../components/translator/TranslationLoader.jsx';
import TranslationResult from '../components/translator/TranslationResult.jsx';
import ExplanationPanel from '../components/translator/ExplanationPanel.jsx';
import {
  LANGUAGES, MAX_TRANSLATION_CHARS, MAYURA_MAX_CHARS,
  isTranslationPairSupported, supportsMode,
} from '../config/languages.js';
import { translationService } from '../services/translationService.js';
import { ttsService } from '../services/ttsService.js';
import { getApiError } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.js';

/** Text-to-text translation screen — two panels: source on the left, translation on the right. */
export default function Translator() {
  const { user } = useAuth();
  const location = useLocation();

  const [sourceLanguage, setSourceLanguage] = useState('auto');
  const [targetLanguage, setTargetLanguage] = useState('hi-IN');
  const [mode, setMode] = useState('modern-colloquial');
  const [text, setText] = useState('');

  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [copyState, setCopyState] = useState('idle');

  const [listening, setListening] = useState(false);
  const [audio, setAudio] = useState(null);

  const inFlight = useRef(false);

  // prefill from the dashboard's quick translate
  useEffect(() => {
    const prefill = location.state;
    if (!prefill) return;
    if (prefill.text) setText(prefill.text);
    if (prefill.targetLanguage) setTargetLanguage(prefill.targetLanguage);
    if (prefill.sourceLanguage) setSourceLanguage(prefill.sourceLanguage);
  }, [location.state]);

  // A mode that the target language does not support falls back to formal.
  useEffect(() => {
    if (!supportsMode(targetLanguage, mode)) setMode('formal');
  }, [targetLanguage, mode]);

  const charCount = Array.from(text).length;
  const sameLanguage = sourceLanguage !== 'auto' && sourceLanguage === targetLanguage;
  const pairSupported = isTranslationPairSupported(sourceLanguage, targetLanguage);
  const canTranslate = !loading && text.trim().length > 0 && charCount <= MAX_TRANSLATION_CHARS && pairSupported;

  const resetFeedback = () => { setError(''); setSaveError(''); setSaved(false); setCopyState('idle'); setAudio(null); };

  const handleTranslate = async () => {
    if (!canTranslate || inFlight.current) return;

    inFlight.current = true;
    setLoading(true);
    resetFeedback();
    setResult(null);

    try {
      setResult(await translationService.translate({ text, sourceLanguage, targetLanguage, mode }));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
      inFlight.current = false;
    }
  };

  const handleSwap = () => {
    const nextTarget = sourceLanguage === 'auto' ? result?.sourceLanguage : sourceLanguage;
    if (!nextTarget) return;

    setSourceLanguage(targetLanguage);
    setTargetLanguage(nextTarget);
    if (result?.translatedText) setText(result.translatedText);
    setResult(null);
    resetFeedback();
  };

  const handleClear = () => {
    setText('');
    setResult(null);
    resetFeedback();
  };

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    try {
      await navigator.clipboard.writeText(result.translatedText);
      setCopyState('copied');
      setTimeout(() => setCopyState('idle'), 2000);
    } catch {
      setCopyState('failed');
    }
  };

  const handleListen = async () => {
    if (!result?.translatedText || listening) return;
    setListening(true);
    try {
      const speech = await ttsService.synthesize({
        text: result.translatedText,
        languageCode: result.targetLanguage,
      });
      setAudio(speech.dataUri);
    } catch (err) {
      setSaveError(getApiError(err).message);
    } finally {
      setListening(false);
    }
  };

  const handleSave = async () => {
    if (!result?.id) return;
    setSaving(true);
    setSaveError('');
    try {
      await translationService.save(result.id);
      setSaved(true);
    } catch (err) {
      const apiError = getApiError(err);
      if (apiError.status === 409) setSaved(true);
      else setSaveError(apiError.message);
    } finally {
      setSaving(false);
    }
  };

  const canSwap = sourceLanguage !== 'auto' || Boolean(result?.sourceLanguage);

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Languages className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Translate text</h1>
          <p className="text-sm text-slate-600">Type a sentence, pick the tone — the translation appears on the right.</p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* SOURCE PANEL */}
        <section className="card space-y-4" aria-label="Source">
          <LanguageSelector
            id="source-language"
            label="From"
            value={sourceLanguage}
            onChange={setSourceLanguage}
            languages={LANGUAGES}
            includeAuto
            disabled={loading}
          />

          <PerspectiveSelector value={mode} onChange={setMode} targetLanguage={targetLanguage} disabled={loading} />

          <TextInput
            value={text}
            onChange={setText}
            onClear={handleClear}
            maxLength={MAX_TRANSLATION_CHARS}
            disabled={loading}
          />

          {charCount > MAYURA_MAX_CHARS && (
            <p className="text-xs text-amber-700">
              Text longer than {MAYURA_MAX_CHARS.toLocaleString('en-IN')} characters is translated in formal mode.
            </p>
          )}

          {sameLanguage && (
            <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              Source and target languages are the same — pick a different target language.
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <TranslationToolbar
              onTranslate={handleTranslate}
              onSwap={handleSwap}
              onClear={handleClear}
              canTranslate={canTranslate}
              loading={loading}
              canSwap={canSwap}
              canClear={text.length > 0}
            />
            <Link to="/app/voice" className="btn-ghost" aria-label="Switch to voice translation">
              <Mic className="h-4 w-4" aria-hidden="true" /> Speak instead
            </Link>
          </div>

          {error && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
          )}
        </section>

        {/* TARGET PANEL */}
        <section className="card space-y-4" aria-label="Translation" aria-live="polite">
          <LanguageSelector
            id="target-language"
            label="To"
            value={targetLanguage}
            onChange={setTargetLanguage}
            languages={LANGUAGES}
            disabled={loading}
          />

          {loading && <TranslationLoader />}

          {!loading && !result && (
            <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
              Your translation will appear here.
            </p>
          )}

          {result && !loading && (
            <>
              <TranslationResult
                result={result}
                onCopy={handleCopy}
                onSave={handleSave}
                onListen={handleListen}
                listening={listening}
                audio={audio}
                saving={saving}
                saved={saved}
                copyState={copyState}
                saveError={saveError}
                canSave={Boolean(user) && Boolean(result.id)}
              />
            </>
          )}
        </section>
      </div>

      {result && !loading && (
        <ExplanationPanel key={result.id ?? result.translatedText} result={result} />
      )}
    </div>
  );
}
