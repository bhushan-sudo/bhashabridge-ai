import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import ExplanationPanel from '../components/translator/ExplanationPanel.jsx';
import { LANGUAGES, getLanguageName } from '../config/languages.js';

/**
 * AI contextual assistant: describe a sentence pair (original + its
 * translation) and get meaning, tone, culture, idioms, alternatives and a
 * comparison from Sarvam 105B. The translation itself is never rewritten in
 * place — alternatives are always shown as alternatives.
 */
export default function Assistant() {
  const [form, setForm] = useState({
    sourceText: '', translatedText: '', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN',
  });
  const [pair, setPair] = useState(null);

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  const onSubmit = (event) => {
    event.preventDefault();
    if (!form.sourceText.trim() || !form.translatedText.trim()) return;
    setPair({
      originalText: form.sourceText.trim(),
      translatedText: form.translatedText.trim(),
      sourceLanguage: form.sourceLanguage,
      targetLanguage: form.targetLanguage,
      modelUsed: 'mayura:v1',
    });
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Sparkles className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">AI assistant</h1>
          <p className="text-sm text-slate-600">Understand the meaning, tone and culture behind a translation.</p>
        </div>
      </header>

      <form onSubmit={onSubmit} className="card space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="assistant-source" className="label">Source language</label>
            <select id="assistant-source" value={form.sourceLanguage} onChange={update('sourceLanguage')} className="input mt-1">
              {LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="assistant-target" className="label">Target language</label>
            <select id="assistant-target" value={form.targetLanguage} onChange={update('targetLanguage')} className="input mt-1">
              {LANGUAGES.map((language) => (
                <option key={language.code} value={language.code}>{language.nativeName} — {language.name}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="assistant-source-text" className="label">Original sentence ({getLanguageName(form.sourceLanguage)})</label>
          <textarea id="assistant-source-text" rows={2} value={form.sourceText} onChange={update('sourceText')} className="input mt-1" placeholder="तुम्ही कसे आहात?" />
        </div>

        <div>
          <label htmlFor="assistant-translated-text" className="label">Its translation ({getLanguageName(form.targetLanguage)})</label>
          <textarea id="assistant-translated-text" rows={2} value={form.translatedText} onChange={update('translatedText')} className="input mt-1" placeholder="आप कैसे हैं?" />
        </div>

        <button type="submit" disabled={!form.sourceText.trim() || !form.translatedText.trim()} className="btn-primary">
          Explain this translation
        </button>
      </form>

      {pair && (
        <ExplanationPanel
          key={`${pair.sourceText}-${pair.translatedText}`}
          result={pair}
        />
      )}
    </div>
  );
}
