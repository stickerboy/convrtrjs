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
 * Reverses each character's bits and swaps 0s and 1s, as the Binary page's settings say. Both undo themselves, so the
 * same call reads and writes.
 *
 * @param {string} group - One character's bits.
 * @param {{backwards?: boolean, swap?: boolean}} options - Whether to reverse the bits, and whether to swap 0 and 1.
 * @returns {string} - The bits, changed.
 */
function adjustBits(group, { backwards = false, swap = false }) {
    const ordered = backwards ? [...group].reverse().join("") : group;
    return swap ? ordered.replace(/[01]/g, (bit) => (bit === "0" ? "1" : "0")) : ordered;
}

/**
 * Reads binary as bytes, 8 bits at a time (or 7), ignoring everything else and listing what it ignored, apart from
 * spaces and new lines: separators such as commas, 0b prefixes, or characters hidden in it on purpose. 0b at the start
 * of a group is read as a prefix, unless only reading its 0 as a bit gives whole characters.
 *
 * @param {string} string - The binary string to read.
 * @param {{bits?: number, backwards?: boolean, swap?: boolean}} [options] - Bits per character (8, or 7 for the
 *   original ASCII), whether each character's bits are written backwards, and whether 0 and 1 are swapped.
 * @returns {{bytes: Uint8Array, other: string[]}} - The bytes, and each item ignored, in order (a 0b prefix is one).
 * @throws {Error} - If there's text but no 0s or 1s, or the number of bits isn't a multiple of the bits per character.
 *
 * @example
 * // Input: "0b01001000, 0b01101001"
 * // Output: { bytes: [72, 105], other: ["0b", ",", "0b"] }
 */
export function readBinary(string, { bits: size = 8, backwards = false, swap = false } = {}) {
    /**
     * Whether binary read as bits comes to whole characters, at the chosen number of bits each.
     *
     * @param {{bits: Uint8Array}} split - The bits, from scanBinary.
     * @returns {boolean} Whether the count divides evenly.
     */
    const whole = (split) => split.bits.length % size === 0;
    let split = toolkit.scanBinary(string, true);
    if (!whole(split)) {
        const plain = toolkit.scanBinary(string, false);
        split = whole(plain) ? plain : split;
    }
    const { bits, other } = split;
    if (bits.length === 0 && other.length > 0) {
        throw new Error("There's no binary here: use 0 and 1");
    }
    if (!whole(split)) {
        throw new Error(`Not a valid Binary string, ${bits.length} bits isn't divisible by ${size}`);
    }
    // Each character's bits, read in the order the settings say, swapped if they say so
    const flip = swap ? 1 : 0;
    const bytes = new Uint8Array(bits.length / size);
    for (let byte = 0, start = 0; byte < bytes.length; byte++, start += size) {
        let value = 0;
        for (let k = 0; k < size; k++) {
            value = (value << 1) | (bits[start + (backwards ? size - 1 - k : k)] ^ flip);
        }
        bytes[byte] = value;
    }
    return { bytes, other };
}

/**
 * Writes bytes as binary, with the Binary page's settings.
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @param {{bits?: number, backwards?: boolean, swap?: boolean, spaces?: boolean}} [options] - Bits per character (8, or
 *   7 for the original ASCII), whether each character's bits are written backwards, whether 0 and 1 are swapped, and
 *   whether characters are separated by spaces.
 * @returns {string} - The binary.
 * @throws {Error} - With 7 bits, if a byte is over 127, as 7 bits can't hold it.
 *
 * @example
 * // Input: [72, 105], { bits: 7 }
 * // Output: "1001000 1101001"
 */
export function writeBinary(bytes, { bits: size = 8, backwards = false, swap = false, spaces = true } = {}) {
    const values = Array.from(bytes);
    if (size === 7 && values.some((byte) => byte > 127)) {
        throw new Error("7 bits only holds characters up to 127, such as plain English letters: use 8 bits for this text");
    }
    // Each byte's binary with these settings, worked out once, so long data is written a byte at a time
    const table = Array.from({ length: 256 }, (_, byte) => adjustBits(byte.toString(2).padStart(size, "0"), { backwards, swap }));
    return values.map((byte) => table[byte]).join(spaces ? " " : "");
}

