// The capital letters, in order
export const UPPER_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/**
 * Turns character codes into text, in slices, as String.fromCharCode takes a limited number of arguments.
 *
 * @param {Uint8Array|Uint16Array|number[]} codes - The character codes (UTF-16 units, or bytes as Latin-1).
 * @returns {string} - The text.
 */
export function codesToString(codes) {
    let text = "";
    for (let i = 0; i < codes.length; i += 8192) {
        text += String.fromCharCode.apply(null, codes.slice(i, i + 8192));
    }
    return text;
}

/**
 * A table for mapLetters: each letter in one alphabet becomes the letter in the same place in another, in both
 * cases, and every other character stays as it is.
 *
 * @param {string} from - The letters to change, in capitals, such as "ABC…Z".
 * @param {string} to - What each becomes, in capitals, such as "ZYX…A" for Atbash.
 * @returns {Uint16Array} - What each character code from 0 to 127 becomes.
 */
export function letterTable(from, to) {
    const table = Uint16Array.from({ length: 128 }, (_, code) => code);
    for (let i = 0; i < from.length; i++) {
        const upper = from.charCodeAt(i);
        const target = to.charCodeAt(i);
        table[upper] = target;
        table[upper | 32] = target | 32;
    }
    return table;
}

/**
 * Changes each letter through a table from letterTable, a character code at a time, leaving everything else (and
 * anything past ASCII, such as accented letters and emoji) as it is. Much quicker than replacing letter by letter.
 *
 * @param {string} string - The text.
 * @param {Uint16Array} table - What each character code from 0 to 127 becomes.
 * @returns {string} - The text, changed.
 */
export function mapLetters(string, table) {
    const codes = new Uint16Array(string.length);
    for (let i = 0; i < string.length; i++) {
        const code = string.charCodeAt(i);
        codes[i] = code < 128 ? table[code] : code;
    }
    return codesToString(codes);
}


// Morse map
export const morseTextDict = {
    "-----": "0", ".----": "1", "..---": "2", "...--": "3", "....-": "4", ".....": "5", "-....": "6", "--...": "7", 
    "---..": "8", "----.": "9", ".-": "A", "-...": "B", "-.-.": "C", "-..": "D", ".": "E", "..-.": "F", "--.": "G", 
    "....": "H", "..": "I", ".---": "J", "-.-": "K", ".-..": "L", "--": "M", "-.": "N", "---": "O", ".--.": "P", 
    "--.-": "Q", ".-.": "R", "...": "S", "-": "T", "..-": "U", "...-": "V", ".--": "W", "-..-": "X", "-.--": "Y", 
    "--..": "Z", "-.-.--": "!", ".-.-.-": ".", "--..--": ",", "-..-.": "/", "..--..": "?", "-.--.-": ")", "-.--.": "(", 
    ".-...": "&", "---...": ":", "-.-.-.": ";", "-...-": "=", ".-.-.": "+", "-....-": "-", "..--.-": "_", "...-..-": "$", 
    ".--.-.": "@", ".----.": "'", ".-..-.": "\"", "..-..": "É"
};
export const textMorseDict = Object.fromEntries(Object.entries(morseTextDict).map(([k, v]) => [v, k]));


/**
 * Check if character/string is a letter
 * @param {string} string - The input character or string.
 * @returns {boolean} - True if the input is a letter, otherwise false.
 */
export function isLetter(string) {
    return string.length === 1 && /[a-zA-Z]/.test(string);
}

/**
 * Check if character/string is uppercase or lowercase
 * @param {string} string - The input character or string.
 * @returns {boolean} - True if the input is in uppercase, otherwise false.
 */
export function isUpperCase(string) {
    if (typeof string !== 'string' || string.length === 0) {
        // Handle non-string or empty input
        return false;
    }
    return string === string.toLocaleUpperCase();
}

/**
 * Matches the case of a character based on the case of the input string.
 * @param {string} string - The input string (used to determine case).
 * @param {string} char - The character to match the case for.
 * @returns {string} - The character with the same case as the input string.
 */
export function matchCase(string, char) {
    if (string === string.toUpperCase()) {
        return char.toUpperCase();
    }
    return char.toLowerCase();
}

