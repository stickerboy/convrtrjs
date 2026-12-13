import * as toolkit from "../toolkit.js";

/**
 * The bytes to shift: hex read strictly, or bytes already read, such as by readHex.
 *
 * @param {string|Uint8Array|number[]} hex - The hex, with any of the usual separators between bytes, or none; or its
 *   bytes.
 * @returns {Uint8Array|number[]} - The bytes.
 * @throws {Error} - If hex is text with invalid characters.
 */
const bytesOf = (hex) => (typeof hex === "string" ? toolkit.hexToBytes(hex) : hex);

/**
 * Shifts each byte of hex up or down by the same amount, wrapping round past ff and 00.
 *
 * @param {string|Uint8Array|number[]} hexString - The hex, with any of the usual separators between bytes, or none; or
 *   its bytes, such as from readHex.
 * @param {number|string} shiftValue - A whole number of any size, positive or negative, or its text.
 * @returns {Uint8Array} - The shifted bytes.
 * @throws {Error} - If the hex contains invalid characters, or the shift isn't a whole number.
 */
export function shiftHexBytes(hexString, shiftValue) {
    let shift;
    try {
        // Worked out on the whole number, so a shift too big to hold exactly still wraps as it should
        shift = Number(BigInt(String(shiftValue).trim()) % 256n);
    } catch {
        throw new Error("The shift can only be a whole number, such as 1 or -3");
    }
    return Uint8Array.from(bytesOf(hexString), (byte) => (byte + shift) & 0xFF);
}

/**
 * Shifts each byte of hex up or down by the same amount, wrapping round past ff and 00, and writes it as hex.
 *
 * @param {string|Uint8Array|number[]} hexString - The hex, with any of the usual separators between bytes, or none; or
 *   its bytes, such as from readHex.
 * @param {number|string} shiftValue - A whole number of any size, positive or negative, or its text.
 * @param {string} delimiter - The delimiter to write the result with.
 * @returns {string} - The shifted hex.
 * @throws {Error} - If the hex contains invalid characters, or the shift isn't a whole number.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello) shifted by 1, delimiter " "
 * // Output: "49 66 6d 6d 70" (Ifmmp)
 */
export function shiftHexString(hexString, shiftValue, delimiter) {
    return toolkit.bytesToHex(shiftHexBytes(hexString, shiftValue), delimiter);
}

/**
 * Reads a shift pattern: whole numbers, positive or negative, separated by commas, spaces or both.
 *
 * @param {string|number[]} pattern - The pattern, such as "27, 109, 32", or its numbers.
 * @returns {number[]} - Each shift, wrapped to 0-255.
 * @throws {Error} - If the pattern is empty, or has anything but whole numbers in it.
 */
export function parseShiftPattern(pattern) {
    const parts = Array.isArray(pattern) ? pattern.map(String) : String(pattern).split(/[\s,]+/).filter(Boolean);
    if (parts.length === 0) {
        throw new Error("The pattern needs at least one number, such as 27, 109, 32");
    }
    return parts.map((part) => {
        if (!/^[+-]?\d+$/.test(part.trim())) {
            throw new Error(`The pattern can only have whole numbers, separated by commas or spaces, and "${part}" isn't one`);
        }
        // Worked out on the whole number, so one too big to hold exactly still wraps as it should
        return Number(((BigInt(part.trim()) % 256n) + 256n) % 256n);
    });
}

/**
 * Shifts each byte of hex by the next number in a pattern, starting the pattern again when it runs out, so a pattern of
 * 1, 2 adds 1 to the first byte, 2 to the second, 1 to the third and so on. Subtracting takes each number away instead,
 * for a pattern written as -pattern(27, 109, 32).
 *
 * @param {string|Uint8Array|number[]} hexString - The hex, with any of the usual separators between bytes, or none; or
 *   its bytes, such as from readHex.
 * @param {string|number[]} pattern - The shifts, such as "27, 109, 32" (see parseShiftPattern).
 * @param {boolean} [subtract=false] - Take each number away rather than adding it.
 * @returns {Uint8Array} - The shifted bytes.
 * @throws {Error} - If the hex contains invalid characters, or the pattern isn't whole numbers.
 *
 * @example
 * // Input: "48 65 6c 6c 6f" (Hello), pattern "1, 2"
 * // Output: bytes 49 67 6d 6e 70 (Igmnp)
 */
export function shiftHexBytesByPattern(hexString, pattern, subtract = false) {
    const shifts = parseShiftPattern(pattern);
    const sign = subtract ? -1 : 1;
    return Uint8Array.from(bytesOf(hexString), (byte, i) => (byte + sign * shifts[i % shifts.length]) & 0xFF);
}

/**
 * Shifts the bytes of the input string based on the provided key bytes.
 * 
 * @param {string} string - The input string.
 * @param {Uint8Array} keyBytes - The key bytes.
 * @returns {string} - The shifted string, as UTF-8, or one character per byte if the bytes aren't valid UTF-8.
 */
export function shiftHexPattern(string, keyBytes) {
    const inputBytes = new TextEncoder().encode(string);
    const shiftedBytes = inputBytes.map((byte, i) => (byte - keyBytes[i % keyBytes.length]) & 0xFF);
    return toolkit.bytesToString(shiftedBytes);
}

/**
 * Shifts the bytes of the input string based on the provided key.
 * 
 * @param {string} string - The input string.
 * @param {string} key - The key string.
 * @returns {string} - The shifted string.
 */
export function shiftHexKey(string, key) {
    const keyBytes = new TextEncoder().encode(key);
    return shiftHexPattern(string, keyBytes);
}