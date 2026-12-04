# js-shift-jis-decoder

Converts Shift-JIS byte sequences into Unicode text, and back again, using built-in character mappings with no third-party dependencies.

```js
import { decodeShiftJIS, encodeShiftJIS } from './src/index.js';

const bytes = Uint8Array.from([0x83, 0x40, 0xB1]);
console.log(decodeShiftJIS(bytes)); // "\u30A2\uFF71"
console.log(encodeShiftJIS('\u30A2\uFF71')); // Uint8Array [0x83, 0x40, 0xB1]
```

## Why this exists

Shift-JIS is still common in Japanese CSV exports, legacy web forms, and embedded device logs. Most JavaScript runtimes ship an `TextDecoder('shift_jis')`, but it is not available in every environment and it silently substitutes U+FFFD for bytes it cannot map. This library makes the mapping explicit: it covers ASCII, half-width katakana, JIS X 0208 row 1 (punctuation and symbols), and JIS X 0208 row 5 (katakana), and it throws a `RangeError` for anything else instead of guessing.

The trade-off is deliberate: the table is small and readable rather than complete. Kanji rows are not included. If you need full JIS X 0208 coverage, use the platform `TextDecoder`; if you need to know exactly which bytes were understood, use this library.

## The awkward edge

A truncated double-byte sequence (a lead byte with no trail byte) throws `RangeError`. So does an unmapped pair such as `0x88 0x9F`, and so does a lone `0x80` or `0xA0`. Encoding a character with no mapping throws `RangeError` too. Callers who want lenient behaviour should catch and decide, rather than receive a silent replacement character.

## API

### `decodeShiftJIS(bytes)`

Accepts a `Uint8Array` or `number[]` and returns a `string`. Throws `TypeError` for other input types and `RangeError` for malformed or unmapped byte sequences.

### `encodeShiftJIS(text)`

Accepts a `string` and returns a `Uint8Array`. Throws `TypeError` for non-strings and `RangeError` for characters outside the supported mapping.