/**
 * Checks if a string is included in an array (case sensitive)
 *
 * @param {string} string - The string to check for.
 * @param {Array} array - The array to search within.
 * @returns {boolean} - Returns true if the string is found in the array, otherwise false.
 */
export function inArray(string, array) {
    return array.includes(string);
}

// Splits text into characters as they're seen, where several code points can make one: an emoji with a skin tone, a
// flag, a family emoji, or a letter followed by an accent typed separately. Missing only in very old browsers.
const graphemeSegmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;

/**
 * Whether text is plain ASCII, where every character is one code point, apart from a Windows line break (CR
 * LF), which counts as one character.
 *
 * @param {string} string - The text.
 * @returns {boolean} Whether it's all ASCII.
 */
const isAscii = (string) => /^[\0-\x7F]*$/.test(string);

/**
 * Splits text into characters as they're seen: 👍🏽, 🇬🇧 and an e followed by a separate accent are each one character,
 * not two. Plain ASCII takes a much quicker path, as each of its characters is one already.
 *
 * @param {string} string - The text to split.
 * @returns {string[]} Each character, in order.
 *
 * @example
 * // Input: "a👍🏽"
 * // Output: ["a", "👍🏽"]
 */
export function graphemes(string) {
    if (!graphemeSegmenter || (isAscii(string) && !string.includes("\r"))) {
        return [...string];
    }
    return Array.from(graphemeSegmenter.segment(string), ({ segment }) => segment);
}

/**
 * Counts the characters in text as they're seen, as graphemes splits it, without making a list of them.
 *
 * @param {string} string - The text to count.
 * @returns {number} How many characters it has.
 */
export function countGraphemes(string) {
    if (!graphemeSegmenter) {
        return [...string].length;
    }
    if (isAscii(string)) {
        return string.length - (string.match(/\r\n/g)?.length ?? 0);
    }
    let count = 0;
    for (const _ of graphemeSegmenter.segment(string)) {
        count++;
    }
    return count;
}

/**
 * What kind of character something is, from its first code point: an accent typed separately belongs to the letter
 * before it, and an emoji with a skin tone is one symbol. Letters and numbers include accented and other alphabets'
 * letters (é, ß, Ж) and other numerals (², ½, ٣), and spaces include tabs and new lines.
 *
 * @param {string} char - One character, as graphemes splits text.
 * @returns {{letter: boolean, upper: boolean, lower: boolean, number: boolean, space: boolean}} What it counts as.
 */
export function characterKind(char) {
    const first = String.fromCodePoint(char.codePointAt(0));
    return {
        letter: /\p{L}/u.test(first),
        upper: /\p{Lu}/u.test(first),
        lower: /\p{Ll}/u.test(first),
        number: /\p{N}/u.test(first),
        space: /\s/u.test(first),
    };
}

/**
 * Gives a function that tells what kind each character is (see characterKind), remembering each one it's seen, as
 * most texts use only a few different characters.
 *
 * @returns {(char: string) => ReturnType<typeof characterKind>} The function, for one text.
 */
export function characterKinds() {
    const kinds = new Map();
    return (char) => {
        let kind = kinds.get(char);
        if (!kind) {
            kind = characterKind(char);
            kinds.set(char, kind);
        }
        return kind;
    };
}

/**
 * Reverses text, keeping each character as it's seen together: 🇬🇧 stays 🇬🇧 rather than becoming 🇧🇬, and an accent
 * stays on its letter.
 *
 * @param {string} string - The text to reverse.
 * @returns {string} The text, reversed.
 */
export function reverseString(string) {
    return graphemes(string).reverse().join("");
}

// Every byte in binary and hex, worked out once, so long data is written a byte at a time
const BINARY_BYTES = Array.from({ length: 256 }, (_, byte) => byte.toString(2).padStart(8, "0"));
const HEX_BYTES = Array.from({ length: 256 }, (_, byte) => byte.toString(16).padStart(2, "0"));

/**
 * Writes bytes as 8-digit binary, separated by spaces.
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @returns {string} - The binary, such as "01001000 01101001".
 */
export function bytesToBinary(bytes) {
    return Array.from(bytes, (byte) => BINARY_BYTES[byte]).join(" ");
}

/**
 * Writes bytes as decimal numbers, separated by spaces.
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @returns {string} - The numbers, such as "72 105".
 */
