import { useCallback, useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Pause, Play, Square, X } from 'lucide-react';
import AudioWaveform from './AudioWaveform.jsx';
import {
  MAX_RECORDING_SECONDS, isRecordingSupported, pickRecordingMimeType,
  describeRecorderError, formatTime,
} from '../../lib/audio.js';

/**
 * Microphone recorder built on MediaRecorder.
 *   idle → requesting → recording ⇄ paused → (stop) → onRecorded
 * The clip never leaves the browser until the user presses Translate.
 */
export default function VoiceRecorder({
  onRecorded, onError, onCancel, disabled = false, maxSeconds = MAX_RECORDING_SECONDS,
}) {
  const [status, setStatus] = useState('idle'); // idle | requesting | recording | paused
  const [seconds, setSeconds] = useState(0);
  const [levels, setLevels] = useState([]);

  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const startedAtRef = useRef(0);
  const elapsedRef = useRef(0);
  const levelsRef = useRef([]);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const rafRef = useRef(null);
  const discardRef = useRef(false);
  const mountedRef = useRef(true);

  const teardown = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    recorderRef.current = null;
  }, []);

  useEffect(() => () => { mountedRef.current = false; teardown(); }, [teardown]);

  const startLevels = useCallback(() => {
    const analyser = analyserRef.current;
    if (!analyser) return;

    const data = new Uint8Array(analyser.fftSize);
    const loop = () => {
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) {
        const value = (data[i] - 128) / 128;
        sum += value * value;
      }
      const rms = Math.sqrt(sum / data.length);
      const next = [...levelsRef.current.slice(-39), Math.min(1, rms * 4)];
      levelsRef.current = next;
      setLevels(next);
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
  }, []);

  const stop = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder) return;
    if (recorder.state === 'recording') {
      elapsedRef.current += (Date.now() - startedAtRef.current) / 1000;
    }
    if (recorder.state !== 'inactive') recorder.stop();
  }, []);

  // ticking clock while recording; stops itself at the 30-second Sarvam limit
  useEffect(() => {
    if (status !== 'recording') return undefined;
    const timer = setInterval(() => {
      const total = elapsedRef.current + (Date.now() - startedAtRef.current) / 1000;
      setSeconds(Math.min(total, maxSeconds));
      if (total >= maxSeconds) stop();
    }, 200);
    return () => clearInterval(timer);
  }, [status, maxSeconds, stop]);

  const handleStop = useCallback(() => {
    const recorder = recorderRef.current;
    const mimeType = recorder?.mimeType || 'audio/webm';
    const durationMs = Math.round(elapsedRef.current * 1000);
    const blob = new Blob(chunksRef.current, { type: mimeType });

    teardown();
    setStatus('idle');
    setSeconds(0);

    if (discardRef.current) {
      discardRef.current = false;
      return;
    }
    if (blob.size === 0 || durationMs < 300) {
      onError('No audio was recorded. Please try again.');
      return;
    }
    onRecorded({ blob, durationMs, mimeType, levels: levelsRef.current });
  }, [teardown, onRecorded, onError]);

  const start = useCallback(async () => {
    if (disabled || status === 'requesting' || status === 'recording') return;

    if (!isRecordingSupported()) {
      onError('This browser cannot record audio. Please use a recent Chrome, Edge, Firefox or Safari over HTTPS.');
      return;
    }

    setStatus('requesting');
    setLevels([]);
    levelsRef.current = [];
    setSeconds(0);
    elapsedRef.current = 0;
    discardRef.current = false;
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mimeType = pickRecordingMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = handleStop;
      recorder.onerror = () => {
        teardown();
        setStatus('idle');
        onError('Recording failed. Please try again.');
      };

      // live waveform (optional: the recorder still works without Web Audio)
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;
      } catch {
        analyserRef.current = null;
      }

      recorder.start(250);
      startedAtRef.current = Date.now();
      setStatus('recording');
      startLevels();
    } catch (error) {
      teardown();
      setStatus('idle');
      onError(describeRecorderError(error));
    }
  }, [disabled, status, onError, handleStop, teardown, startLevels]);

  const pause = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'recording') return;
    recorder.pause();
    elapsedRef.current += (Date.now() - startedAtRef.current) / 1000;
    cancelAnimationFrame(rafRef.current);
    if (audioCtxRef.current?.state === 'running') audioCtxRef.current.suspend().catch(() => {});
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state !== 'paused') return;
    recorder.resume();
    startedAtRef.current = Date.now();
    if (audioCtxRef.current?.state === 'suspended') audioCtxRef.current.resume().catch(() => {});
    setStatus('recording');
    startLevels();
  }, [startLevels]);

  const cancel = useCallback(() => {
    discardRef.current = true;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      teardown();
      setStatus('idle');
    }
    setSeconds(0);
    onCancel?.();
  }, [teardown, onCancel]);

  const isBusy = status === 'requesting';
  const isActive = status === 'recording' || status === 'paused';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        {!isActive && (
          <button
            type="button"
            onClick={start}
            disabled={disabled || isBusy}
            className="flex items-center gap-2 rounded-lg bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isBusy
              ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              : <Mic className="h-4 w-4" aria-hidden="true" />}
            {isBusy ? 'Waiting for the microphone…' : 'Record'}
          </button>
        )}

        {isActive && (
          <>
            <button
              type="button"
              onClick={status === 'recording' ? pause : resume}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {status === 'recording'
                ? <Pause className="h-4 w-4" aria-hidden="true" />
                : <Play className="h-4 w-4" aria-hidden="true" />}
              {status === 'recording' ? 'Pause' : 'Resume'}
            </button>

            <button
              type="button"
              onClick={stop}
              className="flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop
            </button>

            <button
              type="button"
              onClick={cancel}
              className="flex items-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cancel
            </button>
          </>
        )}

        <span className="ml-auto text-sm tabular-nums text-slate-600" role="timer" aria-live="off">
          {formatTime(seconds)} / {formatTime(maxSeconds)}
        </span>
      </div>

      <div className="mt-3">
        <AudioWaveform levels={levels} active={status === 'recording'} />
      </div>

      <p className="mt-2 text-xs text-slate-500">
        {status === 'paused'
          ? 'Recording is paused. Resume or stop.'
          : 'Speak clearly — up to 30 seconds. The clip stays on this device until you press Translate.'}
      </p>
    </div>
  );
}
