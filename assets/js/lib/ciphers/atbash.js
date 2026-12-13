import { UPPER_LETTERS, letterTable, mapLetters } from "../toolkit.js";

// Each letter and its mirror, A and Z, B and Y and so on
const ATBASH = letterTable(UPPER_LETTERS, [...UPPER_LETTERS].reverse().join(""));

/**
 * Atbash cipher - reverses the alphabet for the given string.
 * Transforms 'A' to 'Z', 'B' to 'Y', etc. Case is kept, and anything else stays as it is.
 *
 * @param {string} string - The original string to be transformed.
 * @returns {string} - The transformed string with reversed alphabet.
 *
 * @example
 * // Input: "ABCxyz"
 * // Output: "ZYXcba"
 */
export function atbashCipher(string) {
    return mapLetters(string, ATBASH);
}
