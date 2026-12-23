import { describe, it } from "node:test";
import assert from "node:assert/strict";
import * as toolkit from "../../assets/js/lib/toolkit.js";
import * as strings from "../../assets/js/lib/strings.js";
import * as convrtrs from "../../assets/js/lib/text/convrtrs.js";
import { flipText, flipCharacters } from "../../assets/js/lib/text/flip.js";
import * as replace from "../../assets/js/lib/text/replace.js";
import rot from "../../assets/js/lib/ciphers/rot.js";
import { stringStats, characterFrequencies, textStats } from "../../assets/js/lib/text/frequencies.js";

// Text to and from each format through bytes, as the tools do it
const encode = (text) => new TextEncoder().encode(text);
const stringToBinary = (text) => toolkit.bytesToBinary(encode(text));
const stringToHex = (text, delimiter) => toolkit.bytesToHex(encode(text), delimiter);
const hexToString = (hex) => toolkit.bytesToString(toolkit.hexToBytes(hex));
const stringToBase64 = (text) => toolkit.bytesToBase64(encode(text));
const stringToDecimal = (text) => toolkit.bytesToDecimal(encode(text));
const decimalToString = (decimal) => toolkit.bytesToString(toolkit.decimalToBytes(decimal));

describe("binary", () => {
    it("encodes text as space-separated bytes", () => {
        assert.equal(stringToBinary("Hi"), "01001000 01101001");
    });
    it("decodes back", () => {
        assert.equal(convrtrs.binaryToString("01001000 01101001"), "Hi");
    });
    it("rejects input that isn't whole bytes", () => {
        assert.throws(() => convrtrs.binaryToString("0100100"), /divisible by 8/);
    });
    it("round-trips non-ASCII text", () => {
        assert.equal(convrtrs.binaryToString(stringToBinary("Café ✓ 😀")), "Café ✓ 😀");
    });
    it("reads bits however they're spaced", () => {
        assert.equal(convrtrs.binaryToString("0100100001101001"), "Hi");
        assert.equal(convrtrs.binaryToString("01001000\n01101001"), "Hi");
        assert.equal(convrtrs.binaryToString("01001000, 01101001"), "Hi");
        assert.equal(convrtrs.binaryToString(""), "");
    });
    it("falls back to one character per byte when the bytes aren't UTF-8", () => {
        assert.equal(convrtrs.binaryToString("11101001"), "é"); // 0xE9 on its own is Latin-1 é
    });
    it("handles large input", () => {
        const text = "Hello, World! ".repeat(20000);
        assert.equal(convrtrs.binaryToString(stringToBinary(text)), text);
    });
});

describe("bytesToString", () => {
    it("decodes UTF-8, falling back to Latin-1", () => {
        assert.equal(toolkit.bytesToString([0x48, 0xC3, 0xA9]), "Hé");
        assert.equal(toolkit.bytesToString([0x48, 0xE9]), "Hé");
        assert.equal(toolkit.bytesToString([]), "");
    });
});

describe("hex", () => {
    it("encodes with each delimiter", () => {
        assert.equal(stringToHex("Hi", " "), "48 69");
        assert.equal(stringToHex("Hi", ""), "4869");
        assert.equal(stringToHex("Hi", "-"), "48-69");
        assert.equal(stringToHex("Hi", "0x"), "0x480x69");
        assert.equal(stringToHex("Hi", "\\x"), "\\x48\\x69");
        assert.equal(stringToHex("Hi", "%"), "%48%69");
    });
    it("decodes whichever delimiter the hex uses", () => {
        for (const hex of ["48 69", "4869", "48-69", "48:69", "48,69", "48;69", "0x480x69", "\\x48\\x69", "%48%69", "0x48, 0x69", "48\n69"]) {
            assert.equal(hexToString(hex), "Hi", hex);
        }
    });
    it("decodes what it encodes, with every delimiter", () => {
        for (const d of [" ", "-", ":", ",", "\\x", "0x", "0x, ", "%", ""]) {
            assert.equal(hexToString(stringToHex("Hello", d)), "Hello", d);
        }
    });
    it("ignores surrounding whitespace", () => {
        assert.equal(hexToString(" 4869\n"), "Hi");
    });
    it("falls back to one character per byte when the bytes aren't UTF-8", () => {
        assert.equal(hexToString("48 e9"), "Hé");
    });
    it("round-trips non-ASCII text (UTF-8)", () => {
        assert.equal(hexToString(stringToHex("Café ✓", " ")), "Café ✓");
    });
    it("rejects invalid hex", () => {
        assert.throws(() => hexToString("4G 69"), /invalid characters/);
    });
});

describe("base64", () => {
    it("encodes and decodes", () => {
        assert.equal(stringToBase64("Hello World"), "SGVsbG8gV29ybGQ=");
        assert.equal(convrtrs.base64ToString("SGVsbG8gV29ybGQ="), "Hello World");
    });
    it("handles non-ASCII text (UTF-8)", () => {
        assert.equal(stringToBase64("✓"), "4pyT");
        assert.equal(convrtrs.base64ToString("4pyT"), "✓");
    });
    it("rejects invalid Base64", () => {
        assert.throws(() => convrtrs.base64ToString("not base64!"), /Not a valid Base64/);
    });
});

