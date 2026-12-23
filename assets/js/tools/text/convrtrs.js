import * as toolkit from '../../lib/toolkit.js';
import { readToolInput } from '../../ui/tool.js';
import { largeDataWarning } from '../../ui/input.js';
import { fillBox, textOf, isHeld, clearHeld } from '../../ui/held.js';
import { showToast } from '../../ui/toast.js';
import { ignoredSummary } from '../../ui/ignored.js';
import { bindFormatLink, bindPageLink } from '../../ui/format-link.js';
import { getLocalStorageItem, saveLocalStorage } from '../../ui/storage.js';
import { bindKeepWork } from '../../ui/work.js';
import { takeSharedText } from '../../ui/app.js';
import * as home from '../../lib/text/convrtrs.js';
import rot from '../../lib/ciphers/rot.js';

/**
 * The delimiter chosen for writing hex.
 *
 * @returns {string} The delimiter, such as " ".
 */
const hexDelimiter = () => document.getElementById("convrtrsDelimiter").value;

// Morsenary conversions use the ". = 0" / "- = 0" setting chosen on the page
const morsenarySetting = document.getElementById("morsenarySetting");

// Every format on the page: its box (form-<id>), button, and how to convert it. Formats that write bytes convert to and
// from the bytes themselves, as bytes that aren't text (a file's, say) would change if they went through text. The rest
// convert to and from plain text. A decoder can also give what it ignored, as {bytes, other}, which the box then counts.
const formats = {
    text:      { button: "encode",       decode: (data) => data,                                   encode: (text) => text },
    binary:    { button: "binaryDecode", decodeBytes: (data) => home.readBinary(data),       encodeBytes: (bytes) => toolkit.bytesToBinary(bytes) },
    hex:       { button: "hexDecode",    decodeBytes: (data) => home.readHex(data),         encodeBytes: (bytes) => toolkit.bytesToHex(bytes, hexDelimiter()) },
    base64:    { button: "b64Decode",    decodeBytes: (data) => home.readBase64(data),       encodeBytes: (bytes) => toolkit.bytesToBase64(bytes) },
    decimal:   { button: "decDecode",    decodeBytes: (data) => home.readDecimal(data),       encodeBytes: (bytes) => toolkit.bytesToDecimal(bytes) },
    reverse:   { button: "revDecode",    decode: (data) => toolkit.reverseString(data),            encode: (text) => toolkit.reverseString(text) },
    rot13:     { button: "rot13Decode",  decode: (data) => rot(data, 13),                         encode: (text) => rot(text, 13) },
    morse:     { button: "morseDecode",  decode: (data) => home.morseToString(data),               encode: (text) => home.stringToMorse(text) },
    morsenary: { button: "mrsnryDecode", decodeBytes: (data) => home.morsenaryToBytes(data, morsenarySetting.value), encodeBytes: (bytes) => home.bytesToMorsenary(bytes, morsenarySetting.value) },
};
/**
 * A format's box.
 *
 * @param {string} id - The format, such as "hex".
 * @returns {HTMLTextAreaElement} Its box.
 */
const box = (id) => document.getElementById(`form-${id}`);
/**
 * A format's name, as its card shows it.
 *
 * @param {string} id - The format, such as "hex".
 * @returns {string} Its name, such as "Hexadecimal".
 */
const label = (id) => box(id).closest(".card").querySelector(".card-label").textContent.trim();

const live = document.getElementById("liveTyping");
const chain = document.getElementById("chainDecoders");
const announcer = document.getElementById("convrtrsAnnounce");

// Live typing stops here, as every pause in typing converts every box again; the buttons still work up to the 1 million
// cap. Boxes over 100,000 characters are held rather than drawn (ui/held.js), so long results don't freeze the page.
const LIVE_LIMIT = 20000;

/**
 * Writes the line under a box: where its text came from, or what's wrong with it, and its length.
 *
 * @param {string} id - The box's format.
 * @param {string} [message] - What to say.
 * @param {{error?: boolean}} [options] - Whether it's an error, which marks the box as invalid.
 * @returns {void}
 */
function setStatus(id, message = "", { error = false } = {}) {
    const card = box(id).closest(".card");
    const status = document.getElementById(`convrtrs-${id}-status`);
    status.textContent = message;
    status.classList.toggle("text-danger", error);
    box(id).setAttribute("aria-invalid", String(error));
    box(id).classList.toggle("is-invalid", error);
    const length = textOf(box(id)).length;
    card.querySelector("[data-count]").textContent = `${length.toLocaleString()} character${length === 1 ? "" : "s"}`;
}

