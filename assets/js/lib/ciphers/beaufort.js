import { applyKey } from "./common.js";

/**
 * Encrypts or decrypts a string using the Beaufort cipher.
 * The encryption and decryption process is identical.
 *
 * @param {string} string - The original string to be encrypted or decrypted.
 * @param {string} key - The encryption/decryption key.
 * @returns {string} - The encrypted or decrypted string.
 * @throws {Error} - If the key is empty, or has anything but the letters A to Z.
 *
 * @example
 * // Input: "Hello, World!" with key "KEY"
 * // Output: Danzq Cwnnh!
 *
 * // Input: Encrypted text with key "KEY"
 * // Output: "Hello, World!"
 */
export function beaufortCipher(string, key) {
    // Each letter is the key's letter take away the text's, which is why the same step encrypts and decrypts
    return applyKey(string, key, (letter, shift) => shift - letter);
}