import { Search, X } from 'lucide-react';
import { LANGUAGES } from '../../config/languages.js';

export const EMPTY_FILTERS = { q: '', sourceLanguage: '', targetLanguage: '', inputType: '', sort: 'newest' };

/** Search + language + type + sort controls for the history list. */
export default function HistoryFilters({ value, onChange, onReset, disabled = false }) {
  const update = (field) => (event) => onChange({ ...value, [field]: event.target.value });
  const active = value.q !== '' || value.sourceLanguage !== '' || value.targetLanguage !== ''
    || value.inputType !== '' || value.sort !== 'newest';

  return (
    <form role="search" onSubmit={(event) => event.preventDefault()} className="card space-y-3" aria-label="Filter translations">
      <div className="relative">
        <label htmlFor="history-search" className="sr-only">Search translations</label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          id="history-search"
          type="search"
          value={value.q}
          onChange={update('q')}
          disabled={disabled}
          placeholder="Search the original or translated text…"
          className="input pl-9"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="filter-source" className="label">Source language</label>
          <select id="filter-source" value={value.sourceLanguage} onChange={update('sourceLanguage')} disabled={disabled} className="input mt-1">
            <option value="">Any</option>
            {LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-target" className="label">Target language</label>
          <select id="filter-target" value={value.targetLanguage} onChange={update('targetLanguage')} disabled={disabled} className="input mt-1">
            <option value="">Any</option>
            {LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-type" className="label">Type</label>
          <select id="filter-type" value={value.inputType} onChange={update('inputType')} disabled={disabled} className="input mt-1">
            <option value="">All types</option>
            <option value="text">Text</option>
            <option value="voice">Voice</option>
            <option value="voice_to_voice">Voice to voice</option>
          </select>
        </div>

        <div>
          <label htmlFor="filter-sort" className="label">Sort by date</label>
          <select id="filter-sort" value={value.sort} onChange={update('sort')} disabled={disabled} className="input mt-1">
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </div>
      </div>

      {active && (
        <button type="button" onClick={onReset} disabled={disabled} className="btn-ghost text-xs">
          <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
        </button>
      )}
    </form>
  );
}
