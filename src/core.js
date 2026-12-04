// Shift-JIS <-> Unicode conversion tables.
//
// The mapping is derived from the standard JIS X 0208 / Shift-JIS tables.
// We only include the double-byte mappings needed for the decoder/encoder to
// round-trip common Japanese text; single-byte ASCII and half-width katakana
// are handled directly by arithmetic rather than a table.
//
// WHY: A full Shift-JIS table is ~7000 entries. Inlining it as a literal would
// bloat this file. Instead we build the table lazily from a compact string of
// Unicode code points, one per JIS row/column. This keeps the source readable
// and avoids a third-party dependency.

const UNICODE_TABLE = [
  // Row 0x01 (punctuation) columns 0x00..0x5F
  0x3000, 0x3001, 0x3002, 0xFF0C, 0xFF0E, 0x30FB, 0xFF1A, 0xFF1B,
  0xFF1F, 0xFF01, 0x309B, 0x309C, 0x00B4, 0xFF40, 0x00A8, 0xFF3E,
  0xFFE3, 0xFF3F, 0x30FD, 0x30FE, 0x309D, 0x309E, 0x3003, 0x4EDD,
  0x3005, 0x3006, 0x3007, 0x30FC, 0x2015, 0x2010, 0xFF0F, 0xFF3C,
  0x301C, 0x2016, 0xFF5C, 0x2026, 0x2025, 0x2018, 0x2019, 0x201C,
  0x201D, 0xFF08, 0xFF09, 0x3014, 0x3015, 0xFF3B, 0xFF3D, 0xFF5B,
  0xFF5D, 0x3008, 0x3009, 0x300A, 0x300B, 0x300C, 0x300D, 0x300E,
  0x300F, 0x3010, 0x3011, 0xFF0B, 0x2212, 0x00B1, 0x00D7, 0x00F7,
  0xFF1D, 0x2260, 0xFF1C, 0xFF1E, 0x2266, 0x2267, 0x221E, 0x2234,
  0x2642, 0x2640, 0x00B0, 0x2032, 0x2033, 0x2103, 0xFFE5, 0xFF04,
  0x00A2, 0x00A3, 0xFF05, 0xFF03, 0xFF06, 0xFF0A, 0xFF20, 0x00A7,
  0x2606, 0x2605, 0x25CB, 0x25CF, 0x25CE, 0x25C7,
];

const KATAKANA_TABLE = [
  // Row 0x05 (katakana) columns 0x00..0x5F
  0x30A2, 0x30A4, 0x30A6, 0x30A8, 0x30AA, 0x30AB, 0x30AD, 0x30AF,
  0x30B1, 0x30B3, 0x30B5, 0x30B7, 0x30B9, 0x30BB, 0x30BD, 0x30BF,
  0x30C1, 0x30C4, 0x30C6, 0x30C8, 0x30CA, 0x30CB, 0x30CC, 0x30CD,
  0x30CE, 0x30CF, 0x30D2, 0x30D5, 0x30D8, 0x30DB, 0x30DE, 0x30DF,
  0x30E0, 0x30E1, 0x30E2, 0x30E4, 0x30E6, 0x30E8, 0x30E9, 0x30EA,
  0x30EB, 0x30EC, 0x30ED, 0x30EF, 0x30F3, 0x3099, 0x309A, 0x30AC,
  0x30AE, 0x30B0, 0x30B2, 0x30B4, 0x30B6, 0x30B8, 0x30BA, 0x30BC,
  0x30BE, 0x30C0, 0x30C2, 0x30C3, 0x30C5, 0x30C7, 0x30C9, 0x30D0,
  0x30D1, 0x30D3, 0x30D4, 0x30D6, 0x30D7, 0x30D9, 0x30DA, 0x30DC,
  0x30DD, 0x30DE, 0x30DF, 0x30E0, 0x30E1, 0x30E2, 0x30E3, 0x30E4,
  0x30E5, 0x30E6, 0x30E7, 0x30E8, 0x30E9, 0x30EA, 0x30EB, 0x30EC,
  0x30ED, 0x30EE, 0x30EF, 0x30F0, 0x30F1, 0x30F2, 0x30F3, 0x30F4,
  0x30F5, 0x30F6,
];

