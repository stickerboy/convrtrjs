import { bindToolFrame } from '../../ui/tool-frame.js';
import * as reverse from '../../lib/hex/reverse.js';
import { readHex } from '../../lib/text/convrtrs.js';
import { ignoredPanel } from '../../ui/ignored.js';

const reversals = {
    "digits": reverse.reverseHexDigits,
    "bits": reverse.reverseHexBits,
    "nibbles": reverse.reverseHexNibbles,
    "byte-order": reverse.reverseHexByteOrder,
    "all-digits": reverse.reverseHexAllDigits,
};
const type = document.getElementById("reverseType");
const delimiter = document.getElementById("reverseDelimiter");
// Hex is read as Convrtrs reads it: anything that isn't hex or a separator is left out and listed under the input
const ignored = ignoredPanel("reverseText", "Hex");

bindToolFrame({
    id: "reverse",
    modes: [{
        button: "reverseRun",
        run: (text) => {
            ignored.set([]);
            const reversal = reversals[type.value];
            if (!reversal) {
                throw new Error("Choose what to reverse from the list");
            }
            const { bytes, other } = readHex(text);
            ignored.set(other);
            return reversal(bytes, delimiter.value);
        },
    }],
    watch: ["reverseType", "reverseDelimiter"],
    flow: () => ["Reverse ", { value: type.selectedOptions[0].textContent.toLowerCase() }],
    errorPrefix: "Couldn't reverse the hex",
    onResult: ignored.show,
    onClear: ignored.clear,
});
