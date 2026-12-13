export const alphabet	= " ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const alphaRot  = " NOPQRSTUVWXYZABCDEFGHIJKLMnopqrstuvwxyzabcdefghijklm";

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
 * Trims whitespace from the start and end of a string. 
 * @param {string} input - The input string to be trimmed. 
 * @returns {string} The trimmed string. 
 **/
 export function cleanString(string) { 
    return string.trim(); 
}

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
 * Retrieves the value associated with a given key or the key associated with a given value from an array of key-value pairs.
 * @param {string} searchString - The key or value to search for.
 * @param {Array<Array<string>>} array - An array of key-value pairs.
 * @param {string} [searchBy='key'] - Specify 'key' to search by key or 'value' to search by value.
 * @returns {string|null} - The corresponding key or value, or null if not found.
 */
export function getKeyValue(searchString, array, searchBy = 'key') {
    for (const pair of array) {
        if (searchBy === 'key' && pair[0] === searchString) {
            return pair[1];
        } else if (searchBy === 'value' && pair[1] === searchString) {
            return pair[0];
        }
    }
    return null;
}

/**
 * Calculates the number of keys in an object.
 *
 * @param {Object} input - The input object to check the size of.
 * @returns {number} The number of keys in the object.
 * @throws {Error} Throws an error if the provided input is not an object.
 */
