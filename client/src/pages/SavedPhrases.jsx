import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Search } from 'lucide-react';
import SavedPhraseCard from '../components/phrases/SavedPhraseCard.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { phrasesService } from '../services/phrasesService.js';
import { getApiError } from '../lib/api.js';

/** The phrase book: saved translations with search, notes, delete and a link to the original. */
export default function SavedPhrases() {
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [busyId, setBusyId] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await phrasesService.list(debouncedQ ? { limit: 50, q: debouncedQ } : { limit: 50 });
      setItems(data.items ?? []);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [debouncedQ]);

  useEffect(() => { load(); }, [load]);

  const onSaveNote = async (id, note) => {
    setBusyId(id);
    setError('');
    try {
      const updated = await phrasesService.updateNote(id, note);
      setItems((current) => current.map((item) => (item.id === id ? { ...item, note: updated.note } : item)));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setError('');
    try {
      await phrasesService.remove(toDelete.id);
      setItems((current) => current.filter((item) => item.id !== toDelete.id));
      setToDelete(null);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Bookmark className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Saved phrases</h1>
          <p className="text-sm text-slate-600">Translations you kept, with your own notes.</p>
        </div>
      </header>

      <div className="relative max-w-xl">
        <label htmlFor="phrase-search" className="sr-only">Search saved phrases</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id="phrase-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search the phrase, its translation or your note…"
          className="input pl-9"
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading your phrase book…</p>
      ) : items.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">
          {debouncedQ ? (
            <>
              <p>No saved phrases match “{debouncedQ}”.</p>
              <button type="button" onClick={() => setQuery('')} className="btn-secondary mt-3">Clear search</button>
            </>
          ) : (
            <>
              <p>Nothing saved yet.</p>
              <Link to="/app/translate" className="btn-primary mt-3">Translate something</Link>
            </>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((phrase) => (
            <SavedPhraseCard
              key={phrase.id}
              phrase={phrase}
              busy={busyId === phrase.id}
              onSaveNote={onSaveNote}
              onDelete={setToDelete}
              onOpen={() => navigate(`/app/history?translation=${phrase.translationId}`)}
            />
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this saved phrase?"
        message="The translation stays in your history — only this saved phrase is removed."
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