/**
 * Reads binary as bytes, as readBinary does, without the list of what it ignored.
 *
 * @param {string} string - The binary string to read.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If there's text but no 0s or 1s, or the number of bits isn't a multiple of 8.
 */
export function binaryToBytes(string) {
    return readBinary(string).bytes;
}

/**
 * Converts a binary string to text. The bits are read 8 at a time, ignoring anything else (see readBinary), and
 * decoded as UTF-8, or one character per byte if they aren't valid UTF-8.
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
 * Reads hex as bytes, ignoring anything that isn't a hex digit or a separator, and listing what it ignored. An ignored
 * character is taken out rather than splitting the byte it's in, so "4g8" reads as 48, as letters can be hidden in hex
 * on purpose.
 *
 * @param {string} string - The hex.
 * @returns {{bytes: Uint8Array, other: string[]}} - The bytes, and each character ignored, in order.
 * @throws {Error} - If there's text but no hex digits.
 *
 * @example
 * // Input: "48 h69!"
 * // Output: { bytes: [72, 105], other: ["h", "!"] }
 */
export function readHex(string) {
    const read = toolkit.scanHex(string);
    if (read.bytes.length === 0 && string.trim() !== "") {
        throw new Error("There's no hex here: use 0-9 and a-f");
    }
    return read;
}

// Anything that isn't in either Base64 alphabet, padding or a space
const NOT_BASE64 = /[^A-Za-z0-9+/=_\s-]/gu;

// Where one piece of Base64 ends with padding and another starts, as = only belongs at the end
const BETWEEN_PIECES = /(?<==)(?=[^=])/;

/**
 * Reads Base64 as bytes, ignoring anything outside its alphabets, and listing what it ignored. Spaces and new lines
 * are left out without being listed, as long Base64 is often broken into lines. Padding (=) partway through means
 * pieces of Base64 have been joined together, so each piece is read on its own and their bytes joined.
 *
 * @param {string} string - The Base64.
 * @returns {{bytes: Uint8Array, other: string[], pieces: number}} - The bytes, each character ignored, in order, and
 *   how many pieces of Base64 there were (1 unless some were joined together).
 * @throws {Error} - If there's text but no Base64 characters, or what's left isn't valid Base64.
 *
 * @example
 * // Input: "SGk*=" and "SGk=SGk="
 * // Output: { bytes: [72, 105], other: ["*"], pieces: 1 } and { bytes: [72, 105, 72, 105], other: [], pieces: 2 }
 */
export function readBase64(string) {
    const other = string.match(NOT_BASE64) ?? [];
    const base64 = (other.length ? string.replace(NOT_BASE64, "") : string).replace(/\s/g, "");
    if (other.length && !/[A-Za-z0-9+/_-]/.test(base64)) {
        throw new Error("There's no Base64 here: use A-Z, a-z, 0-9, + and /");
    }
    const pieces = base64.split(BETWEEN_PIECES);
    if (pieces.length === 1) {
        return { bytes: base64ToBytes(base64), other, pieces: 1 };
    }
    const read = pieces.map(base64ToBytes);
    const bytes = new Uint8Array(read.reduce((total, piece) => total + piece.length, 0));
    let offset = 0;
    for (const piece of read) {
        bytes.set(piece, offset);
        offset += piece.length;
    }
    return { bytes, other, pieces: pieces.length };
}

/**
 * Says that Base64 was read as pieces joined together, for the line under a result.
 *
 * @param {number} pieces - How many pieces readBase64 found.
 * @returns {string} The note, or "" for a single piece.
 */
export function base64PiecesNote(pieces) {
    return pieces > 1 ? `Read as ${pieces.toLocaleString()} pieces of Base64 joined together` : "";
}

/**
 * Reads decimal as bytes, as decimalToBytes does, ignoring anything that isn't a digit or a separator (spaces, new
 * lines, commas and semicolons), and listing what it ignored. An ignored character separates the numbers either side
 * of it, so "72-105" reads as 72 and 105.
 *
 * @param {string} string - The decimal.
 * @param {"auto"|"bytes"|"code"} [readAs="auto"] - Read the numbers as bytes, as Unicode code points, or as bytes
 *   unless one is over 255.
 * @returns {{bytes: Uint8Array, other: string[]}} - The bytes, and each character ignored, in order.
 * @throws {Error} - If there's text but no numbers, or a number is too big (see decimalToBytes).
 *
 * @example
 * // Input: "72-105."
 * // Output: { bytes: [72, 105], other: ["-", "."] }
 */
