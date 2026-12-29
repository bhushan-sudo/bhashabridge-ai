import { useEffect, useState } from 'react';
import { Loader2, Settings as SettingsIcon } from 'lucide-react';
import { preferencesService } from '../services/preferencesService.js';
import { getApiError } from '../lib/api.js';
import { LANGUAGES } from '../config/languages.js';
import { VOICE_CHOICES } from '../config/voices.js';

/** User settings: default source language, default target language, preferred voice. */
export default function Settings() {
  const [form, setForm] = useState({ preferredLanguage: 'hi-IN', defaultTargetLanguage: 'en-IN', preferredVoice: 'shubh' });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const prefs = await preferencesService.get();
        if (alive) {
          setForm({
            preferredLanguage: prefs.preferredLanguage ?? 'hi-IN',
            defaultTargetLanguage: prefs.defaultTargetLanguage ?? 'en-IN',
            preferredVoice: prefs.preferredVoice ?? 'shubh',
          });
        }
      } catch (err) {
        if (alive) setError(getApiError(err).message);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setMessage('');
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await preferencesService.update(form);
      setMessage('Settings saved.');
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <SettingsIcon className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-slate-600">Your default languages and voice.</p>
        </div>
      </header>

      <form onSubmit={onSubmit} className="card max-w-xl space-y-4">
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading your settings…
          </p>
        ) : (
          <>
            <div>
              <label htmlFor="preferred-language" className="label">I usually speak</label>
              <select id="preferred-language" value={form.preferredLanguage} onChange={update('preferredLanguage')} className="input mt-1">
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="default-target" className="label">I usually translate into</label>
              <select id="default-target" value={form.defaultTargetLanguage} onChange={update('defaultTargetLanguage')} className="input mt-1">
                {LANGUAGES.map((language) => (
                  <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="preferred-voice" className="label">Voice for spoken translations</label>
              <select id="preferred-voice" value={form.preferredVoice} onChange={update('preferredVoice')} className="input mt-1">
                {VOICE_CHOICES.map((voice) => (
                  <option key={voice.value} value={voice.value}>{voice.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">Any bulbul:v3 voice works for the 11 speech languages.</p>
            </div>

            {message && <p role="status" className="text-sm text-green-700">{message}</p>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

            <button type="submit" disabled={saving} className="btn-primary">
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {saving ? 'Saving…' : 'Save settings'}
            </button>
          </>
        )}
      </form>
    </div>
  );
}
