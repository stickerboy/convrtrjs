import * as toolkit from '../../../lib/toolkit.js';
import { readBinary, writeBinary } from '../../../lib/text/convrtrs.js';
import { bindToolFrame } from '../../../ui/tool-frame.js';
import { showIgnored, clearIgnored } from '../../../ui/ignored.js';
import { openedText } from '../../../ui/format-link.js';
import { showToast } from '../../../ui/toast.js';

const input = document.getElementById("binaryText");
const bits = document.getElementById("binaryBits");
const order = document.getElementById("binaryOrder");
const swap = document.getElementById("binarySwap");
const spaces = document.getElementById("binarySpaces");
const pane = input.closest(".tool-pane");

/**
 * The settings, as readBinary and writeBinary take them.
 *
 * @returns {{bits: number, backwards: boolean, swap: boolean, spaces: boolean}} The settings.
 */
const settings = () => ({ bits: Number(bits.value), backwards: order.value === "backwards", swap: swap.checked, spaces: spaces.checked });

// What the last run did, for the flow line and the list of ignored characters
let mode = "decode";
let ignored = [];

/**
 * The result in every format, one per output tab, all from the bytes themselves, with Binary written as the settings
 * say.
 *
 * @param {Uint8Array} bytes - The bytes.
 * @returns {Record<string, string>} Each tab's text.
 */
const results = (bytes) => ({
    Text: toolkit.bytesToString(bytes),
    Binary: writeBinary(bytes, settings()),
    Hex: toolkit.bytesToHex(bytes, " "),
    Base64: toolkit.bytesToBase64(bytes),
    Decimal: toolkit.bytesToDecimal(bytes),
});

/**
 * Decodes the binary, keeping what it ignored to list under the input.
 *
 * @param {string} text - The binary.
 * @returns {Record<string, string>} Each tab's text.
 */
function decode(text) {
    mode = "decode";
    const { bytes, other } = readBinary(text, settings());
    ignored = other;
    return results(bytes);
}

/**
 * Encodes text as binary.
 *
 * @param {string} text - The text.
 * @returns {Record<string, string>} Each tab's text.
 */
function encode(text) {
    mode = "encode";
    ignored = [];
    return results(new TextEncoder().encode(text));
}

/**
 * What the settings change, for the flow line: nothing at the usual settings.
 *
 * @returns {string} Such as ", bits backwards, 0 and 1 swapped".
 */
function changes() {
    const { backwards, swap: swapped, spaces: spaced } = settings();
    return [backwards && "bits backwards", swapped && "0 and 1 swapped", mode === "encode" && !spaced && "no spaces"]
        .filter(Boolean)
        .map((change) => `, ${change}`)
        .join("");
}

// Encode shows the Binary tab the first time it runs, as that's what it made; after that, the tab chosen stays
let lastMode = "decode";
const binaryTab = pane.closest("[data-tool-frame]").querySelector('[data-output-tabs] [data-tab="Binary"]');

bindToolFrame({
    id: "binary",
    modes: [
        { button: "binaryDecode", run: decode },
        { button: "binaryEncode", run: encode },
    ],
    watch: ["binaryBits", "binaryOrder", "binarySwap", "binarySpaces"],
    flow: () => [mode === "decode" ? "Decode " : "Encode as ", { value: `${bits.value}-bit` }, ` binary${changes()}`],
    errorPrefix: "Couldn't convert the binary",
    onResult: () => {
        clearIgnored(pane);
        if (ignored.length > 0) {
            showIgnored(pane.querySelector(".tool-pane__status"), ignored, "Binary");
        }
        if (mode !== lastMode && mode === "encode") {
            binaryTab?.click();
        }
        lastMode = mode;
    },
    onClear: () => clearIgnored(pane),
});

// The list is for the input it came from, so it goes as soon as the input changes
input.addEventListener("input", () => clearIgnored(pane));

// Opened from Convrtrs, or a link, with binary to decode
openedText("binary").then((opened) => {
    if (opened?.error) {
        showToast("Couldn't open the text", opened.error, "danger");
    } else if (opened) {
        input.value = opened.text;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        document.getElementById("binaryDecode").click();
        input.focus();
    }
});
