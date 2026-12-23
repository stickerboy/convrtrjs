import { applyKey } from "./common.js";

/**
 * Encrypts a string using the Vigenère cipher.
 *
 * @param {string} string - The original string to be encrypted.
 * @param {string} key - The encryption key.
 * @returns {string} - The encrypted string.
 * @throws {Error} - If the key is empty, or has anything but the letters A to Z.
 *
 * @example
 * // Input: "Hello, World!" with key "KEY"
 * // Output: "Rijvs Uyvjn!"
 */
export function vigenereEncrypt(string, key) {
    return applyKey(string, key, (letter, shift) => letter + shift);
}

/**
 * Decrypts a string encrypted using the Vigenère cipher
 *
 * @param {string} string - The encrypted string to be decrypted.
 * @param {string} key - The decryption key.
 * @returns {string} - The original plaintext string.
 * @throws {Error} - If the key is empty, or has anything but the letters A to Z.
 *
 * @example
 * // Input: "Rijvs Uyvjn!" with key "KEY"
 * // Output: "Hello, World!"
 */
export function vigenereDecrypt(string, key) {
    return applyKey(string, key, (letter, shift) => letter - shift);
}
