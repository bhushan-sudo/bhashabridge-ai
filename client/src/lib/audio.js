/**
 * Browser-audio helpers for the voice translator.
 * Pure functions (no React) so they can be unit tested.
 */
export const MAX_RECORDING_SECONDS = 30;

/** Formats tried in order; the first one the browser can record wins. */
export const PREFERRED_RECORDING_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/ogg',
  'audio/mp4',
];

export function isRecordingSupported() {
  return typeof navigator !== 'undefined'
    && Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)
    && typeof window !== 'undefined'
    && typeof window.MediaRecorder !== 'undefined';
}

/** First MIME type the browser can record with MediaRecorder ('' = browser default). */
export function pickRecordingMimeType(isTypeSupported) {
  const supported = typeof isTypeSupported === 'function'
    ? isTypeSupported
    : (type) => window.MediaRecorder.isTypeSupported(type);

  for (const type of PREFERRED_RECORDING_MIME_TYPES) {
    try {
      if (supported(type)) return type;
    } catch {
      // ignore and try the next one
    }
  }
  return '';
}

export function formatTime(totalSeconds) {
  const seconds = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

/** A user-facing message for a getUserMedia / MediaRecorder failure. */
export function describeRecorderError(error) {
  const name = error?.name ?? '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Microphone permission was denied. Allow microphone access in your browser and try again.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No microphone was found. Connect one and try again.';
  }
  if (name === 'NotReadableError') {
    return 'The microphone is busy in another app. Close it and try again.';
  }
  return 'Could not start the microphone. Please try again.';
}

export function recordingFileName(mimeType = '') {
  if (mimeType.includes('webm')) return 'recording.webm';
  if (mimeType.includes('ogg')) return 'recording.ogg';
  if (mimeType.includes('mp4')) return 'recording.m4a';
  if (mimeType.includes('wav')) return 'recording.wav';
  return 'recording';
}
