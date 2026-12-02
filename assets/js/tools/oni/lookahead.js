import { lookahead } from '../../lib/oni/lookahead.js';
import { matchFileHeader, HEADER_LENGTH } from '../../lib/files/check.js';
import { bytesToHex, bytesToBase64, bytesToString, hexToBytes } from '../../lib/toolkit.js';
import { bindToolFrame, withNote, escapeHtml } from '../../ui/tool-frame.js';

const format = document.getElementById("lookaheadFormat");
const node = document.getElementById("lookaheadText");
const key = document.getElementById("lookaheadText2");
const output = document.getElementById("lookaheadResults");

// File types the browser can show as an image, by File check's first extension for them
const IMAGE_TYPES = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp", bmp: "image/bmp" };
// Smaller images are shown bigger, with their pixels kept sharp, up to this width
const PREVIEW_WIDTH = 320;

/**
 * Reads the data node as bytes, one character per byte, as lookahead takes them.
 *
 * @param {string} text - The data node, as written.
 * @param {string} written - How it's written: "base64", "hex" or "text".
 * @returns {string} The bytes, one character each.
 * @throws {Error} If the data node isn't valid in that format.
 */
function readNode(text, written) {
    if (written === "hex") {
        // A character at a time, as a long data node has too many bytes to pass to fromCharCode at once
        return hexToBytes(text).map((byte) => String.fromCharCode(byte)).join("");
    }
    if (written === "text") {
        if (/[^\u0000-ÿ]/.test(text)) {
            throw new Error("as text, a data node can only have characters with codes up to 255, one per byte. Choose Base64 or hex for other data");
        }
        return text;
    }
    const base64 = text.replace(/\s/g, "");
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(base64) || base64.length % 4 === 1) {
        throw new Error("the data node isn't valid Base64. If it's hex or text, choose that in \"Data node is\"");
    }
    return atob(base64);
}

/**
 * Runs Lookahead and gives the result in each tab, keeping the bytes for the file strip and preview. The frame gives
 * the data node, then the key; lookahead takes them the other way round.
 *
 * @param {string} text - The data node, as written.
 * @param {string} keyText - The key.
 * @returns {NotedResult} Each tab's text and the bytes, with a note when a last byte was left out.
 */
function run(text, keyText) {
    if (keyText === "") {
        throw new Error("the key can't be empty");
    }
    const nodeBytes = readNode(text, format.value);
    const result = lookahead(keyText, nodeBytes);
    const bytes = Uint8Array.from(result, (char) => char.charCodeAt(0));
    return withNote({
        Hex: bytesToHex(bytes, " "),
        Base64: bytesToBase64(bytes),
        Text: bytesToString(bytes),
        bytes,
    }, nodeBytes.length % 2 ? "The data node has an odd number of bytes, so the last one was left out" : "");
}

// What the result starts like, "Save as file", and the preview, after the result
const extra = document.createElement("div");
extra.className = "lookahead-file";
extra.hidden = true;
output.after(extra);
let previewUrl = null;

/**
 * Takes away the file strip and preview, and frees the preview's image.
 *
 * @returns {void}
 */
function clearFile() {
    extra.hidden = true;
    extra.replaceChildren();
    if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
    }
}

/**
 * Says what file type the result starts like, offers to save its bytes, and shows it when it's an image.
 *
 * @param {{bytes: Uint8Array}} result - The result, with its bytes.
 * @returns {void}
 */
function showFile({ bytes }) {
    clearFile();
    if (bytes.length === 0) {
        return;
    }
    const match = matchFileHeader(bytes.subarray(0, HEADER_LENGTH));
    const extension = match?.extensions[0] ?? "bin";
    const type = IMAGE_TYPES[extension];
    const blob = new Blob([bytes], { type: type ?? "application/octet-stream" });

    extra.innerHTML = `<div class="lookahead-file__strip${match ? " lookahead-file__strip--known" : ""}">` +
        `<span>${match ? `Starts like a <strong>${escapeHtml(match.name)}</strong> (.${escapeHtml(extension)})` : "Not a file type File check knows"}</span>` +
        `<button type="button" class="btn btn-light btn-icon-text" data-save-file><i class="bi bi-file-earmark-arrow-down" aria-hidden="true"></i>Save as file</button></div>`;
    extra.querySelector("[data-save-file]").addEventListener("click", () => {
        const link = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `lookahead-result.${extension}` });
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    });

    if (type) {
        previewUrl = URL.createObjectURL(blob);
        const figure = document.createElement("figure");
        figure.className = "lookahead-file__preview";
        const image = Object.assign(document.createElement("img"), { src: previewUrl, alt: "The result, shown as an image" });
        const caption = document.createElement("figcaption");
        caption.textContent = "Preview";
        image.addEventListener("load", () => {
            caption.textContent = `Preview: ${image.naturalWidth} × ${image.naturalHeight}`;
            // A small image is shown a whole number of times bigger; a bigger one at its own size, or the box's width
            if (image.naturalWidth < PREVIEW_WIDTH / 2) {
                image.style.width = `${image.naturalWidth * Math.floor(PREVIEW_WIDTH / image.naturalWidth)}px`;
            }
        });
        image.addEventListener("error", () => {
            figure.replaceChildren(Object.assign(document.createElement("figcaption"), {
                textContent: "It starts like an image, but the browser couldn't draw it, so part of it may be wrong. Save it to look at it in another app.",
            }));
        });
        figure.append(image, caption);
        extra.append(figure);
    }
    extra.hidden = false;
}

// The data node box says what it expects, following "Data node is"
const PLACEHOLDERS = { base64: "The data node, as Base64", hex: "The data node, as hex", text: "The data node, as text" };
format.addEventListener("change", () => (node.placeholder = PLACEHOLDERS[format.value]));

bindToolFrame({
    id: "lookahead",
    modes: [{ button: "lookaheadRun", run }],
    watch: ["lookaheadFormat"],
    flow: () => ["Lookahead with a ", { value: `${Array.from(key.value).length.toLocaleString()}-character` }, " key"],
    moveTab: "Base64",
    onResult: showFile,
    onClear: clearFile,
    errorPrefix: "Couldn't run Lookahead",
});
