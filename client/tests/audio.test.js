import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PREFERRED_RECORDING_MIME_TYPES, pickRecordingMimeType, formatTime,
  describeRecorderError, recordingFileName, isRecordingSupported,
} from '../src/lib/audio.js';

test('pickRecordingMimeType returns the first supported format', () => {
  assert.equal(pickRecordingMimeType((t) => t === 'audio/webm'), 'audio/webm');
  assert.equal(pickRecordingMimeType(() => true), PREFERRED_RECORDING_MIME_TYPES[0]);
  assert.equal(pickRecordingMimeType(() => false), '');
});

test('pickRecordingMimeType survives a browser that throws on isTypeSupported', () => {
  assert.equal(pickRecordingMimeType(() => { throw new Error('nope'); }), '');
});

test('formatTime renders mm:ss', () => {
  assert.equal(formatTime(0), '00:00');
  assert.equal(formatTime(7), '00:07');
  assert.equal(formatTime(30), '00:30');
  assert.equal(formatTime(65), '01:05');
  assert.equal(formatTime(-3), '00:00');
});

test('describeRecorderError explains permission and hardware problems', () => {
  assert.match(describeRecorderError({ name: 'NotAllowedError' }), /permission/i);
  assert.match(describeRecorderError({ name: 'NotFoundError' }), /No microphone/i);
  assert.match(describeRecorderError({ name: 'NotReadableError' }), /busy/i);
  assert.match(describeRecorderError({}), /Could not start/i);
});

test('recordingFileName follows the MIME type', () => {
  assert.equal(recordingFileName('audio/webm;codecs=opus'), 'recording.webm');
  assert.equal(recordingFileName('audio/ogg'), 'recording.ogg');
  assert.equal(recordingFileName('audio/mp4'), 'recording.m4a');
  assert.equal(recordingFileName(''), 'recording');
});

test('isRecordingSupported is false outside a browser', () => {
  assert.equal(isRecordingSupported(), false);
});
