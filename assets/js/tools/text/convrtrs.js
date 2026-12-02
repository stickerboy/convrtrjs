import * as toolkit from '../../lib/toolkit.js';
import { readToolInput } from '../../ui/tool.js';
import { showToast } from '../../ui/toast.js';
import { getLocalStorageItem, saveLocalStorage } from '../../ui/storage.js';
import * as home from '../../lib/text/convrtrs.js';

const hexDelimiter = () => document.getElementById("convrtrsDelimiter").value;

// Morsenary conversions use the ". = 0" / "- = 0" setting chosen on the page
const morsenarySetting = document.getElementById("morsenarySetting");

// Every format on the page: its box (form-<id>), button, and how to convert it. Formats that write bytes convert to and
// from the bytes themselves, as bytes that aren't text (a file's, say) would change if they went through text. The rest
// convert to and from plain text.
const formats = {
    text:      { button: "encode",       decode: (data) => data,                                   encode: (text) => text },
    binary:    { button: "binaryDecode", decodeBytes: (data) => home.binaryToBytes(data),    encodeBytes: (bytes) => toolkit.bytesToBinary(bytes) },
    hex:       { button: "hexDecode",    decodeBytes: (data) => toolkit.hexToBytes(data),    encodeBytes: (bytes) => toolkit.bytesToHex(bytes, hexDelimiter()) },
    base64:    { button: "b64Decode",    decodeBytes: (data) => home.base64ToBytes(data),    encodeBytes: (bytes) => toolkit.bytesToBase64(bytes) },
    decimal:   { button: "decDecode",    decodeBytes: (data) => toolkit.decimalToBytes(data), encodeBytes: (bytes) => toolkit.bytesToDecimal(bytes) },
    reverse:   { button: "revDecode",    decode: (data) => toolkit.reverseString(data),            encode: (text) => toolkit.reverseString(text) },
    rot13:     { button: "rot13Decode",  decode: (data) => toolkit.rot13(data),                    encode: (text) => toolkit.rot13(text) },
    morse:     { button: "morseDecode",  decode: (data) => home.morseToString(data),               encode: (text) => home.stringToMorse(text) },
    morsenary: { button: "mrsnryDecode", decodeBytes: (data) => home.morsenaryToBytes(data, morsenarySetting.value), encodeBytes: (bytes) => home.bytesToMorsenary(bytes, morsenarySetting.value) },
};
const box = (id) => document.getElementById(`form-${id}`);
const label = (id) => box(id).closest(".card").querySelector(".card-label").textContent.trim();

const live = document.getElementById("liveTyping");
const chain = document.getElementById("chainDecoders");
const announcer = document.getElementById("convrtrsAnnounce");

// Live typing stops here, where the large data warning starts; the buttons still work up to the 1 million cap
const LIVE_LIMIT = 200000;

// The line under each box: where its text came from, or what's wrong with it, and its length
function setStatus(id, message = "", { error = false } = {}) {
    const card = box(id).closest(".card");
    const status = document.getElementById(`convrtrs-${id}-status`);
    status.textContent = message;
    status.classList.toggle("text-danger", error);
    box(id).setAttribute("aria-invalid", String(error));
    box(id).classList.toggle("is-invalid", error);
    const length = box(id).value.length;
    card.querySelector("[data-count]").textContent = `${length.toLocaleString()} character${length === 1 ? "" : "s"}`;
}

let announceTimer;
const announce = (message) => {
    clearTimeout(announceTimer);
    announceTimer = setTimeout(() => (announcer.textContent = message), 800);
};

// Decode one box to text and bytes, then fill every other box with whichever its format writes.
// With "Chain decoders" ticked, each decoder reads from the Text box instead of its own.
// Typing (live) reads the box being typed in, and reports problems under the box rather than in a toast.
function convertFrom(source, { typed = false } = {}) {
    const chained = !typed && source !== "text" && chain.checked;
    let input;

    if (typed) {
        input = box(source).value;
        if (input.trim() === "") {
            for (const id of Object.keys(formats)) {
                if (id !== source) {
                    box(id).value = "";
                }
                setStatus(id);
            }
            return;
        }
        if (input.length > LIVE_LIMIT) {
            setStatus(source, `Too long to convert as you type: use ${source === "text" ? "Encode" : "Decode"}`);
            return;
        }
    } else {
        const values = readToolInput({ input: chained ? "form-text" : `form-${source}` });
        if (!values) {
            return;
        }
        input = values.text;
    }

    let text;
    let bytes;
    try {
        if (formats[source].decodeBytes) {
            bytes = Uint8Array.from(formats[source].decodeBytes(input));
            text = toolkit.bytesToString(bytes);
        } else {
            text = formats[source].decode(input);
            bytes = new TextEncoder().encode(text);
        }
    } catch (e) {
        if (!typed) {
            showToast("Error", `An error occurred trying to decode the data: ${e.message}`, "danger");
        }
        setStatus(chained ? "text" : source, `Couldn't decode: ${e.message}`, { error: true });
        return;
    }

    for (const [id, format] of Object.entries(formats)) {
        if (id !== source) {
            box(id).value = format.encodeBytes ? format.encodeBytes(bytes) : format.encode(text);
            setStatus(id, `From ${label(source)}`);
        }
    }
    // Encoding this text wouldn't give the same bytes back, so the Text box says what it's showing
    if (!toolkit.isUtf8(bytes)) {
        setStatus("text", `From ${label(source)}. Not valid text, so one character per byte`);
    }
    setStatus(source, chained ? "Source, read from the Text box" : "Source");
    announce(`${Object.keys(formats).length - 1} formats updated from ${label(source)}`);
}

for (const [id, format] of Object.entries(formats)) {
    document.getElementById(format.button)?.addEventListener("click", () => convertFrom(id));

    // Live typing waits for a short pause, so long text isn't converted on every key
    let timer;
    box(id).addEventListener("input", () => {
        setStatus(id);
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
    if (!toolkit.isValidHex(hex.value)) {
        return;
    }
    hex.value = toolkit.bytesToHex(toolkit.hexToBytes(hex.value), hexDelimiter());
    setStatus("hex", document.getElementById("convrtrs-hex-status").textContent);
});

// Re-code Morsenary on delimiter change
morsenarySetting.addEventListener("change", function () {
    if (box("morsenary").value === "") {
        return;
    }
    document.getElementById("mrsnryDecode").click();
});

// Opened from a link with text to decode, such as the Exif reader's "Open in Convrtrs": #base64=<text>, or any other
// format on the page. The link's text only ever goes into a box as its value (never into the page as HTML), up to a
// set length, and is decoded as live typing would, with problems shown under the box. The address is then cleared, so
// reloading or sharing the page doesn't bring the text back.
const LINK_LIMIT = 10000;
const [linked] = [...new URLSearchParams(location.hash.slice(1))].filter(([id]) => Object.hasOwn(formats, id));
if (linked) {
    const [id, text] = linked;
    history.replaceState(null, "", location.pathname + location.search);
    if (text.length > LINK_LIMIT) {
        setStatus(id, `The link's text is too long to open: over ${LINK_LIMIT.toLocaleString()} characters`, { error: true });
    } else {
        box(id).value = text;
        convertFrom(id, { typed: true });
        if (box(id).getAttribute("aria-invalid") !== "true") {
            setStatus(id, "Source, opened from a link");
        }
        box(id).focus();
    }
}