export function bytesToDecimal(bytes) {
    return Array.from(bytes).join(" ");
}

/**
 * Writes bytes as Base64, from the one-character-per-byte text btoa needs.
 *
 * @param {Uint8Array|number[]} bytes - The byte values, 0 to 255.
 * @returns {string} - The Base64.
 */
export function bytesToBase64(bytes) {
    return btoa(codesToString(bytes));
}


/**
 * Whether a character code is whitespace, as \s matches it.
 *
 * @param {number} code - The character code (one UTF-16 unit).
 * @returns {boolean} True for spaces, tabs, new lines and Unicode's other spaces.
 */
const isSpaceCode = (code) => code === 32 || (code >= 9 && code <= 13) || (code >= 0xA0 && /\s/.test(String.fromCharCode(code)));

/**
 * Reads hex in one pass, character by character. Bytes can be separated, in any mix, by whitespace (including new
 * lines), hyphens, colons, commas, semicolons, and the prefixes 0x, \x (either case) and % (URL encoding), so "48 65",
 * "48-65", "0x48, 0x65", "\x48\x65", "%48%65" and "4865" all read the same. A group of several bytes between
 * separators ("4869 21") is read in pairs, and a digit left on its own is read as if it had a 0 before it. Anything else
 * is left out without splitting the byte it's in, so "4g8" reads as 48, and listed.
 *
 * @param {string} string - The hex.
 * @returns {{bytes: Uint8Array, other: string[]}} - The bytes, and each character left out, in order.
 */
export function scanHex(string) {
    const bytes = new Uint8Array(string.length);
    const other = [];
    let count = 0;
    // The first digit of a byte, waiting for its second
    let first = -1;
    let i = 0;
    while (i < string.length) {
        const code = string.charCodeAt(i);
        const next = string.charCodeAt(i + 1) | 32;
        let digit = -1;
        if (code >= 48 && code <= 57) {
            digit = code - 48;
        } else if ((code | 32) >= 97 && (code | 32) <= 102) {
            digit = (code | 32) - 87;
        }
        // 0x and \x are separators wherever they are, before any digit, as they're prefixes
        const prefix = (code === 48 || code === 92) && next === 120;
        if (digit >= 0 && !prefix) {
            if (first < 0) {
                first = digit;
            } else {
                bytes[count++] = first * 16 + digit;
                first = -1;
            }
            i++;
        } else if (prefix || code === 37 || code === 44 || code === 59 || code === 58 || code === 45 || isSpaceCode(code)) {
            if (first >= 0) {
                bytes[count++] = first;
                first = -1;
            }
            i += prefix ? 2 : 1;
        } else {
            // A whole character, so an emoji is one, not two halves
            const character = String.fromCodePoint(string.codePointAt(i));
            other.push(character);
            i += character.length;
        }
    }
    if (first >= 0) {
        bytes[count++] = first;
    }
    return { bytes: bytes.slice(0, count), other };
}

/**
 * Whether a character code is a letter A to Z (either case) or a digit, which a 0b prefix can't follow.
 *
 * @param {number} code - The character code.
 * @returns {boolean} True for 0-9, A-Z and a-z.
 */
const isAlphanumericCode = (code) => (code >= 48 && code <= 57) || ((code | 32) >= 97 && (code | 32) <= 122);

/**
 * Reads binary in one pass, character by character: each 0 and 1 is a bit, spaces and new lines are left out, and
 * anything else is left out and listed. With prefixes, 0b at the start of a group (not straight after a letter or
 * digit) and before a bit is read as a prefix, listed as one item, rather than as a 0 and a b.
 *
 * @param {string} string - The binary.
 * @param {boolean} [prefixes=true] - Whether to read 0b as a prefix.
 * @returns {{bits: Uint8Array, other: string[]}} - Each bit, 0 or 1, and each item left out, in order.
 */
