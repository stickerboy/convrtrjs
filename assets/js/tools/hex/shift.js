import * as toolkit from '../../lib/toolkit.js';
import { bindToolFrame } from '../../ui/tool-frame.js';
import * as shift from '../../lib/hex/shift.js';
import { readHex } from '../../lib/text/convrtrs.js';
import { ignoredPanel } from '../../ui/ignored.js';

const delimiter = document.getElementById("shiftDelimiter");
const by = document.getElementById("shiftBy");
const amount = document.getElementById("shiftValue");
const pattern = document.getElementById("shiftPattern");
const subtract = document.getElementById("shiftSubtract");
// Hex is read as Convrtrs reads it: anything that isn't hex or a separator is left out and listed under the input
const ignored = ignoredPanel("shiftText", "Hex");

// Shift by chooses which settings show: the one amount, or the pattern and its Subtract switch
const amountField = document.getElementById("shiftAmountField");
const patternFields = [document.getElementById("shiftPatternField"), document.getElementById("shiftSubtractField")];
/**
 * Shows the settings for how Shift by is set: the one amount, or the pattern and its Subtract switch.
 *
 * @returns {void}
 */
const showFields = () => {
    const byPattern = by.value === "pattern";
    amountField.hidden = byPattern;
    patternFields.forEach((field) => (field.hidden = !byPattern));
};
by.addEventListener("change", showFields);
showFields();

/**
 * Shifts the bytes by the amount or the pattern, as Shift by says.
 *
 * @param {string} text - The hex.
 * @param {string} amountText - The amount, as typed.
 * @param {string} shifts - The pattern, as typed.
 * @returns {Uint8Array} The shifted bytes.
 * @throws {Error} If the setting in use is empty or not whole numbers, or there's no hex.
 */
function shiftBytes(text, amountText, shifts) {
    ignored.set([]);
    if (patternFields[0].hidden && amountText.trim() === "") {
        throw new Error("Give a number to shift each byte by, such as 1 or -3");
    }
    const { bytes, other } = readHex(text);
    ignored.set(other);
    return patternFields[0].hidden
        ? shift.shiftHexBytes(bytes, amountText)
        : shift.shiftHexBytesByPattern(bytes, shifts, subtract.checked);
}

// The shifted bytes in each format, one per output tab, all from the bytes themselves: bytes that aren't valid UTF-8
// show as one character per byte in Text, which mustn't then be encoded again for the other tabs. Move to input always
// moves the hex, as the input is hex.
bindToolFrame({
    id: "shift",
    modes: [{
        button: "shiftRun",
        run: (text, amountText, shifts) => {
            const bytes = shiftBytes(text, amountText, shifts);
            return {
                Text: toolkit.bytesToString(bytes),
                Hex: toolkit.bytesToHex(bytes, delimiter.value),
                Binary: toolkit.bytesToBinary(bytes),
                Base64: toolkit.bytesToBase64(bytes),
                Decimal: toolkit.bytesToDecimal(bytes),
            };
        },
    }],
    key: [{ id: "shiftValue" }, { id: "shiftPattern" }],
    watch: ["shiftDelimiter", "shiftBy", "shiftSubtract"],
    flow: () => (by.value === "pattern"
        ? [subtract.checked ? "Subtract " : "Add ", { value: pattern.value }, " in turn"]
        : ["Shift each byte by ", { value: amount.value }]),
    moveTab: "Hex",
    errorPrefix: "Couldn't shift the hex",
    onResult: ignored.show,
    onClear: ignored.clear,
});
