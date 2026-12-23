import { readBinary, writeBinary } from '../../../lib/text/convrtrs.js';
import { bindFormatPage } from '../../../ui/format-page.js';

const bits = document.getElementById("binaryBits");
const order = document.getElementById("binaryOrder");
const swap = document.getElementById("binarySwap");
const spaces = document.getElementById("binarySpaces");

/**
 * The settings, as readBinary and writeBinary take them.
 *
 * @returns {{bits: number, backwards: boolean, swap: boolean, spaces: boolean}} The settings.
 */
const settings = () => ({ bits: Number(bits.value), backwards: order.value === "backwards", swap: swap.checked, spaces: spaces.checked });

bindFormatPage({
    id: "binary",
    name: "Binary",
    tab: "Binary",
    decode: (text) => readBinary(text, settings()),
    encode: (bytes) => writeBinary(bytes, settings()),
    watch: ["binaryBits", "binaryOrder", "binarySwap", "binarySpaces"],
    flow: (mode) => {
        const changes = [settings().backwards && "bits backwards", swap.checked && "0 and 1 swapped", mode === "encode" && !spaces.checked && "no spaces"];
        return [mode === "decode" ? "Decode " : "Encode as ", { value: `${bits.value}-bit` }, ` binary${changes.filter(Boolean).map((change) => `, ${change}`).join("")}`];
    },
});
