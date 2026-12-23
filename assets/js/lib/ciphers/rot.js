import { letterTable, mapLetters } from "../toolkit.js";
import { upperAlphabet } from "./common.js";

/**
 * Applies the ROT (Caesar cipher) encryption or decryption to a given string.
 * @param {string} string - The input string to be encoded or decoded.
 * @param {number} n - The rotation value (positive for encoding, negative for decoding).
 * @param {string} alpha - Custom uppercase alphabet, e.g. from getCustomAlphabet (optional, defaults to A-Z).
 * @returns {string} - The resulting string after applying the ROT transformation.
 */
export default function rot(string, n = -13, alpha = upperAlphabet) {
    const length = alpha.length;
    // Any whole number, positive or negative, as a shift of 0 to 25
    const shift = ((n % length) + length) % length;
    // Each letter becomes the one shift places along the alphabet, so the alphabet turned round by shift
    return mapLetters(string, letterTable(alpha, alpha.slice(shift) + alpha.slice(0, shift)));
}
