import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { History as HistoryIcon, X } from 'lucide-react';
import HistoryFilters, { EMPTY_FILTERS } from '../components/history/HistoryFilters.jsx';
import TranslationHistoryCard from '../components/history/TranslationHistoryCard.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { historyService } from '../services/historyService.js';
import { getApiError } from '../lib/api.js';
import { formatDateTime } from '../lib/format.js';
import { getLanguageName } from '../config/languages.js';

const PAGE_SIZE = 20;

/** Translation history: search, filters, sort, details, delete, reuse, pagination. */
export default function HistoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [debouncedQ, setDebouncedQ] = useState('');

  const [items, setItems] = useState([]);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [selected, setSelected] = useState(null);   // detail dialog
  const [toDelete, setToDelete] = useState(null);   // confirm dialog
  const [deleting, setDeleting] = useState(false);

  const requestId = useRef(0);

  // debounce the search box
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQ(filters.q.trim()), 350);
    return () => clearTimeout(timer);
  }, [filters.q]);

  const loadPage = useCallback(async ({ append = false, pageCursor = null } = {}) => {
    const id = ++requestId.current;
    if (append) setLoadingMore(true); else setLoading(true);
    setError('');

    try {
      const params = { limit: PAGE_SIZE, sort: filters.sort };
      if (debouncedQ) params.q = debouncedQ;
      if (filters.sourceLanguage) params.sourceLanguage = filters.sourceLanguage;
      if (filters.targetLanguage) params.targetLanguage = filters.targetLanguage;
      if (filters.inputType) params.inputType = filters.inputType;
      if (append && pageCursor) params.cursor = pageCursor;

      const data = await historyService.list(params);
      if (id !== requestId.current) return; // a newer request won

      setItems((current) => (append ? [...current, ...(data.items ?? [])] : (data.items ?? [])));
      setCursor(data.nextCursor ?? null);
    } catch (err) {
      if (id === requestId.current) setError(getApiError(err).message);
    } finally {
      if (id === requestId.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [debouncedQ, filters.sort, filters.sourceLanguage, filters.targetLanguage, filters.inputType]);

  useEffect(() => { loadPage({ append: false }); }, [loadPage]);

  // /app/history?translation=<id> — opened from a saved phrase
  useEffect(() => {
    const translationId = searchParams.get('translation');
    if (!translationId) return;

    let alive = true;
    (async () => {
      try {
        const item = await historyService.get(translationId);
        if (alive) setSelected(item);
      } catch (err) {
        if (alive) setError(getApiError(err).message);
      } finally {
        if (alive) setSearchParams({}, { replace: true });
      }
    })();

    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const confirmDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    setError('');
    try {
      await historyService.remove(toDelete.id);
      setItems((current) => current.filter((item) => item.id !== toDelete.id));
      if (selected?.id === toDelete.id) setSelected(null);
      setToDelete(null);
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setDeleting(false);
    }
  };

  const reuse = (item) => {
    navigate('/app/translate', {
      state: { text: item.originalText, sourceLanguage: item.sourceLanguage, targetLanguage: item.targetLanguage },
    });
  };

  const filtersActive = debouncedQ !== '' || filters.sourceLanguage !== '' || filters.targetLanguage !== ''
    || filters.inputType !== '' || filters.sort !== 'newest';

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <HistoryIcon className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Translation history</h1>
          <p className="text-sm text-slate-600">Everything you have translated, newest first.</p>
        </div>
      </header>

      <HistoryFilters value={filters} onChange={setFilters} onReset={() => setFilters(EMPTY_FILTERS)} disabled={loading} />

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading your history…</p>
      ) : items.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">
          {filtersActive ? (
            <>
              <p>No translations match your search or filters.</p>
              <button type="button" onClick={() => setFilters(EMPTY_FILTERS)} className="btn-secondary mt-3">
                Clear filters
              </button>
            </>
          ) : (
            <>
              <p>No translations yet.</p>
              <button type="button" onClick={() => navigate('/app/translate')} className="btn-primary mt-3">
                Translate your first sentence
              </button>
            </>
          )}
        </div>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <TranslationHistoryCard
              key={item.id}
              item={item}
              onDetails={setSelected}
              onReuse={reuse}
              onDelete={setToDelete}
            />
          ))}
        </ul>
      )}

      {cursor && !loading && (
        <button
          type="button"
          onClick={() => loadPage({ append: true, pageCursor: cursor })}
          disabled={loadingMore}
          className="btn-secondary"
        >
          {loadingMore ? 'Loading…' : 'Load more'}
        </button>
      )}

      {/* detail dialog */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="detail-title">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <h2 id="detail-title" className="text-base font-semibold text-slate-900">Translation details</h2>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close details" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Source</dt>
                <dd className="font-medium text-slate-800">{getLanguageName(selected.sourceLanguage)}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Target</dt>
                <dd className="font-medium text-slate-800">{getLanguageName(selected.targetLanguage)}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Mode</dt>
                <dd className="font-medium text-slate-800">{selected.mode}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Perspective</dt>
                <dd className="font-medium text-slate-800">{selected.perspective ?? 'neutral'}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Model</dt>
                <dd className="font-medium text-slate-800">{selected.modelUsed}</dd>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <dt className="text-slate-500">Date</dt>
                <dd className="font-medium text-slate-800">{formatDateTime(selected.createdAt)}</dd>
              </div>
            </dl>

            <div className="mt-4 space-y-2">
              <p className="label">Original</p>
              <p lang={selected.sourceLanguage} className="rounded-lg border border-slate-200 p-3 text-sm text-slate-700">{selected.originalText}</p>
              <p className="label">Translation</p>
              <p lang={selected.targetLanguage} className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-base text-slate-900">{selected.translatedText}</p>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => { reuse(selected); setSelected(null); }} className="btn-secondary">Use again</button>
              <button type="button" onClick={() => { setToDelete(selected); setSelected(null); }} className="btn-secondary text-red-600 hover:border-red-300">Delete</button>
              <button type="button" onClick={() => setSelected(null)} className="btn-primary">Close</button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this translation?"
        message="It will be removed from your history. This cannot be undone."
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </div>
  );
}