export function scanBinary(string, prefixes = true) {
    const bits = new Uint8Array(string.length);
    const other = [];
    let count = 0;
    let i = 0;
    while (i < string.length) {
        const code = string.charCodeAt(i);
        if (code === 48 || code === 49) {
            const next = string.charCodeAt(i + 1);
            const after = string.charCodeAt(i + 2);
            if (prefixes && code === 48 && (next | 32) === 98 && (after === 48 || after === 49) && !isAlphanumericCode(string.charCodeAt(i - 1))) {
                other.push(string.slice(i, i + 2));
                i += 2;
                continue;
            }
            bits[count++] = code - 48;
            i++;
        } else if (isSpaceCode(code)) {
            i++;
        } else {
            // A whole character, so an emoji is one, not two halves
            const character = String.fromCodePoint(string.codePointAt(i));
            other.push(character);
            i += character.length;
        }
    }
    return { bits: bits.slice(0, count), other };
}

/**
 * Checks that a string is hex: hex digits, with any of the separators scanHex reads between them.
 *
 * @param {string} string - The input string containing hexadecimal characters.
 * @returns {boolean} True if the input string is valid hexadecimal, otherwise false.
 */
export function isValidHex(string) {
    const { bytes, other } = scanHex(string);
    return bytes.length > 0 && other.length === 0;
}

/**
 * Reads hex as bytes, whichever separators it uses (see scanHex), refusing anything else.
 *
 * @param {string} string - The hex.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If the hex contains invalid characters, or no hex digits.
 */
function strictHex(string) {
    const { bytes, other } = scanHex(string);
    if (bytes.length === 0 || other.length > 0) {
        throw new Error("Hexadecimal contains invalid characters: use 0-9 and a-f, separated by spaces, hyphens, colons, commas, semicolons, 0x, \\x or %, or not at all");
    }
    return bytes;
}

/**
 * Splits hex into its bytes, as 2-digit lowercase hex strings, whichever separators it uses (see scanHex).
 *
 * @param {string} string - The input hexadecimal string.
 * @returns {Array<string>} - The 2-digit hex string for each byte.
 * @throws {Error} - If the hexadecimal contains invalid characters.
 */
export function hexToPairs(string) {
    return Array.from(strictHex(string), (byte) => HEX_BYTES[byte]);
}

/**
 * Parses hex into its byte values, whichever separators it uses (see scanHex).
 *
 * @param {string} string - The input hexadecimal string.
 * @returns {Array<number>} - The byte values.
 * @throws {Error} - If the hexadecimal contains invalid characters.
 */
export function hexToBytes(string) {
    return Array.from(strictHex(string));
}

// Delimiters that go before every byte, as [prefix, what joins the bytes]. "0x, " is the style of code byte arrays.
const PREFIXED_DELIMITERS = {
    "\\x": ["\\x", "\\x"],
    "0x": ["0x", "0x"],
    "%": ["%", "%"],
    "0x, ": ["0x", ", 0x"],
};

/**
 * Joins 2-digit hex strings with a delimiter. Prefix-style delimiters ('0x', '\\x', '%', '0x, ') also go before the
 * first byte, so "0x, " gives "0x48, 0x69".
 *
 * @param {Array<string>} pairs - The 2-digit hex strings.
 * @param {string} delimiter - The delimiter to use.
 * @returns {string} - The joined hex string.
 */
export function joinHex(pairs, delimiter) {
    const [prefix, join] = PREFIXED_DELIMITERS[delimiter] ?? ["", delimiter];
    return pairs.length ? prefix + pairs.join(join) : "";
}

/**
 * Formats byte values as hex.
 *
 * @param {Iterable<number>} bytes - The byte values.
 * @param {string} delimiter - The delimiter to use (e.g., ' ', '0x', '\\x', or '' for none).
 * @returns {string} - The hex string.
 */
export function bytesToHex(bytes, delimiter) {
    return joinHex(Array.from(bytes, (byte) => HEX_BYTES[byte]), delimiter);
}

/**
 * Turns bytes back into text: as UTF-8 if they're valid UTF-8, otherwise one character per byte (Latin-1),
 * so both UTF-8 text and older single-byte data decode as expected.
 * @param {number[]|Uint8Array} bytes - Byte values (0-255).
 * @returns {string} - The decoded text.
 */
export function bytesToString(bytes) {
    const array = Uint8Array.from(bytes);
    try {
        // ignoreBOM keeps a byte order mark at the start, as it is part of the bytes
        return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(array);
    } catch {
        // Not valid UTF-8 - one character per byte
        return codesToString(array);
    }
}

