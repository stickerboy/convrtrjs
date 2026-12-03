import * as toolkit from '../toolkit.js';

/**
 * Checks for a valid binary string length (a whole number of bytes)
 *
 * @param {string} string - The binary string to validate (anything other than 0 and 1 is ignored).
 * @returns {boolean} - `true` if the number of bits is a multiple of 8, otherwise `false`.
 */
export function isValidBinaryLength(string) {
    return string.replace(/[^01]/g, "").length % 8 === 0;
}

/**
 * Reads a binary string as bytes, 8 bits at a time, however they're spaced: not at all, or with spaces, new lines,
 * commas, semicolons, colons, hyphens, underscores, vertical bars or 0b prefixes.
 *
 * @param {string} string - The binary string to read.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If there's anything else in it, or the number of bits isn't a multiple of 8.
 */
export function binaryToBytes(string) {
    const bits = string.replace(/0b|[\s,;:_|-]+/gi, "");
    if (/[^01]/.test(bits) || (bits === "" && string.trim() !== "")) {
        throw new Error("Binary contains invalid characters: use 0 and 1 only, with or without spaces or commas");
    }
    if (!isValidBinaryLength(bits)) {
        throw new Error("Not a valid Binary string, length is not divisible by 8");
    }
    return Uint8Array.from(bits.match(/.{8}/g) ?? [], (byte) => parseInt(byte, 2));
}

/**
 * Converts a binary string to text. The bits are read 8 at a time, however they're spaced (spaces, none,
 * new lines, commas), and decoded as UTF-8, or one character per byte if they aren't valid UTF-8.
 *
 * @param {string} string - The binary string to convert.
 * @returns {string} - The resulting text.
 * @throws {Error} - If the number of bits isn't a multiple of 8.
 *
 * @example
 * // Input: "01001000 01101001" or "0100100001101001"
 * // Output: "Hi"
 */
export function binaryToString(string) {
    return toolkit.bytesToString(binaryToBytes(string));
}

/**
 * Reads a Base64 string as bytes. The URL-safe kind, with - and _ in place of + and /, reads the same.
 *
 * @param {string} base64 - The Base64 encoded string.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If the input is not a valid Base64 string.
 */
export function base64ToBytes(base64) {
    let characters;
    try {
        characters = atob(base64.replace(/-/g, "+").replace(/_/g, "/"));
    } catch {
        throw new Error("Not a valid Base64 string");
    }
    const bytes = new Uint8Array(characters.length);
    for (let i = 0; i < characters.length; i++) {
        bytes[i] = characters.charCodeAt(i);
    }
    return bytes;
}

/**
 * Converts a Base64 encoded string to a regular string, as UTF-8, or one character per byte if it isn't valid UTF-8.
 *
 * @param {string} base64 - The Base64 encoded string.
 * @returns {string} - The decoded string.
 * @throws {Error} - If the input is not a valid Base64 string.
 */
export function base64ToString(base64) {
    return toolkit.bytesToString(base64ToBytes(base64));
}

// Shown for a Morse code or a character with no equivalent, so it isn't lost without a sign
const UNKNOWN = "\uFFFD";

/**
 * Converts Morse code to string. Spaces and new lines separate letters and / separates words, with or without spaces
 * around it. A code that isn't in Morse shows as the replacement character (U+FFFD).
 *
 * @param {string} string - The Morse code string to convert.
 * @returns {string} - The resulting plain text string.
 * @throws {Error} - If the input has anything other than dots, dashes, / and spaces (or the replacement character).
 */
export function morseToString(string) {
    if (!/^[\s./\uFFFD-]*$/.test(string)) {
        throw new Error("Morse code contains invalid characters: use dots, dashes, spaces and / only");
    }

    return string
        .split("/")
        .map((word) => word
            .split(/\s+/)
            .filter(Boolean)
            .map((code) => toolkit.morseTextDict[code] ?? UNKNOWN)
            .join("")
        )
        .join(" ")
        .trim();
}

/**
 * Converts a string to Morse code. Spaces, tabs and new lines all become the gap between words, and a character with
 * no Morse code shows as the replacement character (U+FFFD).
 *
 * @param {string} string - The input string to be converted.
 * @returns {string} - The Morse code representation of the input string.
 *
 * @example
 * // Input: "hello world"
 * // Output: ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."
 */
export function stringToMorse(string) {
    return string
        .toUpperCase()
        .split(/\r\n|\s/)
        .map((word) => toolkit.graphemes(word.normalize("NFC"))
            .map((character) => toolkit.textMorseDict[character] ?? UNKNOWN)
            .join(" ")
        )
        .join(" / ")
        .replace(/ {2,}/g, " ")
        .trim();
}

/**
 * Counts the Morse codes or characters that had no equivalent, as morseToString and stringToMorse show them.
 *
 * @param {string} result - What either of them gave.
 * @returns {number} - How many there are.
 */
