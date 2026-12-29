import { useEffect, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import LanguageSelector from '../components/translator/LanguageSelector.jsx';
import TranslationLoader from '../components/translator/TranslationLoader.jsx';
import VoiceRecorder from '../components/voice/VoiceRecorder.jsx';
import AudioPlayer from '../components/voice/AudioPlayer.jsx';
import AudioWaveform from '../components/voice/AudioWaveform.jsx';
import TranscriptionResult from '../components/voice/TranscriptionResult.jsx';
import { LANGUAGES } from '../config/languages.js';
import { VOICE_OPTIONS } from '../config/voices.js';
import { recordingFileName } from '../lib/audio.js';
import { speechService } from '../services/speechService.js';
import { getApiError } from '../lib/api.js';

// Speech output (Bulbul) covers 11 languages - only those can be a target here.
const TARGET_LANGUAGES = LANGUAGES.filter((language) => language.supports.bulbul);

/** Voice translator: speak → transcript → translation → spoken translation. */
export default function VoiceTranslator() {
  const [spokenLanguage, setSpokenLanguage] = useState('auto');
  const [targetLanguage, setTargetLanguage] = useState('hi-IN');
  const [speaker, setSpeaker] = useState('');

  const [recording, setRecording] = useState(null); // { blob, url, durationMs, mimeType, levels }
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [translating, setTranslating] = useState(false);

  const urlRef = useRef(null);
  const inFlight = useRef(false);

  useEffect(() => () => { if (urlRef.current) URL.revokeObjectURL(urlRef.current); }, []);

  const handleRecorded = (clip) => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    const url = URL.createObjectURL(clip.blob);
    urlRef.current = url;
    setRecording({ ...clip, url });
    setResult(null);
    setError('');
  };

  const discardRecording = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setRecording(null);
    setError('');
  };

  const handleTranslate = async () => {
    if (!recording || translating || inFlight.current) return;

    inFlight.current = true;
    setTranslating(true);
    setError('');

    try {
      const form = new FormData();
      form.append('audio', recording.blob, recordingFileName(recording.mimeType));
      form.append('targetLanguage', targetLanguage);
      form.append('sourceLanguage', spokenLanguage);
      form.append('durationMs', String(recording.durationMs));
      if (speaker) form.append('speaker', speaker);

      setResult(await speechService.translate(form));
    } catch (err) {
      setError(getApiError(err).message);
    } finally {
      setTranslating(false);
      inFlight.current = false;
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex items-center gap-3">
        <Mic className="h-7 w-7 text-brand-600" aria-hidden="true" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Voice translator</h1>
          <p className="text-sm text-slate-600">
            Speak in any Indian language — get the transcript, the translation and the spoken translation.
          </p>
        </div>
      </header>

      <section className="card space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <LanguageSelector
            id="spoken-language"
            label="You speak"
            value={spokenLanguage}
            onChange={setSpokenLanguage}
            languages={LANGUAGES}
            includeAuto
            disabled={translating}
            hint="Auto-detect works for all 23 languages."
          />
          <LanguageSelector
            id="target-language"
            label="Translate into"
            value={targetLanguage}
            onChange={setTargetLanguage}
            languages={TARGET_LANGUAGES}
            disabled={translating}
            hint="Spoken output is available for these 11 languages."
          />
        </div>

        <div>
          <label htmlFor="voice" className="label">Voice</label>
          <select
            id="voice"
            value={speaker}
            onChange={(event) => setSpeaker(event.target.value)}
            disabled={translating}
            className="input mt-1"
          >
            {VOICE_OPTIONS.map((voice) => (
              <option key={voice.value || 'auto'} value={voice.value}>{voice.label}</option>
            ))}
          </select>
        </div>

        <VoiceRecorder
          onRecorded={handleRecorded}
          onError={(message) => setError(message)}
          disabled={translating}
        />

        {recording && !translating && (
          <div className="space-y-3">
            <AudioPlayer src={recording.url} label="Your recording" />
            <AudioWaveform levels={recording.levels} />

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleTranslate} disabled={translating} className="btn-primary">
                Translate voice
              </button>
              <button type="button" onClick={discardRecording} className="btn-secondary">
                Discard and record again
              </button>
            </div>
          </div>
        )}

        {translating && <TranslationLoader label="Transcribing, translating and generating speech…" />}

        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        {result && !translating && (
          <div className="space-y-4">
            <TranscriptionResult result={result} />
            <AudioPlayer
              src={result.audio.dataUri}
              label={`Translated speech · ${result.audio.speaker}`}
              downloadName="translation.wav"
              tone="brand"
            />
          </div>
        )}
      </section>
    </div>
  );
}
