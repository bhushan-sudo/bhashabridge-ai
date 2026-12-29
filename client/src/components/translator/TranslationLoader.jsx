import { Loader2 } from 'lucide-react';

/** Shown while the translation request is in flight. */
export default function TranslationLoader({ label = 'Translating your text…' }) {
  return (
    <div role="status" aria-live="polite" className="rounded-xl border border-slate-200 bg-slate-50 p-5">
      <div className="flex items-center gap-3 text-sm text-slate-600">
        <Loader2 className="h-5 w-5 animate-spin text-brand-600" aria-hidden="true" />
        <span>{label}</span>
      </div>
      <div className="mt-4 space-y-2" aria-hidden="true">
        <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200" />
      </div>
    </div>
  );
}
