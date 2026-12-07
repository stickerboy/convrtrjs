import { morsenaryToBytes, bytesToMorsenary } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const digits = document.getElementById("morsenaryDigits");
const dot = document.getElementById("morsenaryDot");
const dash = document.getElementById("morsenaryDash");

/**
 * The dot and dash symbols, as morsenaryToBytes and bytesToMorsenary take them.
 *
 * @returns {{dot: string, dash: string}} The symbols.
 */
const symbols = () => ({ dot: dot.value.trim(), dash: dash.value.trim() });

bindFormatPage({
    id: "morsenary",
    name: "Morsenary",
    tab: "Morsenary",
    decode: (text) => ({ bytes: morsenaryToBytes(text, digits.value, symbols()) }),
    encode: (bytes) => bytesToMorsenary(bytes, digits.value, symbols()),
    watch: ["morsenaryDigits", "morsenaryDot", "morsenaryDash"],
    flow: (mode) => {
        const { dot: dots, dash: dashes } = symbols();
        const zero = digits.value === "default" ? dots || "." : dashes || "-";
        return [mode === "decode" ? "Decode Morsenary" : "Encode as Morsenary", ", with ", { value: zero }, " as 0"];
    },
});