/**
 * Checks whether bytes are valid UTF-8, so bytesToString reads them as text rather than as one character per byte.
 *
 * @param {number[]|Uint8Array} bytes - Byte values (0-255).
 * @returns {boolean} - `true` if they're valid UTF-8, otherwise `false`.
 */
export function isUtf8(bytes) {
    try {
        new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bytes));
        return true;
    } catch {
        return false;
    }
}

/**
 * Decimal to bytes. Numbers up to 255 are the bytes themselves; if any number is larger, they're all read as Unicode
 * code points instead (e.g. "8364" is €), and the bytes are that text as UTF-8. readAs can choose either.
 * @param {string} string - The input string containing decimal values, separated by spaces, commas, semicolons or new lines.
 * @param {"auto"|"bytes"|"code"} [readAs="auto"] - Read the numbers as bytes, as Unicode code points, or as bytes
 *   unless one is over 255.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If a value isn't a whole number, is beyond the Unicode range, is over 255 when read as bytes, or is
 *   half of a UTF-16 pair without the other half when read as code points.
 */
export function decimalToBytes(string, readAs = "auto") {
    if (string.trim() === "") {
        return new Uint8Array();
    }

    const values = string.split(/[\s,;]+/).filter(Boolean);
    const numbers = values.map(Number);
    // Digits only, as Number would also read 0x48 and 1e2
    if (values.length === 0 || values.some((value) => !/^\d+$/.test(value)) || numbers.some((n) => n > 0x10FFFF)) {
        throw new Error("Decimal contains invalid values: use whole numbers, separated by spaces, commas or semicolons");
    }
    if (readAs === "bytes" && numbers.some((n) => n > 255)) {
        throw new Error("Bytes only go up to 255: read the numbers as code points instead");
    }
    if (readAs !== "code" && numbers.every((n) => n <= 255)) {
        return Uint8Array.from(numbers);
    }
    // 55296 to 57343 are halves of UTF-16 pairs (55357 56832 is 😀); one alone isn't a character, and would quietly
    // become �
    const lone = loneSurrogate(numbers);
    if (lone !== undefined) {
        throw new Error(`${lone} is half of a UTF-16 pair, not a character: give both halves, or the whole code point`);
    }
    return new TextEncoder().encode(numbers.map((n) => String.fromCodePoint(n)).join(""));
}

/**
 * Finds the first number that's half of a UTF-16 pair (55296 to 57343) without its other half next to it.
 *
 * @param {number[]} numbers - Code points, as decimalToBytes reads them.
 * @returns {number|undefined} The first lone half, or undefined if there isn't one.
 */
function loneSurrogate(numbers) {
    /**
     * Whether a number is the first half of a UTF-16 pair.
     *
     * @param {number} n - The number.
     * @returns {boolean} Whether it's 55296 to 56319.
     */
    const isHigh = (n) => n >= 0xD800 && n <= 0xDBFF;
    /**
     * Whether a number is the second half of a UTF-16 pair.
     *
     * @param {number|undefined} n - The number, or undefined past the end.
     * @returns {boolean} Whether it's 56320 to 57343.
     */
    const isLow = (n) => n >= 0xDC00 && n <= 0xDFFF;
    for (let i = 0; i < numbers.length; i++) {
        if (isHigh(numbers[i]) && isLow(numbers[i + 1])) {
            i++;
        } else if (isHigh(numbers[i]) || isLow(numbers[i])) {
            return numbers[i];
        }
    }
    return undefined;
}

/**
 * Return an array of unique character groups from a string, divided into chunks. Characters are counted as they are
 * seen (see graphemes), so an emoji with a skin tone or a flag is one character.
 * @param {string} str - The input string.
 * @param {Number} [chunkSize=1] - The size of each chunk. Default is 1.
 * @returns {Array} - An array of unique character groups for each chunk.
 */
export function uniqueArray(str, chunkSize = 1) {
    if (chunkSize <= 0) {
        throw new Error("Invalid chunk size");
    }

    const characters = graphemes(str);
    // One character at a time, the usual way, needs no chunks building
    if (chunkSize === 1) {
        return [...new Set(characters)];
    }
    const chunks = [];
    for (let i = 0; i < characters.length; i += chunkSize) {
        chunks.push(characters.slice(i, i + chunkSize).join(""));
    }

    return [...new Set(chunks)];
}