export function countUnknownMorse(result) {
    return result.split(UNKNOWN).length - 1;
}

/**
 * Converts a string to Morsenary code (binary-based Morse code)
 *
 * @param {string} string - The input string to be converted.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @returns {string} - The Morsenary code representation of the input string.
 *
 * @example
 * // Input: "hello world" with default setting
 * // Output: ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."
 * // Input: "hello world" with custom setting (e.g., "default" or "reverse")
 * // Output: "01001000 01000101 01001100 01001100 01001111 00101100 00100000 01010111 01001111 01010010 01001100 01000100"
 */
export function stringToMorsenary(string, morsenarySetting = "default") {
    return bytesToMorsenary(new TextEncoder().encode(string), morsenarySetting);
}

/**
 * Writes bytes as Morsenary code (binary-based Morse code)
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @returns {string} - The Morsenary code.
 */
export function bytesToMorsenary(bytes, morsenarySetting = "default") {
    const binaryString = toolkit.bytesToBinary(bytes).replace(/ /g, "");

    return binaryString.replace(/[01]/g, match => {
        if (morsenarySetting === "default") {
            return match === "1" ? "-" : ".";
        } else {
            return match === "1" ? "." : "-";
        }
    });
}

/**
 * Converts Morsenary code (binary-based Morse code) back to a string
 *
 * @param {string} string - The Morsenary code to be converted.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @returns {string} - The original plaintext string.
 *
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: "01001000 01000101 01001100 01001100 01001111 00101100 00100000 01010111 01001111 01010010 01001100 01000100" with default setting
 * // Output: "hello, world"
 */
export function morsenaryToString(string, morsenarySetting = "default") {
    return toolkit.bytesToString(morsenaryToBytes(string, morsenarySetting));
}

/**
 * Reads Morsenary code (binary-based Morse code) as bytes
 *
 * @param {string} string - The Morsenary code to be read.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If the input contains invalid characters, no dots or dashes, or isn't a whole number of bytes.
 */
export function morsenaryToBytes(string, morsenarySetting = "default") {
    if (!/^[\s./-]*$/.test(string) || (string.trim() !== "" && !/[.-]/.test(string))) {
        throw new Error("Morsenary contains invalid characters: use dots and dashes only, with or without spaces");
    }

    // Replace Morsenary code with binary representation
    const binaryString = string.replace(/[\s/]/g, "").replace(/[.-]/g, match => {
        if (morsenarySetting === "default") {
            return match === "." ? "0" : "1";
        } else {
            return match === "." ? "1" : "0";
        }
    });

    return binaryToBytes(binaryString);
}

// Text a person could read: letters, numbers, punctuation, symbols and spaces, but not control characters or the
// replacement character that bytes which aren't UTF-8 decode to
const READABLE = /[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n\r\t]/gu;
const isReadable = (text) => {
    const characters = [...text];
    const readable = (text.replace(/�/g, "").match(READABLE) ?? []).length;
    return characters.length >= 3 && readable / characters.length >= 0.9;
};

/**
 * Guesses whether text is encoded in a format Convrtrs decodes: binary, hex or Base64. It must be written wholly in
 * that format, at least 3 bytes long, and decode to readable text, so words that happen to be valid hex or Base64
 * ("cafe", "Make") aren't mistaken for it.
 *
 * @param {string} text - The text to check.
 * @returns {"binary"|"hex"|"base64"|null} The format (as Convrtrs names it), or null if it doesn't look encoded.
 *
 * @example
 * // Input: "SGVsbG8gd29ybGQ="
 * // Output: "base64"
 */
export function guessEncoding(text) {
    const trimmed = text.trim();
    const decodes = (decode) => {
        try {
            return isReadable(decode(trimmed));
        } catch {
            return false;
        }
    };
    // Bytes as UTF-8 only: the tools fall back to one character per byte, which reads as accented letters
    const utf8 = (bytes) => new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
    const bits = (binary) => binary.replace(/[^01]/g, "").match(/.{8}/g).map((byte) => parseInt(byte, 2));
    // Binary is also valid hex, and hex is also valid Base64, so they're tried in that order
    if (/^[01]{8}(?:[\s,]*[01]{8}){2,}$/.test(trimmed) && decodes((binary) => utf8(bits(binary)))) {
        return "binary";
    }
    if (/[0-9a-f]{2}/i.test(trimmed) && toolkit.isValidHex(trimmed) && decodes((hex) => utf8(toolkit.hexToBytes(hex)))) {
        return "hex";
    }
    if (/^[A-Za-z0-9+/]{4,}={0,2}$/.test(trimmed) && trimmed.length % 4 === 0 && decodes((base64) => utf8(base64ToBytes(base64)))) {
        return "base64";
    }
    return null;
}