export function objectSize(input) {
    if (typeof input === 'object' && !Array.isArray(input) && input !== null) {
        return Object.keys(input).length;
    }
    throw new Error("Input provided is not an object");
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

// Plain ASCII, where every character is one code point, apart from \r\n, which counts as one character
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

/**
 * Split string every n items
 * https://stackoverflow.com/a/12686829/3172872
 * @param {string} string - The input string.
 * @param {number} number - The desired chunk length.
 * @returns {string} - The input string split into chunks.
 */
export function splitString(string, number) {
    return string.match(new RegExp(".{1," + number + "}", "g")).join(" ");
}

/**
 * Split string to array every n items
 * https://stackoverflow.com/a/12686829/3172872
 * @param {string} string - The input string.
 * @param {number} number - The desired chunk length.
 * @returns {Array<string>} - An array of chunks from the input string.
 */
export function stringToArray(string, number) {
    return string.match(new RegExp(".{1," + number + "}", "g"));
}

/**
 * Convert string to Binary
 * @param {string} string - The input string.
 * @returns {string} - The binary representation of the input string.
 */
export function stringToBinary(string) {
    return bytesToBinary(new TextEncoder().encode(string));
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
 * Writes bytes as Base64. Builds the text btoa needs in slices, as String.fromCharCode takes a limited number of
 * arguments.
 *
 * @param {Uint8Array|number[]} bytes - The byte values, 0 to 255.
 * @returns {string} - The Base64.
 */
export function bytesToBase64(bytes) {
    let binary = "";
    for (let i = 0; i < bytes.length; i += 8192) {
        binary += String.fromCharCode(...bytes.slice(i, i + 8192));
    }
    return btoa(binary);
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
 * Convert to Hex
 * https://stackoverflow.com/a/69420340/3172872
 * @param {string} string - The input string.
 * @param {string} delimiter - The delimiter to use (e.g., '0x', '\\x').
 * @returns {string} - The hexadecimal representation of the input string.
 */
export function stringToHex(string, delimiter) {
    return bytesToHex(new TextEncoder().encode(string), delimiter);
}

/**
 * Decode Hex to string, as UTF-8, or one character per byte if the bytes aren't valid UTF-8. Any of the separators
 * hexToPairs accepts can be used.
 * @param {string} string - The input hexadecimal string.
 * @returns {string} - The decoded string.
 * @throws {Error} - If the hexadecimal contains invalid characters.
 */
export function hexToString(string) {
    return bytesToString(hexToBytes(string));
}

/**
 * Converts a string to Base64 encoding.
 * @param {string} string - The input string to encode.
 * @returns {string} - The Base64-encoded string.
 */
export function stringToBase64(string) {
    return bytesToBase64(new TextEncoder().encode(string));
}

/**
 * Applies the Rot13 algorithm to the string
 * @param {string} string - The input string.
 * @returns {string} - The Rot13-transformed string.
 */
export function rot13(string) {
    return string.replace(/[A-Za-z]/g, c => alphaRot[alphabet.indexOf(c)]);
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
        return new TextDecoder("utf-8", { fatal: true }).decode(array);
    } catch {
        // Not valid UTF-8 - one character per byte, in chunks to stay within argument limits on large input
        let result = "";
        for (let i = 0; i < array.length; i += 8192) {
            result += String.fromCharCode(...array.subarray(i, i + 8192));
        }
        return result;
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
 * Returns the number used to represent a character in Unicode (its code point)
 * @param {string} string - The input string (only its first character is used).
 * @returns {number} - The Unicode code point.
 */
export function ord(string) {
    return string.codePointAt(0);
}

/**
 * Convert string to space-separated string Decimals (one number per UTF-8 byte, like binary and hex)
 * @param {string} string - The input string.
 * @returns {string} - A space-separated string of decimal byte values.
 *
 * @example
 * // Input: "Hé"
 * // Output: "72 195 169"
 */
export function stringToDecimal(string) {
    return bytesToDecimal(new TextEncoder().encode(string));
}

/**
 * Converts an individual character to Decimal
 * @param {string} string - The input character.
 * @returns {number} - The decimal Unicode code point value.
 */
export function string2Dec(string) {
    return ord(string);
}

/**
 * Decimal to bytes. Numbers up to 255 are the bytes themselves; if any number is larger, they're all read as Unicode
 * code points instead (e.g. "8364" is €), and the bytes are that text as UTF-8. readAs can choose either.
 * @param {string} string - The input string containing decimal values, separated by spaces, commas, semicolons or new lines.
 * @param {"auto"|"bytes"|"code"} [readAs="auto"] - Read the numbers as bytes, as Unicode code points, or as bytes
 *   unless one is over 255.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If a value isn't a whole number, is beyond the Unicode range, or is over 255 when read as bytes.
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
    return readAs !== "code" && numbers.every((n) => n <= 255)
        ? Uint8Array.from(numbers)
        : new TextEncoder().encode(numbers.map((n) => String.fromCodePoint(n)).join(""));
}

/**
 * Decimal to String: the text of the bytes decimalToBytes reads (see bytesToString).
 * @param {string} string - The input string containing space-separated decimal values.
 * @returns {string} - The decoded string.
 * @throws {Error} - If a value isn't a whole number, or is beyond the Unicode range.
 */
export function decimalToString(string) {
    return bytesToString(decimalToBytes(string));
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
    const chunks = [];
    for (let i = 0; i < characters.length; i += chunkSize) {
        chunks.push(characters.slice(i, i + chunkSize).join(""));
    }

    return [...new Set(chunks)];
}

/**
 * Simple and efficient method of returning frequency counts of each unique grouping of the same characters in an array
 * If a delimiter is present, removes those characters from the string before processing. Characters are counted as they are seen (see graphemes).
 * Based on code from this stackoverflow post
 * https://stackoverflow.com/a/66002712/3172872
 *
 * @param {string} string - The input string to be split and analyzed.
 * @param {number} chunkSize - The number of characters in each substring segment.
 * @param {string} [delimiter] - The delimiter used to separate characters in the input string (optional).
 * @returns {Object} An object containing substrings as keys and their frequencies as values.
 *
 * @example
 * // Input: "he:ll:oh:el:lo", 2, ":"
 * // Output: { he: 1, ll: 1, oh: 1, el: 1, lo: 1 }
 */
export function countArrayFreq(string, chunkSize = 1, delimiter) {
    // Remove the delimiter from the string if it is present
    if (delimiter) {
        string = string.split(delimiter).join("");
    }

    // Split the string into substrings of the specified chunk size
    const characters = graphemes(string);
    let split = [];
    for (let i = 0; i <= characters.length - chunkSize; i += chunkSize) {
        const chunk = characters.slice(i, i + chunkSize);
        // Check if all characters in the chunk are the same
        if (chunk.every(char => char === chunk[0])) {
            split.push(chunk.join(""));
        }
    }

    // Count the frequencies of the substrings
    return split.reduce((counts, curr) => {
        counts[curr] = (counts[curr] || 0) + 1;
        return counts;
    }, {});
}
