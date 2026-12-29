import { getLanguageName } from '../../config/languages.js';

/** Original-language transcript and the translated text, side by side. */
export default function TranscriptionResult({ result }) {
  return (
    <section className="space-y-3" aria-live="polite">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
          Original transcript · {getLanguageName(result.sourceLanguage)}
        </p>
        <p lang={result.sourceLanguage ?? undefined} className="whitespace-pre-wrap break-words text-base text-slate-800">
          {result.transcript}
        </p>
      </div>

      <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-brand-700">
            Translation · {getLanguageName(result.translation?.targetLanguage)}
          </p>
          <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-600">
            {result.translation?.modelUsed}
          </span>
        </div>
        <p lang={result.translation?.targetLanguage} className="whitespace-pre-wrap break-words text-base text-slate-900">
          {result.translation?.translatedText}
        </p>
        {result.translation?.notice && (
          <p className="mt-2 text-xs text-amber-700">{result.translation.notice}</p>
        )}
      </div>
    </section>
  );
}