// Boxes whose text was typed, pasted or opened from a link, rather than filled in by a conversion
const entered = new Set();
// The box last typed in, which Keep my work keeps: the rest are filled from it
let lastEntered = null;

/**
 * Says how many characters or codes Morse doesn't have, for the line under a box.
 *
 * @param {string} result - What the Morse conversion gave.
 * @param {string} noun - What they are: "code" or "character".
 * @returns {string} The note, or nothing if there are none.
 */
function unknownMorse(result, noun) {
    const count = home.countUnknownMorse(result);
    return count ? `. ${count.toLocaleString()} ${noun}${count === 1 ? "" : "s"} not in Morse, shown as �` : "";
}

// Formats with their own page (/convrtrs/<id>/), which their card's icon opens with the box's text
const formatLinks = [...document.querySelectorAll("[data-format-link]")];
formatLinks.forEach((link) => bindFormatLink(link, link.dataset.formatLink, () => textOf(box(link.dataset.formatLink))));

// Formats another tool does the same as, such as ROT13 (the Caesar cipher with a shift of 13), which their card's icon
// opens with its settings and the box's text
document.querySelectorAll("[data-page-link]").forEach((link) => bindPageLink(link, "text", () => textOf(box(link.dataset.pageLink))));

/**
 * Removes the line saying what a decoder ignored from every box.
 *
 * @returns {void}
 */
function clearOther() {
    document.querySelectorAll(".convrtr-ignored").forEach((line) => line.remove());
}

/**
 * Says under the box that was read how many characters its decoder ignored, with a link to the format's own page,
 * which lists them. The page opens with the box's text in a new tab, so the boxes here stay as they are.
 *
 * @param {string} id - The box that was read.
 * @param {string} format - The format that read it, such as "binary".
 * @param {string[]} other - Each item ignored, in order.
 * @returns {void}
 */
function showOther(id, format, other) {
    const line = document.createElement("p");
    line.className = "convrtr-ignored";
    const link = document.createElement("a");
    link.target = "_blank";
    link.rel = "noopener";
    link.textContent = `Open in ${label(format)}`;
    bindFormatLink(link, format, () => textOf(box(id)));
    line.append(`${ignoredSummary(other)} · `, link, " to see them");
    box(id).closest(".card").querySelector(".convrtr-status").after(line);
}

/**
 * Marks every box other than the one given as not updated, so old results don't look like they're from it.
 *
 * @param {string} source - The box that couldn't be converted.
 * @returns {void}
 */
function markNotUpdated(source) {
    for (const id of Object.keys(formats)) {
        if (id !== source) {
            setStatus(id, textOf(box(id)) === "" ? "" : "Not updated");
        }
    }
}

let announceTimer;
/**
 * Tells screen readers what a conversion did, after a short pause, so typing doesn't announce every key.
 *
 * @param {string} message - What happened.
 * @returns {void}
 */
const announce = (message) => {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => (announcer.textContent = message), 800);
};

/**
 * Decodes one box to text and bytes, then fills every other box with whichever its format writes. With Chain
 * decoders on, each decoder reads from the Text box instead of its own. Typing (live) reads the box being
 * typed in, and reports problems under the box rather than in a toast.
 *
 * @param {string} source - The format to decode from, such as "hex".
 * @param {{typed?: boolean, sourceStatus?: string}} [options] - Whether this comes from typing, and what the
 *   source box's line says.
 * @returns {void}
 */
