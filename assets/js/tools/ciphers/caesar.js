import rot from '../../lib/ciphers/rot.js';
import { bindToolFrame } from '../../ui/tool-frame.js';
import { getCustomAlphabet, upperAlphabet } from "../../lib/ciphers/common.js";
import { openInto } from '../../ui/format-link.js';

const key = document.getElementById("caesarKey");
const shift = document.getElementById("caesarShift");
const live = document.getElementById("caesarLive");
const map = document.getElementById("caesarMap");

/**
 * The alphabet to shift through: A to Z, or reordered by the key.
 *
 * @returns {string} The alphabet, in capitals.
 */
const alphabet = () => (key.value ? getCustomAlphabet(key.value) : upperAlphabet);

bindToolFrame({
    id: "caesar",
    modes: [{ button: "caesarRun", run: (text, amount) => rot(text, parseInt(amount), alphabet()) }],
    key: [
        {
            id: "caesarShift",
            flow: "by",
            required: "A shift from 1 to 25 is required",
            pattern: /^(?:[1-9]|1[0-9]|2[0-5])$/,
            invalid: "The shift can only be a whole number from 1 to 25",
        },
        {
            id: "caesarKey",
            flow: "with key",
            pattern: /^[A-Za-z]+$/,
            invalid: "Caesar key can only contain uppercase and lowercase letters. Numbers and special characters, including spaces, are not valid here",
        },
    ],
    errorPrefix: "Couldn't run the Caesar cipher",
});

/**
 * Shows what the shift does to the first letter of the alphabet, such as "A → D", including any key's
 * reordering.
 *
 * @returns {void}
 */
const showMap = () => {
    const letters = alphabet();
    const amount = parseInt(shift.value);
    map.textContent = amount >= 1 && amount <= 25 ? `${letters[0]} → ${letters[amount % letters.length]}` : "";
};
shift.addEventListener("input", showMap);
key.addEventListener("input", showMap);
showMap();

/**
 * Steps to the previous or next shift, wrapping between 1 and 25, and applies it straight away.
 *
 * @param {number} direction - 1 for next, -1 for previous.
 * @returns {void}
 */
const step = (direction) => {
    const current = parseInt(shift.value) || 1;
    shift.value = ((current - 1 + direction + 25) % 25) + 1;
    shift.dispatchEvent(new Event("input", { bubbles: true }));
    if (!live.checked && document.getElementById("caesarText").value.trim() !== "") {
        document.getElementById("caesarRun").click();
    }
};
document.getElementById("caesarPrev").addEventListener("click", () => step(-1));
document.getElementById("caesarNext").addEventListener("click", () => step(1));

// Opened from a link, such as Convrtrs' ROT13 card, with text and a shift: /ciphers/caesar/#shift=13&text=Uryyb
openInto({
    settings: ["shift"],
    apply: (settings) => {
        if (/^(?:[1-9]|1[0-9]|2[0-5])$/.test(settings.shift ?? "")) {
            shift.value = settings.shift;
            shift.dispatchEvent(new Event("input", { bubbles: true }));
        }
    },
    input: document.getElementById("caesarText"),
    button: document.getElementById("caesarRun"),
});
