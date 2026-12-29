import { Check, Copy, Loader2, Save, Volume2 } from 'lucide-react';
import { getLanguageName } from '../../config/languages.js';
import AudioPlayer from '../voice/AudioPlayer.jsx';

/**
 * Original text on top, the translation below it, with Copy and Save.
 * Nothing here is ever filled in locally - the text comes from the API.
 */
export default function TranslationResult({
  result, onCopy, onSave, onListen, listening = false, audio = null,
  saving, saved, copyState, saveError, canSave,
}) {
  return (
    <section aria-live="polite" className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
          Original · {getLanguageName(result.sourceLanguage)}
        </p>
        <p lang={result.sourceLanguage ?? undefined} className="whitespace-pre-wrap break-words text-base text-slate-800">
          {result.originalText}
        </p>
      </div>

      <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-700">
            Translation · {getLanguageName(result.targetLanguage)}
          </p>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-600">{result.modelUsed}</span>
        </div>

        <p lang={result.targetLanguage} className="whitespace-pre-wrap break-words text-base text-slate-900">
          {result.translatedText}
        </p>

        {result.notice && (
          <p className="mt-2 text-xs text-amber-700">{result.notice}</p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onCopy}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {copyState === 'copied'
              ? <Check className="h-4 w-4 text-green-600" aria-hidden="true" />
              : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copyState === 'copied' ? 'Copied' : 'Copy translation'}
          </button>

          {onListen && (
            <button
              type="button"
              onClick={onListen}
              disabled={listening}
              className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {listening ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
              {listening ? 'Generating audio…' : 'Listen'}
            </button>
          )}

          <button
            type="button"
            onClick={onSave}
            disabled={saving || saved || !canSave}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            {saved ? 'Saved' : saving ? 'Saving…' : 'Save translation'}
          </button>
        </div>

        {audio && (
          <div className="mt-3">
            <AudioPlayer src={audio} label="Spoken translation" tone="brand" />
          </div>
        )}

        {copyState === 'failed' && (
          <p role="alert" className="mt-2 text-xs text-red-600">Could not copy. Select the text and copy it manually.</p>
        )}
        {saveError && <p role="alert" className="mt-2 text-xs text-red-600">{saveError}</p>}
        {!canSave && (
          <p className="mt-2 text-xs text-slate-500">
            Sign in to save this translation to your history and phrase book.
          </p>
        )}
      </div>
    </section>
  );
}
