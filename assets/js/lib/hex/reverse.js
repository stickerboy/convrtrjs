import * as toolkit from "../toolkit.js";

/**
 * Reverses the 4 bits of a nibble: 0b1000 becomes 0b0001.
 *
 * @param {number} nibble - A number from 0 to 15.
 * @returns {number} - The nibble with its bits in reverse order.
 *
 * @example
 * // Input: 0b1010 (10)
 * // Output: 0b0101 (5)
 */
function reverseNibbleBits(nibble) {
    return ((nibble & 0x1) << 3) | ((nibble & 0x2) << 1) | ((nibble & 0x4) >> 1) | ((nibble & 0x8) >> 3);
}

// Every byte's answer worked out once, as there are only 256: the two hex digits swapped, the bits of each nibble
// reversed in place, and all 8 bits reversed (which is the same as reversing each nibble's bits and swapping the two
// nibbles)
const DIGITS_SWAPPED = Uint8Array.from({ length: 256 }, (_, byte) => ((byte & 0xF) << 4) | (byte >> 4));
const NIBBLE_BITS_REVERSED = Uint8Array.from({ length: 256 }, (_, byte) =>
    (reverseNibbleBits(byte >> 4) << 4) | reverseNibbleBits(byte & 0xF));
const BITS_REVERSED = Uint8Array.from({ length: 256 }, (_, byte) =>
    (reverseNibbleBits(byte & 0xF) << 4) | reverseNibbleBits(byte >> 4));

/**
 * The bytes to reverse: hex read strictly, or bytes already read, such as by readHex.
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes.
 * @returns {Uint8Array} - A copy of the bytes, safe to change.
 * @throws {Error} - If hex is text with invalid characters.
 */
const bytesOf = (hex) => Uint8Array.from(typeof hex === "string" ? toolkit.hexToBytes(hex) : hex);

/**
 * Writes bytes as hex, each changed through a table.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @param {Uint8Array} table - What each byte becomes.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex.
 */
const through = (bytes, table, delimiter) => toolkit.bytesToHex(bytes.map((byte) => table[byte]), delimiter);

/**
 * Swaps the two hex digits of each byte, so 48 becomes 84. This is the same as swapping each byte's two nibbles, and as
 * rev_n in the original Ruby (Sepheus/ONI-Tools).
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes, such as from readHex.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex with the digits of each byte swapped.
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), delimiter " "
 * // Output: "84 56 c6 c6 f6"
 */
export function reverseHexDigits(hex, delimiter) {
    return through(bytesOf(hex), DIGITS_SWAPPED, delimiter);
}

/**
 * Reverses all 8 bits of each byte, so 48 (01001000) becomes 12 (00010010).
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes, such as from readHex.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex with the bits of each byte in reverse order.
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), delimiter " "
 * // Output: "12 a6 36 36 f6"
 */
export function reverseHexBits(hex, delimiter) {
    return through(bytesOf(hex), BITS_REVERSED, delimiter);
}

/**
 * Reverses the bits within each nibble (4 bits) of every byte, leaving the nibbles where they are, so 48 (0100 1000)
 * becomes 21 (0010 0001).
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes, such as from readHex.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex with the bits of each nibble in reverse order.
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), delimiter " "
 * // Output: "21 6a 63 63 6f"
 */
export function reverseHexNibbles(hex, delimiter) {
    return through(bytesOf(hex), NIBBLE_BITS_REVERSED, delimiter);
}

/**
 * Reverses the order of the bytes, leaving each byte as it is.
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes, such as from readHex.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex with its bytes in reverse order.
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), delimiter " "
 * // Output: "6f 6c 6c 65 48"
 */
export function reverseHexByteOrder(hex, delimiter) {
    return toolkit.bytesToHex(bytesOf(hex).reverse(), delimiter);
}

/**
 * Reverses all the hex digits, as if the hex were written backwards: the bytes go in reverse order and each byte's two
 * digits swap. Some puzzles reverse a whole stream this way, a nibble at a time.
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes, such as from readHex.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The hex with every digit in reverse order.
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), delimiter " "
 * // Output: "f6 c6 c6 56 84"
 */
export function reverseHexAllDigits(hex, delimiter) {
    return through(bytesOf(hex).reverse(), DIGITS_SWAPPED, delimiter);
}
