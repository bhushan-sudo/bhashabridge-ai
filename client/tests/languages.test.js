import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LANGUAGES, TRANSLATION_MODES, MAX_TRANSLATION_CHARS,
  getLanguage, getLanguageName, supportsMode, modesForLanguage, isTranslationPairSupported,
} from '../src/config/languages.js';

test('the catalog holds 23 languages and marks per-model capability', () => {
  assert.equal(LANGUAGES.length, 23);
  const tamil = getLanguage('ta-IN');
  assert.equal(tamil.supports.mayura, true);
  assert.equal(tamil.supports.bulbul, true);

  const assamese = getLanguage('as-IN');
  assert.equal(assamese.supports.mayura, false);
  assert.equal(assamese.supports.sarvamTranslate, true);
  assert.equal(assamese.supports.bulbul, false);
});

test('colloquial modes are only available for the 11 Mayura languages', () => {
  assert.equal(supportsMode('ta-IN', 'modern-colloquial'), true);
  assert.equal(supportsMode('as-IN', 'modern-colloquial'), false);
  assert.equal(supportsMode('as-IN', 'formal'), true);
  assert.equal(modesForLanguage('as-IN').length, 1);
  assert.equal(modesForLanguage('hi-IN').length, TRANSLATION_MODES.length);
});

test('a translation pair needs two different supported languages', () => {
  assert.equal(isTranslationPairSupported('mr-IN', 'hi-IN'), true);
  assert.equal(isTranslationPairSupported('auto', 'ta-IN'), true);
  assert.equal(isTranslationPairSupported('hi-IN', 'hi-IN'), false);
  assert.equal(isTranslationPairSupported('hi-IN', 'xx-XX'), false);
});

test('language names resolve, including auto', () => {
  assert.equal(getLanguageName('mr-IN'), 'Marathi');
  assert.equal(getLanguageName('auto'), 'Auto-detected');
  assert.equal(getLanguageName('unknown-code'), 'unknown-code');
});

test('the character cap is the larger Sarvam limit (2,000)', () => {
  assert.equal(MAX_TRANSLATION_CHARS, 2000);
});
