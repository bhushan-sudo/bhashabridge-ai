/**
 * A labelled language dropdown.
 * `includeAuto` adds "Auto-detect" (source language only).
 */
export default function LanguageSelector({
  id, label, value, onChange, languages, includeAuto = false, disabled = false, hint,
}) {
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="block text-xs font-medium uppercase tracking-wide text-slate-500">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-200 disabled:opacity-60"
      >
        {includeAuto && <option value="auto">Auto-detect</option>}
        {languages.map((language) => (
          <option key={language.code} value={language.code}>
            {language.nativeName} — {language.name}
          </option>
        ))}
      </select>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
