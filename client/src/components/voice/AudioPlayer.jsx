import { useEffect, useRef, useState } from 'react';
import { Download, Pause, Play, RotateCcw } from 'lucide-react';
import { formatTime } from '../../lib/audio.js';

/**
 * Audio player with Play / Pause / Replay and an optional Download link.
 * `src` is a Blob URL (the recording) or a data URI (the translated speech).
 */
export default function AudioPlayer({ src, label, downloadName, autoPlay = false, tone = 'slate' }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setEnded(false);
    setCurrent(0);
    setDuration(0);
  }, [src]);

  const toggle = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (ended) {
      audio.currentTime = 0;
      setEnded(false);
    }
    if (audio.paused) {
      try { await audio.play(); } catch { setPlaying(false); }
    } else {
      audio.pause();
    }
  };

  const replay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.currentTime = 0;
    setEnded(false);
    try { await audio.play(); } catch { setPlaying(false); }
  };

  const border = tone === 'brand' ? 'border-brand-200 bg-brand-50' : 'border-slate-200 bg-slate-50';

  return (
    <div className={`rounded-xl border p-4 ${border}`}>
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>

      <audio
        ref={audioRef}
        src={src}
        autoPlay={autoPlay}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setEnded(true); }}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0)}
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={toggle}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
          {playing ? 'Pause' : ended ? 'Play again' : 'Play'}
        </button>

        <button
          type="button"
          onClick={replay}
          className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Replay
        </button>

        {downloadName && (
          <a
            href={src}
            download={downloadName}
            className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download
          </a>
        )}

        <span className="ml-auto text-xs tabular-nums text-slate-500" aria-hidden="true">
          {formatTime(current)}{duration ? ` / ${formatTime(duration)}` : ''}
        </span>
      </div>
    </div>
  );
}