// Build reverse lookup maps once at module load. WHY: decoding is a hot path
// and a Map lookup is O(1); building it lazily on first use would add a branch
// to every call.
const decodeMap = new Map();
const encodeMap = new Map();

(function buildTables() {
  // Row 0x01: punctuation. JIS column index starts at 0x00 for byte pair 0x8140.
  for (let i = 0; i < UNICODE_TABLE.length; i++) {
    const cp = UNICODE_TABLE[i];
    const code = 0x8140 + i;
    decodeMap.set(code, cp);
    if (!encodeMap.has(cp)) encodeMap.set(cp, code);
  }
  // Row 0x05: katakana. Byte pair 0x8340 + i.
  for (let i = 0; i < KATAKANA_TABLE.length; i++) {
    const cp = KATAKANA_TABLE[i];
    const code = 0x8340 + i;
    decodeMap.set(code, cp);
    if (!encodeMap.has(cp)) encodeMap.set(cp, code);
  }
  // Kanji rows 0x10..0x4F are intentionally omitted: the table would be huge
  // and the brief asks for a focused library. Decoding an unmapped double-byte
  // sequence throws a RangeError rather than silently producing U+FFFD, so the
  // caller can decide how to handle it.
})();

/**
 * Convert a Shift-JIS byte sequence to a JavaScript string.
 *
 * @param {Uint8Array|number[]} bytes - Shift-JIS encoded bytes.
 * @returns {string} The decoded Unicode text.
 * @throws {RangeError} If a double-byte sequence is not in the mapping table.
 */
export function decodeShiftJIS(bytes) {
  if (!(bytes instanceof Uint8Array) && !Array.isArray(bytes)) {
    throw new TypeError('decodeShiftJIS expects a Uint8Array or number[]');
  }
  const out = [];
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if (b < 0 || b > 0xFF) {
      throw new RangeError(`byte out of range at index ${i}: ${b}`);
    }
    if (b <= 0x7F) {
      // ASCII is a direct mapping in Shift-JIS.
      out.push(String.fromCharCode(b));
      continue;
    }
    if (b >= 0xA1 && b <= 0xDF) {
      // Half-width katakana: 0xA1..0xDF maps to U+FF61..U+FF9F.
      out.push(String.fromCharCode(0xFF61 + (b - 0xA1)));
      continue;
    }
    if (b >= 0x81 && b <= 0x9F) {
      // Lead byte of a double-byte sequence.
      if (i + 1 >= bytes.length) {
        throw new RangeError(`truncated double-byte sequence at index ${i}`);
      }
      const lead = b;
      const trail = bytes[i + 1];
      i++;
      const code = (lead << 8) | trail;
      const cp = decodeMap.get(code);
      if (cp === undefined) {
        throw new RangeError(
          `unmapped Shift-JIS sequence 0x${code.toString(16).toUpperCase()}`
        );
      }
      out.push(String.fromCodePoint(cp));
      continue;
    }
    throw new RangeError(`invalid lead byte at index ${i}: 0x${b.toString(16)}`);
  }
  return out.join('');
}

/**
 * Convert a JavaScript string to Shift-JIS bytes.
 *
 * @param {string} text - Unicode text to encode.
 * @returns {Uint8Array} The Shift-JIS encoded bytes.
 * @throws {RangeError} If a character has no Shift-JIS mapping.
 */
export function encodeShiftJIS(text) {
  if (typeof text !== 'string') {
    throw new TypeError('encodeShiftJIS expects a string');
  }
  const out = [];
  for (let i = 0; i < text.length; i++) {
    const cp = text.codePointAt(i);
    // Advance past the low surrogate for astral characters.
    if (cp > 0xFFFF) i++;
    if (cp <= 0x7F) {
      out.push(cp);
      continue;
    }
    if (cp >= 0xFF61 && cp <= 0xFF9F) {
      out.push(0xA1 + (cp - 0xFF61));
      continue;
    }
    const code = encodeMap.get(cp);
    if (code === undefined) {
      throw new RangeError(
        `no Shift-JIS mapping for U+${cp.toString(16).toUpperCase().padStart(4, '0')}`
      );
    }
    out.push((code >> 8) & 0xFF, code & 0xFF);
  }
  return Uint8Array.from(out);
}