export function readDecimal(string, readAs = "auto") {
    const other = [];
    const decimal = string.replace(/[^0-9\s,;]/gu, (item) => {
        other.push(item);
        return " ";
    });
    if (other.length && !/[0-9]/.test(decimal)) {
        throw new Error("There's no decimal here: use whole numbers");
    }
    return { bytes: toolkit.decimalToBytes(decimal, readAs), other };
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

/**
 * Writes bytes as Base64, with the Base64 page's settings.
 *
 * @param {Uint8Array|number[]} bytes - The byte values, 0 to 255.
 * @param {{urlSafe?: boolean, padding?: boolean, lineLength?: number}} [options] - Whether to use - and _ in place of +
 *   and / (the URL-safe alphabet), whether to pad the end with =, and how long each line is (0 for one line; email uses
 *   76).
 * @returns {string} - The Base64.
 *
 * @example
 * // Input: [251, 255], { urlSafe: true, padding: false }
 * // Output: "-_8"
 */
export function writeBase64(bytes, { urlSafe = false, padding = true, lineLength = 0 } = {}) {
    let base64 = toolkit.bytesToBase64(Uint8Array.from(bytes));
    if (urlSafe) {
        base64 = base64.replace(/\+/g, "-").replace(/\//g, "_");
    }
    if (!padding) {
        base64 = base64.replace(/=+$/, "");
    }
    return lineLength > 0 ? (base64.match(new RegExp(`.{1,${lineLength}}`, "g")) ?? []).join("\n") : base64;
}

/**
 * Writes bytes as hex, with the Hexadecimal page's settings.
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @param {{delimiter?: string, upper?: boolean}} [options] - What goes between bytes (as toolkit.joinHex takes it, so
 *   0x and \\x go before each), and whether the letters are upper case.
 * @returns {string} - The hex, such as "48 6F" or "0x48, 0x6f".
 */
export function writeHex(bytes, { delimiter = " ", upper = false } = {}) {
    const pairs = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return toolkit.joinHex(upper ? pairs.map((pair) => pair.toUpperCase()) : pairs, delimiter);
}

/**
 * Writes bytes as decimal, with the Decimal page's settings.
 *
 * @param {Uint8Array|number[]} bytes - The byte values, 0 to 255.
 * @param {{as?: "bytes"|"code", separator?: string, pad?: boolean}} [options] - A number for each byte, or for each
 *   character's Unicode code point (of the bytes read as text); what goes between the numbers; and whether each is
 *   written with at least 3 digits (072).
 * @returns {string} - The numbers.
 *
 * @example
 * // Input: [72, 105], { separator: ", ", pad: true }
 * // Output: "072, 105"
 */
export function writeDecimal(bytes, { as = "bytes", separator = " ", pad = false } = {}) {
    const numbers = as === "code"
        ? Array.from(toolkit.bytesToString(Uint8Array.from(bytes)), (character) => character.codePointAt(0))
        : Array.from(bytes);
    return numbers.map((number) => (pad ? String(number).padStart(3, "0") : String(number))).join(separator);
}

// Shown for a Morse code or a character with no equivalent, so it isn't lost without a sign
const UNKNOWN = "\uFFFD";

/**
 * Checks the symbols a puzzle uses in place of dots and dashes, such as "dit" and "dah".
 *
 * @param {{dot?: string, dash?: string}} symbols - The symbols.
 * @returns {{dot: string, dash: string}} - The symbols, with . and - for any not given.
 * @throws {Error} - If they're the same, or have spaces or / in them, which separate letters and words.
 */
function morseSymbols({ dot = ".", dash = "-" }) {
    const marks = { dot: dot === "" ? "." : dot, dash: dash === "" ? "-" : dash };
    if (marks.dot === marks.dash) {
        throw new Error("The dot and dash need different symbols");
    }
    if (/[\s/]/.test(marks.dot + marks.dash)) {
        throw new Error("The dot and dash symbols can't have spaces or / in them, as those separate letters and words");
    }
    return marks;
}

/**
 * Turns a puzzle's own dot and dash symbols into . and -, the longest first, so "dah" isn't read as "d" and "ah".
 *
 * @param {string} string - The Morse, in the puzzle's symbols.
 * @param {{dot: string, dash: string}} marks - The symbols.
 * @returns {string} - The Morse, in dots and dashes.
 */
function fromSymbols(string, { dot, dash }) {
    if (dot === "." && dash === "-") {
        return string;
    }
    /**
     * Escapes a symbol for a regular expression, so any characters can be a dot or dash.
     *
     * @param {string} symbol - The symbol.
     * @returns {string} It, with regular expression characters escaped.
     */
    const escape = (symbol) => symbol.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const pattern = new RegExp([dot, dash].sort((a, b) => b.length - a.length).map(escape).join("|"), "g");
    return string.replace(pattern, (symbol) => (symbol === dot ? "." : "-"));
}

/**
 * Writes dots and dashes as a puzzle's own symbols.
 *
 * @param {string} morse - The Morse, in dots and dashes.
 * @param {{dot: string, dash: string}} marks - The symbols.
 * @returns {string} - The Morse, in the symbols.
 */
const toSymbols = (morse, { dot, dash }) => morse.replace(/[.-]/g, (mark) => (mark === "." ? dot : dash));

/**
 * Converts Morse code to string. Spaces and new lines separate letters and / separates words, with or without spaces
 * around it. A code that isn't in Morse shows as the replacement character (U+FFFD).
 *
 * @param {string} string - The Morse code string to convert.
 * @param {{dot?: string, dash?: string, wordGap?: "slash"|"spaces"}} [options] - Symbols used in place of . and -,
 *   such as "dit" and "dah", and whether words are also separated by two or more spaces (written as seven), as well as /.
 * @returns {string} - The resulting plain text string.
 * @throws {Error} - If the input has anything other than dots, dashes, / and spaces (or the replacement character).
 */
export function morseToString(string, { dot, dash, wordGap = "slash" } = {}) {
    const marks = morseSymbols({ dot, dash });
    let morse = fromSymbols(string, marks);
    if (wordGap === "spaces") {
        morse = morse.replace(/ {2,}/g, " / ");
    }
    if (!/^[\s./\uFFFD-]*$/.test(morse)) {
        throw new Error(marks.dot === "."
            ? "Morse code contains invalid characters: use dots, dashes, spaces and / only"
            : `Morse code contains invalid characters: use ${marks.dot}, ${marks.dash}, spaces and / only`);
    }

    return morse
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
 * @param {{dot?: string, dash?: string, wordGap?: "slash"|"spaces"}} [options] - Symbols to write in place of . and -,
 *   such as "dit" and "dah", and whether words are separated by / or by seven spaces.
 * @returns {string} - The Morse code representation of the input string.
 *
 * @example
 * // Input: "hello world"
 * // Output: ".... . .-.. .-.. --- / .-- --- .-. .-.. -.."
 */
export function stringToMorse(string, { dot, dash, wordGap = "slash" } = {}) {
    const marks = morseSymbols({ dot, dash });
    const morse = string
        .toUpperCase()
        .split(/\r\n|\s/)
        .map((word) => toolkit.graphemes(word.normalize("NFC"))
            .map((character) => toolkit.textMorseDict[character] ?? UNKNOWN)
            .join(" ")
        )
        .join(" / ")
        .replace(/ {2,}/g, " ")
        .trim();
    return toSymbols(wordGap === "spaces" ? morse.replace(/ \/ /g, "       ") : morse, marks);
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
 * // Input: "Hi" (bytes 01001000 01101001)
 * // Output: ".-..-....--.-..-"
 * // Input: "Hi", "flipped"
 * // Output: "-.--.----..-.--."
 */
export function stringToMorsenary(string, morsenarySetting = "default") {
    return bytesToMorsenary(new TextEncoder().encode(string), morsenarySetting);
}

/**
 * Writes bytes as Morsenary code (binary-based Morse code)
 *
 * @param {Iterable<number>} bytes - The byte values, 0 to 255.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @param {{dot?: string, dash?: string}} [symbols] - Symbols to write in place of . and -.
 * @returns {string} - The Morsenary code.
 */
export function bytesToMorsenary(bytes, morsenarySetting = "default", symbols = {}) {
    const marks = morseSymbols(symbols);
    const [zero, one] = morsenarySetting === "default" ? [marks.dot, marks.dash] : [marks.dash, marks.dot];
    // Each byte's Morsenary is worked out once, so long text is written a byte at a time, not a bit at a time
    const table = Array.from({ length: 256 }, (_, byte) => byte.toString(2).padStart(8, "0").replace(/[01]/g, (bit) => (bit === "0" ? zero : one)));
    return Array.from(bytes, (byte) => table[byte]).join("");
}

/**
 * Converts Morsenary code (binary-based Morse code) back to a string
 *
 * @param {string} string - The Morsenary code to be converted.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @param {{dot?: string, dash?: string}} [symbols] - Symbols used in place of . and -.
 * @returns {string} - The original plaintext string.
 *
 * @throws {Error} - If the input contains invalid characters.
 *
 * @example
 * // Input: ".-..-....--.-..-" with default setting
 * // Output: "Hi"
 */
export function morsenaryToString(string, morsenarySetting = "default", symbols = {}) {
    return toolkit.bytesToString(morsenaryToBytes(string, morsenarySetting, symbols));
}

/**
 * Reads Morsenary code (binary-based Morse code) as bytes
 *
 * @param {string} string - The Morsenary code to be read.
 * @param {string} [morsenarySetting="default"] - "default" maps . to 0 and - to 1; any other value ("flipped") swaps them.
 * @param {{dot?: string, dash?: string}} [symbols] - Symbols used in place of . and -.
 * @returns {Uint8Array} - The bytes.
 * @throws {Error} - If the input contains invalid characters, no dots or dashes, or isn't a whole number of bytes.
 */
export function morsenaryToBytes(string, morsenarySetting = "default", symbols = {}) {
    const marks = morseSymbols(symbols);
    const morse = fromSymbols(string, marks);
    if (!/^[\s./-]*$/.test(morse) || (morse.trim() !== "" && !/[.-]/.test(morse))) {
        throw new Error(marks.dot === "."
            ? "Morsenary contains invalid characters: use dots and dashes only, with or without spaces"
            : `Morsenary contains invalid characters: use ${marks.dot} and ${marks.dash} only, with or without spaces`);
    }

    // Each dot and dash is a bit, read straight into the bytes; the spaces and / between them are left out
    const DOT = 46;
    const DASH = 45;
    const one = morsenarySetting === "default" ? DASH : DOT;
    let bits = 0;
    for (let i = 0; i < morse.length; i++) {
        const code = morse.charCodeAt(i);
        if (code === DOT || code === DASH) {
            bits++;
        }
    }
    if (bits % 8 !== 0) {
        throw new Error(`Not a valid Binary string, ${bits} bits isn't divisible by 8`);
    }
    const bytes = new Uint8Array(bits / 8);
    let bit = 0;
    for (let i = 0; i < morse.length; i++) {
        const code = morse.charCodeAt(i);
        if (code === DOT || code === DASH) {
            bytes[bit >> 3] = (bytes[bit >> 3] << 1) | (code === one ? 1 : 0);
            bit++;
        }
    }
    return bytes;
}

// Text a person could read: letters, numbers, punctuation, symbols and spaces, but not control characters or the
// replacement character that bytes which aren't UTF-8 decode to
const READABLE = /[\p{L}\p{M}\p{N}\p{P}\p{S}\p{Zs}\n\r\t]/gu;
/**
 * Whether text reads as text: at least 3 characters, 90% of them readable (see READABLE).
 *
 * @param {string} text - The decoded text.
 * @returns {boolean} Whether it looks like text.
 */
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
    /**
     * Whether decoding the input one way gives readable text.
     *
     * @param {(text: string) => string} decode - The decoder, which may throw.
     * @returns {boolean} Whether it decoded to readable text.
     */
    const decodes = (decode) => {
        try {
            return isReadable(decode(trimmed));
        } catch {
            return false;
        }
    };
    /**
     * Bytes as UTF-8 only: the tools fall back to one character per byte, which reads as accented letters, so
     * that fallback would count as readable when it isn't.
     *
     * @param {number[]} bytes - The bytes.
     * @returns {string} The text.
     * @throws {TypeError} If the bytes aren't valid UTF-8.
     */
    const utf8 = (bytes) => new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array(bytes));
    /**
     * Binary as bytes, 8 digits at a time, with anything but 0 and 1 left out.
     *
     * @param {string} binary - The binary.
     * @returns {number[]} The bytes.
     */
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
