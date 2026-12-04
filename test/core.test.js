import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeShiftJIS, encodeShiftJIS } from '../src/index.js';

test('decodes ASCII bytes', () => {
  const bytes = Uint8Array.from([0x48, 0x65, 0x6C, 0x6C, 0x6F]);
  assert.equal(decodeShiftJIS(bytes), 'Hello');
});

test('decodes half-width katakana', () => {
  // 0xB1 is half-width katakana 'ｱ' (U+FF71).
  const bytes = Uint8Array.from([0xB1]);
  assert.equal(decodeShiftJIS(bytes), '\uFF71');
});

test('decodes a double-byte punctuation character', () => {
  // 0x8140 is U+3000 IDEOGRAPHIC SPACE.
  const bytes = Uint8Array.from([0x81, 0x40]);
  assert.equal(decodeShiftJIS(bytes), '\u3000');
});

test('decodes a double-byte katakana character', () => {
  // 0x8340 is U+30A2 KATAKANA LETTER A.
  const bytes = Uint8Array.from([0x83, 0x40]);
  assert.equal(decodeShiftJIS(bytes), '\u30A2');
});

test('throws on truncated double-byte sequence', () => {
  const bytes = Uint8Array.from([0x81]);
  assert.throws(() => decodeShiftJIS(bytes), RangeError);
});

test('throws on unmapped double-byte sequence', () => {
  // 0x889F is a kanji lead/trail pair not present in our table.
  const bytes = Uint8Array.from([0x88, 0x9F]);
  assert.throws(() => decodeShiftJIS(bytes), RangeError);
});

test('throws on invalid lead byte', () => {
  const bytes = Uint8Array.from([0x80]);
  assert.throws(() => decodeShiftJIS(bytes), RangeError);
});

test('round-trips ASCII text', () => {
  const text = 'Hello';
  const bytes = encodeShiftJIS(text);
  assert.deepEqual(bytes, Uint8Array.from([0x48, 0x65, 0x6C, 0x6C, 0x6F]));
  assert.equal(decodeShiftJIS(bytes), text);
});

test('round-trips half-width katakana', () => {
  const text = '\uFF71';
  const bytes = encodeShiftJIS(text);
  assert.deepEqual(bytes, Uint8Array.from([0xB1]));
  assert.equal(decodeShiftJIS(bytes), text);
});

test('round-trips double-byte katakana', () => {
  const text = '\u30A2';
  const bytes = encodeShiftJIS(text);
  assert.deepEqual(bytes, Uint8Array.from([0x83, 0x40]));
  assert.equal(decodeShiftJIS(bytes), text);
});

test('throws when encoding an unmapped character', () => {
  assert.throws(() => encodeShiftJIS('\u4E00'), RangeError);
});

test('rejects non-string input to encodeShiftJIS', () => {
  assert.throws(() => encodeShiftJIS(123), TypeError);
});

test('rejects non-byte input to decodeShiftJIS', () => {
  assert.throws(() => decodeShiftJIS('abc'), TypeError);
});
