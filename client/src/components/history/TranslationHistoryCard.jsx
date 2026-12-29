import { Eye, RefreshCw, Trash2 } from 'lucide-react';
import { formatDateTime } from '../../lib/format.js';
import { getLanguageName } from '../../config/languages.js';

const TYPE_LABELS = { text: 'Text', voice: 'Voice', voice_to_voice: 'Voice to voice' };

/** One translation in the history list: text, languages, mode, perspective, model, date. */
export default function TranslationHistoryCard({ item, onDetails, onReuse, onDelete, busy = false }) {
  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {getLanguageName(item.sourceLanguage)} → {getLanguageName(item.targetLanguage)}
        </span>
        <time dateTime={item.createdAt}>{formatDateTime(item.createdAt)}</time>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-600">
        <span className="rounded-full bg-slate-100 px-2 py-0.5">{item.mode}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5">perspective: {item.perspective ?? 'neutral'}</span>
        <span className="rounded-full bg-slate-100 px-2 py-0.5">{item.modelUsed}</span>
        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-brand-700">{TYPE_LABELS[item.inputType] ?? item.inputType}</span>
      </div>

      <p lang={item.sourceLanguage} className="text-sm text-slate-600">{item.originalText}</p>
      <p lang={item.targetLanguage} className="text-base text-slate-900">{item.translatedText}</p>

      <div className="flex flex-wrap gap-2 pt-1">
        <button type="button" onClick={() => onDetails(item)} className="btn-secondary px-3 py-1.5 text-xs">
          <Eye className="h-3.5 w-3.5" aria-hidden="true" /> Details
        </button>
        <button type="button" onClick={() => onReuse(item)} className="btn-secondary px-3 py-1.5 text-xs">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Use again
        </button>
        <button
          type="button"
          onClick={() => onDelete(item)}
          disabled={busy}
          className="btn-secondary px-3 py-1.5 text-xs text-red-600 hover:border-red-300"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
        </button>
      </div>
    </li>
  );
}
