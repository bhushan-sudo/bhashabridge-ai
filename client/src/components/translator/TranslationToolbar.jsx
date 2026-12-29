import { ArrowLeftRight, Loader2, Sparkles, Trash2 } from 'lucide-react';

/** The action row: Translate, swap languages, clear the input. */
export default function TranslationToolbar({
  onTranslate, onSwap, onClear, canTranslate, loading, canSwap, canClear,
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onTranslate}
        disabled={!canTranslate || loading}
        className="flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading
          ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          : <Sparkles className="h-4 w-4" aria-hidden="true" />}
        {loading ? 'Translating…' : 'Translate'}
      </button>

      <button
        type="button"
        onClick={onSwap}
        disabled={!canSwap || loading}
        className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
        Swap languages
      </button>

      <button
        type="button"
        onClick={onClear}
        disabled={!canClear || loading}
        className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
        Clear
      </button>
    </div>
  );
}
