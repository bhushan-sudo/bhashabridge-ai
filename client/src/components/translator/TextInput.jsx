/**
 * The textarea with a live character counter and a Clear action.
 * The counter counts code points, so Devanagari and other Indic scripts count
 * as one character per letter.
 */
export default function TextInput({
  value, onChange, onClear, maxLength, disabled = false, placeholder = 'Type or paste text to translate…',
}) {
  const count = Array.from(value).length;
  const nearLimit = count > maxLength * 0.9;

  return (
    <div>
      <div className="flex items-center justify-between">
        <label htmlFor="source-text" className="text-xs font-medium uppercase tracking-wide text-slate-500">
          Text to translate
        </label>
        <button
          type="button"
          onClick={onClear}
          disabled={disabled || value.length === 0}
          className="text-xs font-medium text-slate-500 hover:text-slate-800 disabled:opacity-40"
        >
          Clear
        </button>
      </div>

      <textarea
        id="source-text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        rows={5}
        maxLength={maxLength}
        placeholder={placeholder}
        className="mt-1 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200 disabled:opacity-60"
      />

      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-500">Up to {maxLength.toLocaleString('en-IN')} characters</span>
        <span aria-live="polite" className={nearLimit ? 'font-medium text-amber-600' : 'text-slate-500'}>
          {count.toLocaleString('en-IN')} / {maxLength.toLocaleString('en-IN')}
        </span>
      </div>
    </div>
  );
}