function convertFrom(source, { typed = false, sourceStatus = "Source" } = {}) {
    const chained = !typed && source !== "text" && chain.checked;
    let input;

    if (typed) {
        input = box(source).value;
        if (input.trim() === "") {
            for (const id of Object.keys(formats)) {
                if (id !== source) {
                    fillBox(box(id), "");
                }
                setStatus(id);
            }
            return;
        }
        if (input.length > LIVE_LIMIT) {
            setStatus(source, `Too long to convert as you type: use ${source === "text" ? "Encode" : "Decode"}`);
            markNotUpdated(source);
            return;
        }
    } else if (isHeld(box(chained ? "text" : source))) {
        // A held box (too long to show) is read from what it holds, with the same length checks
        const from = box(chained ? "text" : source);
        if (!largeDataWarning(textOf(from), from)) {
            return;
        }
        input = textOf(from);
    } else {
        const values = readToolInput({ input: chained ? "form-text" : `form-${source}` });
        if (!values) {
            return;
        }
        input = values.text;
    }

    clearOther();
    let text;
    let bytes;
    let other = [];
    // Anything the decoder has to say about what it read, such as Base64 read as pieces joined together
    let readNote = "";
    try {
        if (formats[source].decodeBytes) {
            const decoded = formats[source].decodeBytes(input);
            other = decoded.other ?? [];
            readNote = home.base64PiecesNote(decoded.pieces ?? 1);
            bytes = Uint8Array.from(decoded.bytes ?? decoded);
            text = toolkit.bytesToString(bytes);
        } else {
            text = formats[source].decode(input);
            bytes = new TextEncoder().encode(text);
        }
    } catch (e) {
        if (!typed) {
            showToast("Error", `An error occurred trying to decode the data: ${e.message}`, "danger");
        }
        const failed = chained ? "text" : source;
        markNotUpdated(failed);
        setStatus(failed, `Couldn't decode: ${e.message}`, { error: true });
        announce(`${label(source)} couldn't be decoded, so the other boxes weren't updated`);
        return;
    }

    for (const [id, format] of Object.entries(formats)) {
        if (id !== source) {
            const result = format.encodeBytes ? format.encodeBytes(bytes) : format.encode(text);
            fillBox(box(id), result);
            entered.delete(id);
            setStatus(id, `From ${label(source)}${id === "morse" ? unknownMorse(result, "character") : ""}`);
        }
    }
    // Encoding this text wouldn't give the same bytes back, so the Text box says what it's showing
    if (!toolkit.isUtf8(bytes)) {
        setStatus("text", `From ${label(source)}. Not valid text, so one character per byte`);
    }
    setStatus(source, (chained ? "Source, read from the Text box" : sourceStatus) + (source === "morse" ? unknownMorse(text, "code") : "") + (readNote ? `. ${readNote}` : ""));
    if (other.length > 0) {
        showOther(chained ? "text" : source, source, other);
    }
    announce(`${Object.keys(formats).length - 1} formats updated from ${label(source)}${other.length ? `, ignoring ${other.length.toLocaleString()} other characters` : ""}`);
}

for (const [id, format] of Object.entries(formats)) {
    document.getElementById(format.button)?.addEventListener("click", () => convertFrom(id));

    // Live typing waits for a short pause, so long text isn't converted on every key
    let timer;
    box(id).addEventListener("input", () => {
        entered.add(id);
        lastEntered = id;
        keeper.changed();
        setStatus(id);
        box(id).closest(".card").querySelector(".convrtr-ignored")?.remove();
        if (live.checked) {
            clearTimeout(timer);
            timer = setTimeout(() => convertFrom(id, { typed: true }), 150);
        }
    });
}

// Live typing is remembered between visits
live.checked = getLocalStorageItem("convrtrsLive") === "on";
live.addEventListener("change", () => {
    saveLocalStorage("convrtrsLive", "Convrtrs live typing", live.checked ? "on" : "off", "Whether Convrtrs converts as you type");
});

// Write the hex that's in its box with the new delimiter, keeping its bytes. Text that isn't hex is left alone, for
// Decode to report.
document.getElementById("convrtrsDelimiter").addEventListener("change", () => {
    const hex = box("hex");
    if (!toolkit.isValidHex(textOf(hex))) {
        return;
    }
    fillBox(hex, toolkit.bytesToHex(toolkit.hexToBytes(textOf(hex)), hexDelimiter()));
    setStatus("hex", document.getElementById("convrtrs-hex-status").textContent);
});

// Read Morsenary that was typed or pasted the new way, as the setting says how to read it. Morsenary filled in from
// another box is written the new way instead, so its bytes stay the same.
morsenarySetting.addEventListener("change", () => {
    const morsenary = box("morsenary");
    if (textOf(morsenary) === "") {
        return;
    }
    if (entered.has("morsenary")) {
        convertFrom("morsenary", { typed: true });
        return;
    }
    fillBox(morsenary, textOf(morsenary).replace(/[.-]/g, (mark) => (mark === "." ? "-" : ".")));
});

