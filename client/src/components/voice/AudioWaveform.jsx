/**
 * A simple live waveform: the last N input levels (0..1) drawn as bars.
 * Purely visual, so it is hidden from screen readers.
 */
export default function AudioWaveform({ levels = [], bars = 40, active = false }) {
  const visible = Array.from({ length: bars }, (_, i) => levels[levels.length - bars + i] ?? 0);

  return (
    <div className="flex h-12 items-end gap-[3px]" aria-hidden="true">
      {visible.map((level, index) => (
        <span
          key={index}
          className={`flex-1 rounded-sm ${active ? 'bg-brand-500' : 'bg-slate-300'}`}
          style={{ height: `${Math.max(8, Math.round(level * 100))}%` }}
        />
      ))}
    </div>
  );
}
