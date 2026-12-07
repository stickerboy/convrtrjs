import { hexToBytes } from '../../../lib/toolkit.js';
import { writeHex } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const delimiter = document.getElementById("hexDelimiter");
const letters = document.getElementById("hexCase");

// How each delimiter reads in the line above the result, as [before, the delimiter, after]
const DELIMITERS = {
    " ": ["with ", "spaces", " between bytes"],
    "-": ["with ", "hyphens", " between bytes"],
    ":": ["with ", "colons", " between bytes"],
    ",": ["with ", "commas", " between bytes"],
    "\\x": ["with ", "\\x", " before each byte"],
    "0x": ["with ", "0x", " before each byte"],
    "0x, ": ["with ", "0x", " before each byte, and commas"],
    "%": ["with ", "%", " before each byte"],
    "": ["with ", "nothing", " between bytes"],
};

/**
 * What Encode writes between bytes, for the line above the result.
 *
 * @returns {Array<string|{value: string}>} The words, with the delimiter in bold.
 */
function delimiterFlow() {
    const [before, name, after] = DELIMITERS[delimiter.value] ?? DELIMITERS[" "];
    return [before, { value: name }, after];
}

bindFormatPage({
    id: "hex",
    name: "Hexadecimal",
    tab: "Hex",
    decode: (text) => ({ bytes: Uint8Array.from(hexToBytes(text)) }),
    encode: (bytes) => writeHex(bytes, { delimiter: delimiter.value, upper: letters.value === "upper" }),
    watch: ["hexDelimiter", "hexCase"],
    flow: (mode) => (mode === "decode"
        ? ["Decode hex"]
        : ["Encode as hex, ", ...delimiterFlow(), letters.value === "upper" ? ", in upper case" : ""]),
});
