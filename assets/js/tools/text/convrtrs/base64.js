import { readBase64, writeBase64, base64PiecesNote } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const alphabet = document.getElementById("base64Alphabet");
const padding = document.getElementById("base64Padding");
const lines = document.getElementById("base64Lines");

bindFormatPage({
    id: "base64",
    name: "Base64",
    tab: "Base64",
    decode: (text) => {
        const read = readBase64(text);
        return { ...read, note: base64PiecesNote(read.pieces) };
    },
    encode: (bytes) => writeBase64(bytes, { urlSafe: alphabet.value === "url", padding: padding.checked, lineLength: Number(lines.value) }),
    watch: ["base64Alphabet", "base64Padding", "base64Lines"],
    flow: (mode) => {
        if (mode === "decode") {
            return ["Decode Base64"];
        }
        const changes = [alphabet.value === "url" && "URL-safe", !padding.checked && "no padding", lines.value !== "0" && `lines of ${lines.value}`];
        return ["Encode as Base64", ...changes.filter(Boolean).flatMap((change) => [", ", { value: change }])];
    },
});