// The navbar's Reset empties the boxes
document.addEventListener("convrtr:reset", () => {
    entered.clear();
    lastEntered = null;
    clearOther();
    Object.keys(formats).forEach((id) => clearHeld(box(id)));
    Object.keys(formats).forEach((id) => setStatus(id));
});

const LINK_LIMIT = 10000;

/**
 * Opens a link's text to decode, such as the Exif reader's "Open in Convrtrs": #base64=<text>, or any other format on
 * the page. The link's text only ever goes into a box as its value (never into the page as HTML), up to a set length,
 * and is decoded as live typing would, with problems shown under the box. The address is then cleared, so reloading or
 * sharing the page doesn't bring the text back.
 *
 * In the Android app, #shared opens the text shared to the app in the Text box, and #shared=<format> in that format's
 * box, such as #shared=binary. It comes from the app, not the address, so it can be any length.
 *
 * @returns {void}
 */
function openLink() {
    // A + in an address usually means a space, but in Base64 it's a digit
    const hash = location.hash.slice(1).replace(/^base64=.*/s, (link) => link.replace(/\+/g, "%2B"));
    const params = new URLSearchParams(hash);
    if (params.has("shared")) {
        history.replaceState(null, "", location.pathname + location.search);
        const id = Object.hasOwn(formats, params.get("shared")) ? params.get("shared") : "text";
        const text = takeSharedText();
        if (text === null) {
            setStatus(id, "The shared text is no longer available: share it to Convrtr again", { error: true });
            return;
        }
        openText(id, text, "Source, shared to Convrtr");
        return;
    }
    const [linked] = [...params].filter(([id]) => Object.hasOwn(formats, id));
    if (!linked) {
        return;
    }
    const [id, text] = linked;
    history.replaceState(null, "", location.pathname + location.search);
    if (text.length > LINK_LIMIT) {
        setStatus(id, `The link's text is too long to open: over ${LINK_LIMIT.toLocaleString()} characters`, { error: true });
        return;
    }
    openText(id, text, "Source, opened from a link");
}

/**
 * Puts opened text in a box and converts it, as live typing would, unless it's too long for that, when its button
 * does it.
 *
 * @param {string} id - The box's format, such as "binary".
 * @param {string} text - The text.
 * @param {string} source - What the box's status says about where it came from.
 * @returns {void}
 */
function openText(id, text, source) {
    fillBox(box(id), text);
    entered.add(id);
    lastEntered = id;
    keeper.changed();
    if (text.length > LIVE_LIMIT) {
        setStatus(id, `Too long to convert as you type: use ${id === "text" ? "Encode" : "Decode"}`);
    } else {
        convertFrom(id, { typed: true, sourceStatus: source });
    }
    box(id).focus();
}
// The header's Clear data's Undo puts the boxes back: count them again
document.addEventListener("convrtr:restored", () => Object.keys(formats).forEach((id) => setStatus(id)));

// Keep my work: the box last typed in, and which box it was. The others are filled from it again, as they are when
// typing, unless it's too long to convert as you type, when its button does it.
const keeper = bindKeepWork({
    key: document.querySelector("[data-section-key]")?.dataset.sectionKey ?? "text/convrtrs",
    name: "Convrtrs",
    toggle: document.getElementById("convrtrsKeep"),
    hint: document.getElementById("convrtrsKeepHint"),
    line: document.getElementById("convrtrsWork"),
    read: () => (lastEntered ? { inputs: [textOf(box(lastEntered))], box: lastEntered } : { inputs: Object.keys(formats).map((id) => textOf(box(id))) }),
    write: ({ inputs, box: id }) => {
        if (!Object.hasOwn(formats, id)) {
            return;
        }
        const text = inputs[0] ?? "";
        fillBox(box(id), text);
        entered.add(id);
        lastEntered = id;
        if (text.length > LIVE_LIMIT) {
            setStatus(id, `Too long to convert as you type: use ${id === "text" ? "Encode" : "Decode"}`);
        } else {
            convertFrom(id, { typed: true });
        }
    },
    clear: () => {
        entered.clear();
        lastEntered = null;
        clearOther();
        for (const id of Object.keys(formats)) {
            fillBox(box(id), "");
            setStatus(id);
        }
    },
});

openLink();
// A link followed while the page is already open
window.addEventListener("hashchange", openLink);
