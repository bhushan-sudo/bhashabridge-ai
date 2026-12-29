import { useEffect, useState } from 'react';
import { Check, ExternalLink, Pencil, Trash2, X } from 'lucide-react';
import { formatDateTime } from '../../lib/format.js';
import { getLanguageName } from '../../config/languages.js';

/** One saved phrase: the translation, the personal note, and its actions. */
export default function SavedPhraseCard({
  phrase, onSaveNote, onDelete, onOpen, busy = false,
}) {
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(phrase.note ?? '');

  useEffect(() => { setNote(phrase.note ?? ''); }, [phrase.note]);

  const save = async () => {
    await onSaveNote(phrase.id, note.trim());
    setEditing(false);
  };

  const translation = phrase.translation ?? {};

  return (
    <li className="card space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>
          {getLanguageName(translation.sourceLanguage)} → {getLanguageName(translation.targetLanguage)}
        </span>
        <time dateTime={phrase.createdAt}>{formatDateTime(phrase.createdAt)}</time>
      </div>

      <p lang={translation.sourceLanguage ?? undefined} className="text-sm text-slate-600">{translation.originalText}</p>
      <p lang={translation.targetLanguage ?? undefined} className="text-base text-slate-900">{translation.translatedText}</p>

      {editing ? (
        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor={`note-${phrase.id}`} className="sr-only">Note</label>
          <input
            id={`note-${phrase.id}`}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={500}
            placeholder="Add a note…"
            className="input flex-1"
          />
          <button type="button" onClick={save} disabled={busy} className="btn-secondary px-3 py-1.5 text-xs">
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Save note
          </button>
          <button type="button" onClick={() => { setEditing(false); setNote(phrase.note ?? ''); }} className="btn-secondary px-3 py-1.5 text-xs">
            <X className="h-3.5 w-3.5" aria-hidden="true" /> Cancel
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {phrase.note && <p className="text-xs italic text-slate-500">“{phrase.note}”</p>}

          <button type="button" onClick={() => setEditing(true)} className="btn-secondary px-3 py-1.5 text-xs">
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> {phrase.note ? 'Edit note' : 'Add note'}
          </button>

          <button type="button" onClick={() => onOpen(phrase)} className="btn-secondary px-3 py-1.5 text-xs">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Open original translation
          </button>

          <button
            type="button"
            onClick={() => onDelete(phrase)}
            disabled={busy}
            className="btn-secondary px-3 py-1.5 text-xs text-red-600 hover:border-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Delete
          </button>
        </div>
      )}
    </li>
  );
}
