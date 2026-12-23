import { UPPER_LETTERS, codesToString } from "../toolkit.js";

export const upperAlphabet = UPPER_LETTERS;

/**
 * Builds a custom (uppercase, 26-letter) alphabet using a given key: the key's unique letters, then the rest of the alphabet.
 * The key's case doesn't matter, and anything other than A-Z is ignored.
 * @param {string} string - A user-specified text string.
 * @returns {string} - The custom alphabet.
 *
 * @example
 * // Input: "TEST" or "test"
 * // Output: "TESABCDFGHIJKLMNOPQRUVWXYZ"
 */
export function getCustomAlphabet(string) {
    const keyLetters = string.toUpperCase().replace(/[^A-Z]/g, "");
    return [...new Set(keyLetters + upperAlphabet)].join("");
}

/**
 * Generates a Fibonacci sequence of a given length.
 * 
 * @param {number} length - The length of the Fibonacci sequence to generate.
 * @returns {number[]} An array containing the Fibonacci sequence up to the specified length.
 */
export function fibonacci(length) {
    const fib = [1, 1];
    for (let i = 2; i < length; i++) {
        fib[i] = fib[i - 1] + fib[i - 2];
    }
    return fib;
}


/**
 * Checks a cipher's key and gives each letter's place in the alphabet, 0 for A to 25 for Z, whatever its case.
 *
 * @param {string} key - The key.
 * @returns {number[]} - Each letter's place.
 * @throws {Error} - If the key is empty, or has anything but the letters A to Z.
 */
export function keyShifts(key) {
    if (typeof key !== "string" || key === "") {
        throw new Error("A key is required for this cipher");
    }
    if (!/^[A-Za-z]+$/.test(key)) {
        throw new Error("The key can only have the letters A to Z, without spaces, numbers or accents");
    }
    return Array.from(key, (letter) => (letter.charCodeAt(0) | 32) - 97);
}

/**
 * Changes each letter of the text with the next letter of the key, going round the key again when it runs out, as
 * Vigenère and Beaufort do. Letters keep their case; anything else, including accented letters, stays as it is and
 * doesn't use up the key. Works a character code at a time, so long text is quick.
 *
 * @param {string} string - The text.
 * @param {string} key - The key, letters only.
 * @param {(letter: number, key: number) => number} combine - The new letter from the text's letter and the key's,
 *   each 0 for A to 25 for Z. Any whole number can be returned: it's wrapped to 0-25.
 * @returns {string} - The text, changed.
 * @throws {Error} - If the key is empty, or has anything but letters.
 */
export function applyKey(string, key, combine) {
    const shifts = keyShifts(key);
    const codes = new Uint16Array(string.length);
    for (let i = 0, j = 0; i < string.length; i++) {
        const code = string.charCodeAt(i);
        // A to Z and a to z differ only by 32, so one test covers both
        const lower = code | 32;
        if (lower >= 97 && lower <= 122) {
            const letter = ((combine(lower - 97, shifts[j++ % shifts.length]) % 26) + 26) % 26;
            codes[i] = letter + (code & 32 ? 97 : 65);
        } else {
            codes[i] = code;
        }
    }
    return codesToString(codes);
}
