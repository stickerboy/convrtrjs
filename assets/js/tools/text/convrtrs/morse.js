import { bytesToString } from '../../../lib/toolkit.js';
import { morseToString, stringToMorse, countUnknownMorse } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const dot = document.getElementById("morseDot");
const dash = document.getElementById("morseDash");
const gap = document.getElementById("morseGap");

/**
 * The settings, as morseToString and stringToMorse take them.
 *
 * @returns {{dot: string, dash: string, wordGap: string}} The settings.
 */
const settings = () => ({ dot: dot.value.trim(), dash: dash.value.trim(), wordGap: gap.value });

/**
 * Says how many codes or characters Morse doesn't have, for the status line.
 *
 * @param {string} result - What the conversion gave.
 * @param {string} noun - What they are: "code" or "character".
 * @returns {string} The note, or "" if there are none.
 */
function unknown(result, noun) {
    const count = countUnknownMorse(result);
    return count ? `${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"} not in Morse, shown as �` : "";
}

bindFormatPage({
    id: "morse",
    name: "Morse",
    tab: "Morse",
    decode: (text) => {
        const decoded = morseToString(text, settings());
        return { bytes: new TextEncoder().encode(decoded), note: unknown(decoded, "code") };
    },
    encode: (bytes) => stringToMorse(bytesToString(bytes), settings()),
    encodeNote: (morse) => unknown(morse, "character"),
    watch: ["morseDot", "morseDash", "morseGap"],
    flow: (mode) => {
        const { dot: dots, dash: dashes } = settings();
        const symbols = (dots || ".") === "." && (dashes || "-") === "-" ? [] : [", with ", { value: `${dots || "."} ${dashes || "-"}` }, " as dot and dash"];
        return [mode === "decode" ? "Decode Morse" : "Encode as Morse", ...symbols, gap.value === "spaces" ? ", 7 spaces between words" : ""];
    },
});
