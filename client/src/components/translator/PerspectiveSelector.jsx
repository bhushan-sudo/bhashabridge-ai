import { TRANSLATION_MODES, supportsMode } from '../../config/languages.js';

/**
 * Picks the translation register (perspective).
 * Modes that the target language does not support are shown but disabled, so
 * an unsupported combination can never be submitted.
 */
export default function PerspectiveSelector({ value, onChange, targetLanguage, disabled = false }) {
  return (
    <fieldset>
      <legend className="text-xs font-medium uppercase tracking-wide text-slate-500">Perspective</legend>
      <div role="radiogroup" aria-label="Translation perspective" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {TRANSLATION_MODES.map((mode) => {
          const available = supportsMode(targetLanguage, mode.value);
          const active = value === mode.value;
          return (
            <button
              key={mode.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={disabled || !available}
              onClick={() => onChange(mode.value)}
              title={available ? mode.description : 'Only available for the 11 Mayura languages'}
              className={`rounded-lg border px-3 py-2 text-left transition ${
                active ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              } disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <span className="block text-xs font-medium">{mode.label}</span>
              <span className="block text-[11px] text-slate-500">{mode.description}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Colloquial perspectives are available for 11 languages; the other 12 translate in formal mode.
      </p>
    </fieldset>
  );
}