describe("bytes that aren't text", () => {
    const png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
    const all = Array.from({ length: 256 }, (_, i) => i);
    it("decode to the same bytes from every format that writes them", () => {
        for (const bytes of [png, all, [0xEF, 0xBB, 0xBF, 0x41], []]) {
            assert.deepEqual([...convrtrs.binaryToBytes(toolkit.bytesToBinary(bytes))], bytes);
            assert.deepEqual([...convrtrs.base64ToBytes(toolkit.bytesToBase64(bytes))], bytes);
            assert.deepEqual([...toolkit.decimalToBytes(toolkit.bytesToDecimal(bytes))], bytes);
            assert.deepEqual([...convrtrs.morsenaryToBytes(convrtrs.bytesToMorsenary(bytes))], bytes);
            assert.deepEqual([...convrtrs.morsenaryToBytes(convrtrs.bytesToMorsenary(bytes, "flipped"), "flipped")], bytes);
        }
        assert.deepEqual(toolkit.hexToBytes(toolkit.bytesToHex(all, " ")), all);
    });
    it("show as one character per byte in Base64's text, as in the other formats", () => {
        assert.equal(convrtrs.base64ToString("iVBORw=="), "\u0089PNG");
    });
    it("are told apart from text", () => {
        assert.equal(toolkit.isUtf8(png), false);
        assert.equal(toolkit.isUtf8(new TextEncoder().encode("Café 😀")), true);
    });
    it("aren't guessed as Base64", () => {
        assert.equal(convrtrs.guessEncoding("6enp6enp"), null);
    });
});

describe("decimal", () => {
    it("encodes and decodes ASCII", () => {
        assert.equal(stringToDecimal("Hi"), "72 105");
        assert.equal(decimalToString("72 105"), "Hi");
    });
    it("round-trips non-ASCII text", () => {
        assert.equal(decimalToString(stringToDecimal("Café ✓ 😀")), "Café ✓ 😀");
    });
    it("encodes one number per UTF-8 byte, like binary and hex", () => {
        assert.equal(stringToDecimal("Hé"), "72 195 169");
    });
    it("decodes Latin-1 bytes and Unicode code points", () => {
        assert.equal(decimalToString("233"), "é");
        assert.equal(decimalToString("8364 49 48"), "€10");
        assert.equal(decimalToString("128512"), "😀");
        assert.equal(decimalToString("  72   105 "), "Hi");
        assert.equal(decimalToString(""), "");
    });
    it("rejects values that aren't whole numbers in the Unicode range", () => {
        assert.throws(() => decimalToString("72 abc"), /invalid values/);
        assert.throws(() => decimalToString("72.5"), /invalid values/);
        assert.throws(() => decimalToString("1114112"), /invalid values/);
    });
});

describe("morse", () => {
    it("encodes letters, numbers and words", () => {
        assert.equal(convrtrs.stringToMorse("SOS"), "... --- ...");
        assert.equal(convrtrs.stringToMorse("Hello World"), ".... . .-.. .-.. --- / .-- --- .-. .-.. -..");
        assert.equal(convrtrs.stringToMorse("73"), "--... ...--");
    });
    it("decodes (to uppercase)", () => {
        assert.equal(convrtrs.morseToString(".... . .-.. .-.. --- / .-- --- .-. .-.. -.."), "HELLO WORLD");
    });
    it("rejects invalid characters", () => {
        assert.throws(() => convrtrs.morseToString("..x"), /invalid characters/);
    });
});

