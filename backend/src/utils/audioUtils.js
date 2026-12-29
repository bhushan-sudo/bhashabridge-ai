import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Helpers for the uploaded audio clip.
 * The clip is written to a temporary folder for the duration of the request
 * and deleted as soon as the response is sent - nothing is kept afterwards.
 */
export const TEMP_AUDIO_DIR = path.join(os.tmpdir(), 'bhashabridge-audio');

export function ensureTempDir() {
  fs.mkdirSync(TEMP_AUDIO_DIR, { recursive: true });
  return TEMP_AUDIO_DIR;
}

/** Deletes a temp file; missing files are fine (it may already be gone). */
export function removeTempFile(filePath) {
  if (!filePath) return false;
  try {
    fs.unlinkSync(filePath);
    return true;
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('[audio] could not remove temp file', filePath, error.code);
    return false;
  }
}

const MIME_EXTENSIONS = {
  'audio/webm': '.webm', 'video/webm': '.webm', 'audio/ogg': '.ogg', 'audio/opus': '.opus',
  'audio/mpeg': '.mp3', 'audio/mp3': '.mp3', 'audio/wav': '.wav', 'audio/x-wav': '.wav',
  'audio/wave': '.wav', 'audio/mp4': '.m4a', 'audio/m4a': '.m4a', 'audio/x-m4a': '.m4a',
  'audio/flac': '.flac', 'audio/aac': '.aac', 'audio/aiff': '.aiff', 'audio/amr': '.amr',
  'audio/x-ms-wma': '.wma',
};

export function extensionForMime(mime) {
  return MIME_EXTENSIONS[mime] ?? '.bin';
}

/**
 * Duration of a RIFF/WAVE buffer in milliseconds, or null when the buffer is
 * not a WAV file (webm/opus from MediaRecorder is not parsed here - the
 * browser reports its duration with the upload).
 */
export function probeWavDurationMs(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 44) return null;
  if (buffer.toString('ascii', 0, 4) !== 'RIFF' || buffer.toString('ascii', 8, 12) !== 'WAVE') return null;

  let offset = 12;
  let byteRate = 0;
  let dataSize = 0;

  while (offset + 8 <= buffer.length) {
    const id = buffer.toString('ascii', offset, offset + 4);
    const size = buffer.readUInt32LE(offset + 4);

    if (id === 'fmt ') byteRate = buffer.readUInt32LE(offset + 16);
    if (id === 'data') {
      dataSize = Math.min(size, buffer.length - (offset + 8));
      break;
    }
    offset += 8 + size + (size % 2);
  }

  if (!byteRate || !dataSize) return null;
  return Math.round((dataSize / byteRate) * 1000);
}
