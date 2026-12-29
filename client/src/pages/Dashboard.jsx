import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Languages, Mic, Sparkles, History, Bookmark, Settings,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';
import { historyService } from '../services/historyService.js';
import { phrasesService } from '../services/phrasesService.js';
import { preferencesService } from '../services/preferencesService.js';
import { getApiError } from '../lib/api.js';
import { formatDateTime } from '../lib/format.js';
import { LANGUAGES, getLanguageName } from '../config/languages.js';

/** The signed-in home: quick translate, shortcuts, recent work and preferences. */
export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [quickText, setQuickText] = useState('');
  const [quickTarget, setQuickTarget] = useState('hi-IN');
  const [recent, setRecent] = useState([]);
  const [phrases, setPhrases] = useState([]);
  const [preferences, setPreferences] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const [history, saved, prefs] = await Promise.all([
          historyService.list({ limit: 5 }),
          phrasesService.list({ limit: 5 }),
          preferencesService.get(),
        ]);
        if (!alive) return;
        setRecent(history.items ?? []);
        setPhrases(saved.items ?? []);
        setPreferences(prefs);
        if (prefs?.defaultTargetLanguage) setQuickTarget(prefs.defaultTargetLanguage);
      } catch (err) {
        if (alive) setError(getApiError(err).message);
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, []);

  const onQuickTranslate = (event) => {
    event.preventDefault();
    if (!quickText.trim()) return;
    navigate('/app/translate', { state: { text: quickText, targetLanguage: quickTarget } });
  };

  const firstName = (user?.fullName || user?.email || '').split(' ')[0] || 'there';

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Welcome back, {firstName}</h1>
        <p className="mt-1 text-sm text-slate-600">What would you like to translate today?</p>
      </header>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <section className="card lg:col-span-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
            <Languages className="h-4 w-4 text-brand-600" aria-hidden="true" /> Quick translation
          </h2>
          <form onSubmit={onQuickTranslate} className="mt-4 space-y-3">
            <label htmlFor="quick-text" className="label">Text to translate</label>
            <textarea
              id="quick-text"
              rows={3}
              value={quickText}
              onChange={(event) => setQuickText(event.target.value)}
              placeholder="Type a sentence…"
              className="input"
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label htmlFor="quick-target" className="label">Translate into</label>
                <select
                  id="quick-target"
                  value={quickTarget}
                  onChange={(event) => setQuickTarget(event.target.value)}
                  className="input mt-1"
                >
                  {LANGUAGES.map((language) => (
                    <option key={language.code} value={language.code}>
                      {language.nativeName} — {language.name}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" disabled={!quickText.trim()} className="btn-primary">
                Translate <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>

        <div className="grid gap-4">
          <Link to="/app/voice" className="card flex items-center gap-4 hover:border-brand-300">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-800">Voice translation</span>
              <span className="block text-xs text-slate-500">Speak and hear the translation</span>
            </span>
          </Link>

          <Link to="/app/assistant" className="card flex items-center gap-4 hover:border-brand-300">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold text-slate-800">AI assistant</span>
              <span className="block text-xs text-slate-500">Meaning, tone and alternatives</span>
            </span>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <History className="h-4 w-4 text-brand-600" aria-hidden="true" /> Recent translations
            </h2>
            <Link to="/app/history" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>
          </div>

          {loading ? (
            <p className="mt-4 text-sm text-slate-500">Loading…</p>
          ) : recent.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">No translations yet — your first one will appear here.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {recent.map((item) => (
                <li key={item.id} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs text-slate-500">
                    {getLanguageName(item.sourceLanguage)} → {getLanguageName(item.targetLanguage)} · {formatDateTime(item.createdAt)}
                  </p>
                  <p className="mt-1 truncate text-sm text-slate-700">{item.originalText}</p>
                  <p className="truncate text-sm font-medium text-slate-900">{item.translatedText}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="space-y-4">
          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Bookmark className="h-4 w-4 text-brand-600" aria-hidden="true" /> Saved phrases
              </h2>
              <Link to="/app/phrases" className="text-xs font-medium text-brand-600 hover:underline">View all</Link>
            </div>

            {loading ? (
              <p className="mt-4 text-sm text-slate-500">Loading…</p>
            ) : phrases.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Save a translation and it will show up here.</p>
            ) : (
              <ul className="mt-4 space-y-2">
                {phrases.map((phrase) => (
                  <li key={phrase.id} className="rounded-lg border border-slate-200 p-3">
                    <p className="truncate text-sm text-slate-700">{phrase.translation?.originalText}</p>
                    <p className="truncate text-sm font-medium text-slate-900">{phrase.translation?.translatedText}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <Settings className="h-4 w-4 text-brand-600" aria-hidden="true" /> Preferred languages
              </h2>
              <Link to="/app/settings" className="text-xs font-medium text-brand-600 hover:underline">Change</Link>
            </div>

            {loading || !preferences ? (
              <p className="mt-4 text-sm text-slate-500">Loading…</p>
            ) : (
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">You speak</dt>
                  <dd className="font-medium text-slate-800">{getLanguageName(preferences.preferredLanguage)}</dd>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Translate into</dt>
                  <dd className="font-medium text-slate-800">{getLanguageName(preferences.defaultTargetLanguage)}</dd>
                </div>
              </dl>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