describe("what Convrtrs accepts", () => {
    it("reads Morse over several lines, and with or without spaces around /", () => {
        assert.equal(convrtrs.morseToString("... ---\n...  ---\t..."), "SOSOS");
        for (const morse of [".../---", "... /---", " ... / --- "]) {
            assert.equal(convrtrs.morseToString(morse), "S O");
        }
    });
    it("shows and counts what Morse doesn't have, both ways", () => {
        assert.equal(convrtrs.morseToString(".... ........ .."), "H\uFFFDI");
        assert.equal(convrtrs.stringToMorse("a#👍🏽b"), ".- \uFFFD \uFFFD -...");
        assert.equal(convrtrs.morseToString(convrtrs.stringToMorse("a#b")), "A\uFFFDB");
        assert.equal(convrtrs.countUnknownMorse(convrtrs.stringToMorse("a#👍🏽b")), 2);
        assert.equal(convrtrs.countUnknownMorse("... ---"), 0);
    });
    it("keeps lines apart in Morse, and has quotes and é", () => {
        assert.equal(convrtrs.stringToMorse("a\nb"), ".- / -...");
        assert.equal(convrtrs.morseToString(convrtrs.stringToMorse("\"It's\" café")), "\"IT'S\" CAFÉ");
        assert.equal(convrtrs.stringToMorse("e\u0301"), "..-..");
        assert.equal(convrtrs.morseToString(convrtrs.stringToMorse("a  b")), "A  B");
    });
    it("reads binary with other characters in it, and lists them in order", () => {
        assert.deepEqual(convrtrs.readBinary("0b01001000, 0b01101001"), { bytes: Uint8Array.from([72, 105]), other: ["0b", ",", "0b"] });
        assert.deepEqual(convrtrs.readBinary("0100s1000 01e101001").other, ["s", "e"]);
        assert.equal(convrtrs.binaryToString("0100_1000|0110-1001"), "Hi");
        assert.deepEqual(convrtrs.readBinary("01001000\n 01101001").other, []);
        assert.deepEqual(convrtrs.readBinary(""), { bytes: new Uint8Array(), other: [] });
    });
    it("reads 0b as a 0 and a b when that's what gives whole bytes", () => {
        assert.deepEqual(convrtrs.readBinary("0b1001000"), { bytes: Uint8Array.from([72]), other: ["b"] });
    });
    it("reads and writes 7-bit, backwards and swapped binary", () => {
        const hi = Uint8Array.from([72, 105]);
        for (const options of [{ bits: 7 }, { backwards: true }, { swap: true }, { bits: 7, backwards: true, swap: true }, { spaces: false }]) {
            assert.deepEqual(convrtrs.readBinary(convrtrs.writeBinary(hi, options), options).bytes, hi, JSON.stringify(options));
        }
        assert.equal(convrtrs.writeBinary(hi, { bits: 7 }), "1001000 1101001");
        assert.equal(convrtrs.writeBinary([1], { backwards: true }), "10000000");
        assert.equal(convrtrs.writeBinary([1], { swap: true, spaces: false }), "11111110");
        assert.equal(convrtrs.writeBinary(hi), toolkit.bytesToBinary(hi));
        assert.throws(() => convrtrs.writeBinary([233], { bits: 7 }), /up to 127/);
        assert.throws(() => convrtrs.readBinary("01001000", { bits: 7 }), /divisible by 7/);
    });
    it("writes Base64, hex and decimal with the format pages' settings", () => {
        assert.equal(convrtrs.writeBase64([251, 255], { urlSafe: true, padding: false }), "-_8");
        assert.equal(convrtrs.writeBase64(new TextEncoder().encode("a".repeat(60)), { lineLength: 76 }).split("\n")[0].length, 76);
        assert.equal(convrtrs.writeBase64([72, 105]), "SGk=");
        assert.equal(convrtrs.writeHex([72, 111], { upper: true }), "48 6F");
        assert.equal(convrtrs.writeHex([72, 111], { delimiter: "0x, ", upper: true }), "0x48, 0x6F");
        assert.equal(convrtrs.writeDecimal([72, 105], { separator: ", ", pad: true }), "072, 105");
        assert.equal(convrtrs.writeDecimal(new TextEncoder().encode("€1"), { as: "code" }), "8364 49");
        assert.equal(toolkit.bytesToString(toolkit.decimalToBytes("72 105", "code")), "Hi");
        assert.equal(toolkit.bytesToString(toolkit.decimalToBytes("233", "code")), "é");
        assert.equal(toolkit.bytesToString(toolkit.decimalToBytes("233", "bytes")), "é");
        assert.throws(() => toolkit.decimalToBytes("8364", "bytes"), /up to 255/);
    });
    it("reads a UTF-16 pair's halves as one character, and refuses a half on its own", () => {
        assert.equal(decimalToString("55357 56832"), "😀");
        assert.equal(decimalToString("72 55357 56832 105"), "H😀i");
        assert.throws(() => toolkit.decimalToBytes("72 55357 105"), /55357 is half of a UTF-16 pair/);
        assert.throws(() => toolkit.decimalToBytes("56832 55357"), /56832 is half/);
        assert.throws(() => toolkit.decimalToBytes("57343", "code"), /57343 is half/);
    });
    it("reads and writes Morse and Morsenary in other symbols", () => {
        const dit = { dot: "dit", dash: "dah" };
        assert.equal(convrtrs.stringToMorse("SOS", dit), "ditditdit dahdahdah ditditdit");
        assert.equal(convrtrs.morseToString("ditditdit dahdahdah ditditdit", dit), "SOS");
        assert.equal(convrtrs.morseToString("dahd", { dot: "d", dash: "dah" }), "N");
        assert.equal(convrtrs.morseToString(".-", { dot: "-", dash: "." }), "N");
        assert.equal(convrtrs.stringToMorse("HI YOU", { wordGap: "spaces" }), ".... ..       -.-- --- ..-");
        assert.equal(convrtrs.morseToString(".... ..   -.-- --- ..-", { wordGap: "spaces" }), "HI YOU");
        assert.equal(convrtrs.morsenaryToString(convrtrs.bytesToMorsenary([65], "default", { dot: "x", dash: "o" }), "default", { dot: "x", dash: "o" }), "A");
        assert.equal(convrtrs.bytesToMorsenary([65], "default", { dot: "x", dash: "o" }), "xoxxxxxo");
        assert.throws(() => convrtrs.stringToMorse("A", { dot: "x", dash: "x" }), /different symbols/);
        assert.throws(() => convrtrs.morseToString("A", { dot: "d t" }), /spaces or \//);
        assert.throws(() => convrtrs.morseToString("dit q", dit), /use dit, dah/);
    });
    it("rejects text with no binary in it", () => {
        for (const text of ["hello", "2", ", ,"]) {
            assert.throws(() => convrtrs.binaryToBytes(text), /no binary/, text);
        }
        assert.throws(() => convrtrs.binaryToBytes("0100100 x"), /7 bits/);
    });
    it("rejects Morsenary with no dots or dashes", () => {
        assert.throws(() => convrtrs.morsenaryToBytes("/"), /invalid characters/);
        assert.equal(convrtrs.morsenaryToString(""), "");
    });
    it("reads decimal separated by commas, but not hex or exponents", () => {
        assert.equal(decimalToString("72, 105"), "Hi");
        assert.equal(decimalToString("72;105,"), "Hi");
        for (const text of ["0x48", "1e2", "-5", ","]) {
            assert.throws(() => toolkit.decimalToBytes(text), /invalid values/, text);
        }
    });
    it("reads URL-safe Base64", () => {
        assert.equal(convrtrs.base64ToString("8J-YgA"), "😀");
        assert.deepEqual([...convrtrs.base64ToBytes("-_8=")], [0xFB, 0xFF]);
    });
});

describe("readHex, readBase64 and readDecimal", () => {
    it("read clean input with nothing ignored", () => {
        assert.deepEqual(convrtrs.readHex("0x48, 0x69"), { bytes: Uint8Array.from([72, 105]), other: [] });
        assert.deepEqual(convrtrs.readBase64("SGk=\n"), { bytes: Uint8Array.from([72, 105]), other: [], pieces: 1 });
        assert.deepEqual(convrtrs.readDecimal("72, 105"), { bytes: Uint8Array.from([72, 105]), other: [] });
    });
    it("list what they ignore, in order", () => {
        assert.deepEqual(convrtrs.readHex("48 h69!"), { bytes: Uint8Array.from([72, 105]), other: ["h", "!"] });
        assert.deepEqual(convrtrs.readBase64("SG*k=."), { bytes: Uint8Array.from([72, 105]), other: ["*", "."], pieces: 1 });
        assert.deepEqual(convrtrs.readDecimal("72-105."), { bytes: Uint8Array.from([72, 105]), other: ["-", "."] });
    });
    it("take an ignored character out of hex, but split decimal numbers at it", () => {
        assert.deepEqual([...convrtrs.readHex("4g8").bytes], [0x48]);
        assert.deepEqual([...convrtrs.readDecimal("7a2").bytes], [7, 2]);
    });
    it("count an emoji as one character", () => {
        assert.deepEqual(convrtrs.readHex("48😀69").other, ["😀"]);
        assert.deepEqual(convrtrs.readBase64("SGk😀=").other, ["😀"]);
        assert.deepEqual(convrtrs.readDecimal("72😀105").other, ["😀"]);
    });
    it("say so when there's nothing of the format there", () => {
        assert.throws(() => convrtrs.readHex("ghij"), /no hex here/);
        assert.throws(() => convrtrs.readBase64("!?*"), /no Base64 here/);
        assert.throws(() => convrtrs.readDecimal("abc"), /no decimal here/);
    });
    it("still refuse what's left if it isn't valid", () => {
        assert.throws(() => convrtrs.readBase64("S*"), /Not a valid Base64/);
        assert.throws(() => convrtrs.readDecimal("72 x 300", "bytes"), /up to 255/);
    });
    it("read Base64 pieces joined together, each ending in its own padding", () => {
        const read = (base64) => {
            const { bytes, pieces } = convrtrs.readBase64(base64);
            return [toolkit.bytesToString(bytes), pieces];
        };
        assert.deepEqual(read("SGk=SGk="), ["HiHi", 2]);
        assert.deepEqual(read("SGk=\nSGVsbG8h"), ["HiHello!", 2]);
        assert.deepEqual(read("SA==aQ==IQ=="), ["Hi!", 3]);
        assert.deepEqual(read("SGk= SGk= *"), ["HiHi", 2]);
        // Without padding between them, pieces can't be told apart, so they're read as one, as before
        assert.deepEqual(read("SGVsbG8hSGk="), ["Hello!Hi", 1]);
        assert.throws(() => convrtrs.readBase64("SGk=S"), /Not a valid Base64/);
        assert.equal(convrtrs.base64PiecesNote(1), "");
        assert.equal(convrtrs.base64PiecesNote(3), "Read as 3 pieces of Base64 joined together");
    });
    it("read nothing as no bytes", () => {
        assert.deepEqual([...convrtrs.readHex("  ").bytes], []);
        assert.deepEqual([...convrtrs.readDecimal("").bytes], []);
    });
});

describe("morsenary", () => {
    it("writes each bit as . (0) or - (1) by default", () => {
        assert.equal(convrtrs.stringToMorsenary("A"), ".-.....-");
        assert.equal(convrtrs.stringToMorsenary("A", "flipped"), "-.-----.");
    });
    it("round-trips in both settings", () => {
        assert.equal(convrtrs.morsenaryToString(convrtrs.stringToMorsenary("Hi there")), "Hi there");
        assert.equal(convrtrs.morsenaryToString(convrtrs.stringToMorsenary("Hi there", "flipped"), "flipped"), "Hi there");
    });
    it("rejects invalid characters", () => {
        assert.throws(() => convrtrs.morsenaryToString("abc"), /invalid characters/);
    });
    it("leaves out spaces, new lines and / between the bits", () => {
        assert.deepEqual([...convrtrs.morsenaryToBytes(".-.. ...-\n/ .-..-..-")], [65, 73]);
        assert.deepEqual([...convrtrs.morsenaryToBytes("-.-- ---. ", "flipped")], [65]);
    });
    it("rejects bits that don't make whole bytes", () => {
        assert.throws(() => convrtrs.morsenaryToBytes(".-......-"), /9 bits isn't divisible by 8/);
    });
    it("writes and reads every byte, in other symbols too", () => {
        const bytes = Array.from({ length: 256 }, (_, byte) => byte);
        const symbols = { dot: "dit", dash: "dah" };
        assert.deepEqual([...convrtrs.morsenaryToBytes(convrtrs.bytesToMorsenary(bytes, "flipped", symbols), "flipped", symbols)], bytes);
    });
});

describe("rot13 and reverse", () => {
    it("rot13", () => {
        assert.equal(rot("Hello, World!", 13), "Uryyb, Jbeyq!");
        assert.equal(rot(rot("Hello", 13), 13), "Hello");
    });
    it("reverses by character, keeping emoji intact", () => {
        assert.equal(toolkit.reverseString("abc"), "cba");
        assert.equal(toolkit.reverseString("a😀b"), "b😀a");
    });
});

describe("text tools (strings.js)", () => {
    const s = "Hello World 123!";
    it("strips and filters", () => {
        assert.equal(strings.stripSpaces(" a b\tc "), "ab\tc");
        assert.equal(strings.stripSpaces(" a b\tc ", true), "abc");
        assert.equal(strings.numbersOnly(s), "123");
        assert.equal(strings.numbersOnly("1 2 a", true), "1 2 ");
        assert.equal(strings.lettersOnly(s), "HelloWorld");
        assert.equal(strings.lettersOnly(s, true), "Hello World ");
        assert.equal(strings.lettersOnlyCap(s), "HW");
        assert.equal(strings.lettersOnlyLow(s), "elloorld");
        assert.equal(strings.stripSpecialChars(s), "HelloWorld123");
        assert.equal(strings.stripLetters(s), "  123!");
        assert.equal(strings.stripNumbers(s), "Hello World !");
        assert.equal(strings.specialCharsOnly(s), "!");
        assert.equal(strings.specialCharsOnly(s, true), "  !");
    });
    it("changes case", () => {
        assert.equal(strings.uppercase("Hello"), "HELLO");
        assert.equal(strings.lowercase("Hello"), "hello");
    });
    it("maps letters to alphabet positions", () => {
        assert.equal(strings.lettersToNumbers("abc XYZ"), "1 2 3 24 25 26");
    });
    it("URL encodes", () => {
        assert.equal(strings.urlEncode("a b&c=d"), "a+b%26c%3Dd");
        assert.throws(() => strings.urlEncode("a\uD800b"), /half of an emoji/);
    });
    it("URL decodes, reading + as a space", () => {
        assert.equal(strings.urlDecode("a+b%26c%3Dd"), "a b&c=d");
        assert.equal(strings.urlDecode("a%20b%2Bc"), "a b+c");
        assert.equal(strings.urlDecode("caf%C3%A9"), "café");
    });
    it("round-trips URL encoding", () => {
        const text = "a b+c&d=e/f?g é ✓";
        assert.equal(strings.urlDecode(strings.urlEncode(text)), text);
    });
    it("rejects malformed escapes", () => {
        assert.throws(() => strings.urlDecode("100%"), /Not a valid URL-encoded/);
        assert.throws(() => strings.urlDecode("%E9"), /Not a valid URL-encoded/);
    });
    it("detects JSON objects and arrays", () => {
        assert.equal(strings.isLikelyJSON('{"a":1}'), true);
        assert.equal(strings.isLikelyJSON("[1,2]"), true);
        assert.equal(strings.isLikelyJSON("42"), false);
        assert.equal(strings.isLikelyJSON("nope"), false);
    });
});

describe("replace, as plain text", () => {
    it("replaces, optionally ignoring case", () => {
        assert.equal(replace.replaceText("hello", "l", "L", true), "heLLo");
        assert.equal(replace.replaceText("Hello", "h", "J", false), "Jello");
        assert.throws(() => replace.replaceText("Hello", "h", "J", true), /wasn't found/);
    });
    it("matches characters that have a meaning in regex as themselves", () => {
        assert.equal(replace.replaceText("Hi. Bye.", ".", "!", false), "Hi! Bye!");
        assert.equal(replace.replaceText("f(x)", "(", "[", false), "f[x)");
        assert.equal(replace.replaceText("Why?", "?", "!", false), "Why!");
        assert.equal(replace.replaceText("$5 a-b \\ /", "$", "£", false), "£5 a-b \\ /");
        assert.equal(replace.replaceText("a-b/c", "-", "+", false), "a+b/c");
        assert.equal(replace.replaceText("a\\b", "\\", "/", false), "a/b");
    });
    it("puts the replacement in exactly as typed", () => {
        assert.equal(replace.replaceText("cost", "cost", "$&5 $1 $$", false), "$&5 $1 $$");
    });
    it("throws when there's nothing to replace", () => {
        assert.throws(() => replace.replaceText("hello", "z", "y", true), /wasn't found/);
    });
    it("stops a result that would be too long", () => {
        assert.throws(() => replace.replaceText("aaaa", "a", "bbb", false, 10), /over 10 characters/);
        assert.equal(replace.replaceText("aaaa", "a", "bb", false, 8), "bbbbbbbb");
    });
});

describe("replace, with a regex pattern", () => {
    it("replaces with groups, named groups and the whole match", () => {
        assert.equal(replace.replaceRegex("a1b22c", "\\d+", "#", true), "a#b#c");
        assert.equal(replace.replaceRegex("ann@example", "(\\w+)@(\\w+)", "$2: $1", false), "example: ann");
        assert.equal(replace.replaceRegex("ann@example", "(?<user>\\w+)@", "<$<user>>", false), "<ann>example");
        assert.equal(replace.replaceRegex("abc", "b", "[$&|$`|$'|$$]", false), "a[b|a|c|$]c");
    });
    it("follows the built-in rules for references that don't name a group", () => {
        const cases = [
            ["(a)", "$0 $1 $2 $10 $01 $"],
            ["(a)(b)(c)(d)(e)(f)(g)(h)(i)(j)", "$10 $11 $1x $9"],
            ["a", "$<x> $"],
            ["(?<x>a)", "$<x $<y> $<x>"],
        ];
        for (const [pattern, template] of cases) {
            assert.equal(replace.replaceRegex("zabcdefghijz", pattern, template, true), "zabcdefghijz".replace(new RegExp(pattern, "gmu"), template));
        }
    });
    it("matches ^ and $ at each line, and whole Unicode characters", () => {
        assert.equal(replace.replaceRegex("one\ntwo", "^", "> ", false), "> one\n> two");
        assert.equal(replace.replaceRegex("😀", ".", "x", false), "x");
        assert.equal(replace.replaceRegex("héllo Жук", "\\p{L}+", "w", false), "w w");
    });
    it("explains a pattern that isn't valid in plain words", () => {
        assert.throws(() => replace.replaceRegex("f(x)", "(", "[", false), /isn't valid: a \( isn't closed/);
        assert.throws(() => replace.replaceRegex("why?", "?", "!", false), /isn't valid: a \*, \+, \? or \{ has nothing before it/);
    });
    it("throws when nothing matches", () => {
        assert.throws(() => replace.replaceRegex("hello", "z+", "y", true), /Nothing matched/);
    });
    it("stops a pattern that matches empty text before the result grows too long", () => {
        assert.throws(() => replace.replaceRegex("a".repeat(1000), "b*", "x".repeat(100), false, 10_000), /matches empty text/);
        // $` is measured before it's built, so one this size never gets made
        assert.throws(() => replace.replaceRegex("a".repeat(100_000), "a", "$`", false), /would be over/);
    });
    it("makes a regex101 link with only the pattern and replacement", () => {
        const url = new URL(replace.regex101Link("(\\d+)", "$1!", false));
        assert.equal(url.origin, "https://regex101.com");
        assert.deepEqual(Object.fromEntries(url.searchParams), { regex: "(\\d+)", flags: "gimu", flavor: "javascript", subst: "$1!" });
    });
});

describe("unique characters (toolkit)", () => {
    it("finds unique characters", () => {
        assert.deepEqual(toolkit.uniqueArray("hello"), ["h", "e", "l", "o"]);
    });
    it("keeps emoji whole when finding unique characters", () => {
        assert.deepEqual(toolkit.uniqueArray("a😀😀"), ["a", "😀"]);
    });
});

describe("text frequencies (stats)", () => {
    it("counts", () => {
        const s = "Hello World 123!";
        assert.equal(stringStats(s, "word-count"), 3);
        assert.equal(stringStats(s, "char-count"), 16);
        assert.equal(stringStats(s, "char-count-ns"), 14);
        assert.equal(stringStats(s, "letter-count"), 10);
        assert.equal(stringStats(s, "number-count"), 3);
        assert.equal(stringStats(s, "special-count-ns"), 1);
        assert.equal(stringStats(s, "special-count"), 3);
    });
    it("refuses a statistic it doesn't have", () => {
        assert.throws(() => stringStats("abc", "nope"), /Unknown statistic: nope/);
        assert.throws(() => stringStats("abc", "toString"), /Unknown statistic/);
    });
    it("splits words on any spaces, tabs and new lines", () => {
        assert.equal(stringStats("one  two\nthree\tfour ", "word-count"), 4);
        assert.equal(stringStats("", "word-count"), 0);
        assert.equal(stringStats("  \n", "word-count"), 0);
    });
    it("leaves tabs and new lines out of the counts without spaces", () => {
        assert.equal(stringStats("a b\nc\td", "char-count-ns"), 4);
        assert.equal(stringStats("a!\n?", "special-count-ns"), 2);
    });
    it("counts accented letters and other alphabets as letters", () => {
        assert.equal(stringStats("Café Жж", "letter-count"), 6);
        assert.equal(stringStats("Café Жж", "letter-count-caps"), 2);
        assert.equal(stringStats("Café Жж", "letter-count-low"), 4);
        assert.equal(stringStats("Café Жж", "special-count-ns"), 0);
    });
    it("counts an emoji as one character", () => {
        assert.equal(stringStats("a😀", "char-count"), 2);
        assert.equal(stringStats("a😀", "special-count"), 1);
    });
    it("counts each character in the order it first appears", () => {
        assert.deepEqual(characterFrequencies("hello"), [
            { char: "h", count: 1, first: 1 }, { char: "e", count: 1, first: 2 },
            { char: "l", count: 2, first: 3 }, { char: "o", count: 1, first: 5 },
        ]);
        assert.deepEqual(characterFrequencies("😀a😀"), [{ char: "😀", count: 2, first: 1 }, { char: "a", count: 1, first: 2 }]);
        assert.deepEqual(characterFrequencies(""), []);
    });
});

describe("flip", () => {
    it("turns text upside down", () => {
        assert.equal(flipText("hello"), "oꞁꞁǝɥ");
        assert.equal(flipCharacters("Hello!"), "Hǝꞁꞁo¡");
    });
    it("flips capitals, digits and punctuation, each to its own character", () => {
        assert.equal(flipCharacters("BQDPKkRr"), "ᗺΌᗡԀꓘʞᴚɹ");
        assert.equal(flipCharacters("1234567890"), "Ɩ↊↋ᔭϛ9𝘓860");
        assert.equal(flipCharacters(".,?!()[]{}<>_&;\""), "˙'¿¡)(][}{><‾⅋⸵„");
    });
    it("gives the original back when flipped again", () => {
        const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
        assert.equal(flipCharacters(flipCharacters(ascii)), ascii);
        assert.equal(flipText(flipText(ascii)), ascii);
        // Turkish ı isn't a flipped i, so it stays as it is
        assert.equal(flipCharacters("ı"), "ı");
    });
    it("uses no characters that read right to left, which would reorder the text", () => {
        const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
        assert.doesNotMatch(flipCharacters(ascii), /[֐-ࣿיִ-﷿ﹰ-﻿]/u);
    });
});

describe("guessEncoding", () => {
    it("spots text encoded as binary, hex or Base64", () => {
        assert.equal(convrtrs.guessEncoding("01001000 01101001 00100001"), "binary");
        assert.equal(convrtrs.guessEncoding("57 45 53 54"), "hex");
        assert.equal(convrtrs.guessEncoding("0x48, 0x65, 0x6c, 0x6c, 0x6f"), "hex");
        assert.equal(convrtrs.guessEncoding(" SGVsbG8gd29ybGQ= "), "base64");
    });
    it("leaves words, numbers and dates alone, even when they're valid hex or Base64", () => {
        for (const text of ["Make", "cafe", "deadbeef", "ABCD", "abcdefgh", "1234", "2024:03:14 09:26:53", "Hello world", ""]) {
            assert.equal(convrtrs.guessEncoding(text), null, text);
        }
    });
    it("needs the decoded text to be readable", () => {
        assert.equal(convrtrs.guessEncoding("00000000 00000000 00000000"), null);
        assert.equal(convrtrs.guessEncoding("ff fe fd fc"), null);
    });
});

describe("characters as they're seen (graphemes)", () => {
    const thumbs = "👍🏽";
    const flag = "🇬🇧";
    const family = "👨‍👩‍👧";
    const accent = "é";
    it("splits emoji with skin tones, flags, family emoji and separately typed accents as one character each", () => {
        assert.deepEqual(toolkit.graphemes(`a${thumbs}${flag}${family}${accent}`), ["a", thumbs, flag, family, accent]);
        assert.deepEqual(toolkit.graphemes("a\r\nb"), ["a", "\r\n", "b"]);
        assert.deepEqual(toolkit.graphemes("abc"), ["a", "b", "c"]);
    });
    it("counts them the same way, quickly for plain ASCII", () => {
        assert.equal(toolkit.countGraphemes(`a${thumbs}${flag}${family}${accent}`), 5);
        assert.equal(toolkit.countGraphemes("a\r\nb"), 3);
        assert.equal(toolkit.countGraphemes(""), 0);
    });
    it("reverses without breaking them apart", () => {
        assert.equal(toolkit.reverseString(`x${flag}y`), `y${flag}x`);
        assert.equal(toolkit.reverseString(`${accent}x`), `x${accent}`);
        assert.equal(toolkit.reverseString(`a${thumbs}b`), `b${thumbs}a`);
    });
    it("keeps them whole in unique characters and flipped text", () => {
        assert.deepEqual(toolkit.uniqueArray(`${thumbs}👍${thumbs}`), [thumbs, "👍"]);
        assert.equal(toolkit.reverseString(flipText(`a${flag}`)), `ɐ${flag}`);
    });
    it("counts them as one character in the frequencies, as the page says", () => {
        assert.equal(stringStats(thumbs, "char-count"), 1);
        assert.equal(stringStats(family, "char-count"), 1);
        assert.equal(stringStats(`${family} ${flag}`, "special-count-ns"), 2);
        assert.equal(stringStats(accent, "letter-count"), 1);
        assert.deepEqual(characterFrequencies(`${thumbs}👍`).map((row) => [row.char, row.count]), [[thumbs, 1], ["👍", 1]]);
    });
    it("works out every statistic in one pass, matching the one-at-a-time version", () => {
        const text = `Héllo Wörld 123, Жук! ${thumbs}\n\tok`;
        const all = textStats(text);
        for (const stat of Object.keys(all)) {
            assert.equal(stringStats(text, stat), all[stat]);
        }
        assert.deepEqual(all, {
            "word-count": 6, "char-count": 27, "char-count-ns": 21, "letter-count": 15, "letter-count-caps": 3,
            "letter-count-low": 12, "number-count": 3, "special-count": 9, "special-count-ns": 3,
        });
    });
});

describe("text tools with any alphabet", () => {
    const s = "Café Straße Жук ÉTÉ 123 ²½ 👍🏽!";
    it("keeps or drops letters of any alphabet, with their accents", () => {
        assert.equal(strings.lettersOnly(s), "CaféStraßeЖукÉTÉ");
        assert.equal(strings.lettersOnly(s, true), "Café Straße Жук ÉTÉ   ");
        assert.equal(strings.lettersOnlyCap(s), "CSЖÉTÉ");
        assert.equal(strings.lettersOnlyLow(s), "afétraßeук");
        assert.equal(strings.lettersOnly("éx!"), "éx");
        assert.equal(strings.stripLetters(s), "    123 ²½ 👍🏽!");
    });
    it("keeps or drops numbers, including other numerals", () => {
        assert.equal(strings.numbersOnly(s), "123²½");
        assert.equal(strings.stripNumbers("a1²½b"), "ab");
    });
    it("treats everything that isn't a letter or number as special, keeping emoji whole", () => {
        assert.equal(strings.specialCharsOnly(s), "👍🏽!");
        assert.equal(strings.stripSpecialChars(s), "CaféStraßeЖукÉTÉ123²½");
    });
    it("takes accents off for alphabet numbers, and leaves out letters that aren't A to Z", () => {
        assert.equal(strings.lettersToNumbers("Café"), "3 1 6 5");
        assert.equal(strings.lettersToNumbers("é"), "5");
        assert.equal(strings.lettersToNumbers("ßЖæ a"), "1");
    });
});

describe("keeping spaces and line breaks", () => {
    const s = "a1 b2\nc3\td4!";
    it("keeps spaces, tabs and new lines when asked, so lines stay apart", () => {
        assert.equal(strings.numbersOnly(s, true), "1 2\n3\t4");
        assert.equal(strings.lettersOnly(s, true), "a b\nc\td");
        assert.equal(strings.specialCharsOnly(s, true), " \n\t!");
    });
    it("removes all of them otherwise", () => {
        assert.equal(strings.numbersOnly(s), "1234");
        assert.equal(strings.specialCharsOnly(s), "!");
        assert.equal(strings.stripSpecialChars(s), "a1b2c3d4");
    });
});

describe("reading binary in one pass", () => {
    it("reads bits, leaves out spaces, and lists everything else whole", () => {
        const { bits, other } = toolkit.scanBinary("01 x😀\n1\u00a00");
        assert.deepEqual([...bits], [0, 1, 1, 0]);
        assert.deepEqual(other, ["x", "😀"]);
    });
    it("reads 0b as a prefix only at the start of a group and before a bit", () => {
        assert.deepEqual(toolkit.scanBinary("0b01 0B1").other, ["0b", "0B"]);
        assert.deepEqual(toolkit.scanBinary("10b1").other, ["b"]);
        assert.deepEqual(toolkit.scanBinary("a0b1").other, ["a", "b"]);
        assert.deepEqual(toolkit.scanBinary("0b 1").other, ["b"]);
        assert.deepEqual(toolkit.scanBinary("0b01", false).other, ["b"]);
    });
    it("reads and writes 1,000,000 characters quickly", () => {
        const binary = "01001000 ".repeat(111111);
        let start = performance.now();
        const { bytes } = convrtrs.readBinary(binary);
        assert.ok(performance.now() - start < 300);
        start = performance.now();
        convrtrs.writeBinary(bytes, { backwards: true, swap: true });
        assert.ok(performance.now() - start < 300);
    });
});

describe("published values", () => {
    // RFC 4648, section 10: the test vectors for Base64
    const BASE64 = [["", ""], ["f", "Zg=="], ["fo", "Zm8="], ["foo", "Zm9v"], ["foob", "Zm9vYg=="], ["fooba", "Zm9vYmE="], ["foobar", "Zm9vYmFy"]];
    it("writes and reads RFC 4648's Base64 test vectors", () => {
        for (const [text, base64] of BASE64) {
            assert.equal(convrtrs.writeBase64(new TextEncoder().encode(text)), base64, `writes "${text}"`);
            assert.equal(convrtrs.base64ToString(base64), text, `reads "${base64}"`);
        }
    });

    // RFC 3629, section 7: its examples of text and their UTF-8 bytes (the last starts with a byte order mark)
    const UTF8 = [
        ["A≢Α.", "41 e2 89 a2 ce 91 2e", "65 8802 913 46"],
        ["한국어", "ed 95 9c ea b5 ad ec 96 b4", "54620 44397 50612"],
        ["日本語", "e6 97 a5 e6 9c ac e8 aa 9e", "26085 26412 35486"],
        ["﻿\u{233B4}", "ef bb bf f0 a3 8e b4", "65279 144308"],
    ];
    it("writes and reads RFC 3629's UTF-8 examples as hex and as code points", () => {
        for (const [text, hex, codePoints] of UTF8) {
            const bytes = new TextEncoder().encode(text);
            assert.equal(convrtrs.writeHex(bytes), hex);
            assert.equal(toolkit.bytesToString(convrtrs.readHex(hex).bytes), text);
            assert.equal(convrtrs.writeDecimal(bytes, { as: "code" }), codePoints);
            assert.equal(toolkit.bytesToString(toolkit.decimalToBytes(codePoints, "code")), text);
        }
    });

    // ITU-R M.1677-1, part I: every letter, figure and punctuation mark in the international Morse code
    const ITU_MORSE = {
        A: ".-", B: "-...", C: "-.-.", D: "-..", E: ".", "É": "..-..", F: "..-.", G: "--.", H: "....", I: "..", J: ".---",
        K: "-.-", L: ".-..", M: "--", N: "-.", O: "---", P: ".--.", Q: "--.-", R: ".-.", S: "...", T: "-", U: "..-",
        V: "...-", W: ".--", X: "-..-", Y: "-.--", Z: "--..",
        1: ".----", 2: "..---", 3: "...--", 4: "....-", 5: ".....", 6: "-....", 7: "--...", 8: "---..", 9: "----.", 0: "-----",
        ".": ".-.-.-", ",": "--..--", ":": "---...", "?": "..--..", "'": ".----.", "-": "-....-", "/": "-..-.",
        "(": "-.--.", ")": "-.--.-", "\"": ".-..-.", "=": "-...-", "+": ".-.-.", "@": ".--.-.",
    };
    it("writes and reads every character in ITU-R M.1677-1", () => {
        for (const [character, code] of Object.entries(ITU_MORSE)) {
            assert.equal(convrtrs.stringToMorse(character), code, character);
            assert.equal(convrtrs.morseToString(code), character, code);
        }
        // PARIS, the standard word for timing Morse speed
        assert.equal(convrtrs.stringToMorse("PARIS"), ".--. .- .-. .. ...");
    });
});
