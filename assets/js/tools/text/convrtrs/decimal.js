import { decimalToBytes } from '../../../lib/toolkit.js';
import { writeDecimal } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const readAs = document.getElementById("decimalRead");
const separator = document.getElementById("decimalSeparator");
const pad = document.getElementById("decimalPad");

// How each Read as choice reads in the line above the result
const READ_NAMES = { auto: "bytes, or code points if any is over 255", bytes: "bytes", code: "Unicode code points" };

bindFormatPage({
    id: "decimal",
    name: "Decimal",
    tab: "Decimal",
    decode: (text) => ({ bytes: decimalToBytes(text, readAs.value) }),
    encode: (bytes) => writeDecimal(bytes, { as: readAs.value === "code" ? "code" : "bytes", separator: separator.value, pad: pad.checked }),
    watch: ["decimalRead", "decimalSeparator", "decimalPad"],
    flow: (mode) => (mode === "decode"
        ? ["Decode the numbers as ", { value: READ_NAMES[readAs.value] }]
        : ["Encode as ", { value: readAs.value === "code" ? "Unicode code points" : "bytes" }, pad.checked ? ", with 3 digits each" : ""]),
});
