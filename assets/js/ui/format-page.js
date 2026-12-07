import * as toolkit from "../lib/toolkit.js";
import { bindToolFrame, withNote } from "./tool-frame.js";
import { showIgnored, clearIgnored } from "./ignored.js";
import { openedText } from "./format-link.js";
import { showToast } from "./toast.js";

/**
 * Wires up one of Convrtrs' format pages (/convrtrs/<id>/), such as Binary: a tool frame with Decode and Encode
 * buttons, its settings, and output tabs for the result in every format. The page's own format is written with its
 * settings; the other tabs as Convrtrs writes them. It lists anything the decoder ignored under the input, and opens
 * the text the page was opened with (see ui/format-link.js).
 *
 * The page's buttons are <id>Decode and <id>Encode, and its tabs come from the toolFrame macro.
 *
 * @param {object} options
 * @param {string} options.id - The page's id, such as "binary", which starts its elements' ids.
 * @param {string} options.name - What it's called, such as "Binary".
 * @param {string} options.tab - Its own output tab, such as "Binary" or "Hex".
 * @param {(text: string) => {bytes: Uint8Array, other?: string[], note?: string}} options.decode - Reads the input as
 *   bytes, with anything it ignored, and anything to say about it.
 * @param {(bytes: Uint8Array) => string} options.encode - Writes bytes in the page's format, with its settings.
 * @param {(result: string) => string} [options.encodeNote] - Anything to say about what encode wrote.
 * @param {(mode: "decode"|"encode") => Array<string|{value: string}>} options.flow - The line above the result.
 * @param {string[]} [options.watch] - Ids of the settings, so changing one updates the result.
 * @returns {void}
 */
export function bindFormatPage({ id, name, tab, decode, encode, encodeNote, flow, watch = [] }) {
    const input = document.getElementById(`${id}Text`);
    const frame = input.closest("[data-tool-frame]");
    const pane = input.closest(".tool-pane");
    const ownTab = frame.querySelector(`[data-output-tabs] [data-tab="${tab}"]`);

    // What the last run did, for the flow line and the list of ignored characters
    let mode = "decode";
    let lastMode = "decode";
    let ignored = [];

    /**
     * The result in every format, one per output tab, all from the bytes themselves.
     *
     * @param {Uint8Array} bytes - The bytes.
     * @returns {Record<string, string>} Each tab's text.
     */
    const results = (bytes) => ({
        Text: toolkit.bytesToString(bytes),
        Binary: toolkit.bytesToBinary(bytes),
        Hex: toolkit.bytesToHex(bytes, " "),
        Base64: toolkit.bytesToBase64(bytes),
        Decimal: toolkit.bytesToDecimal(bytes),
        [tab]: encode(bytes),
    });

    bindToolFrame({
        id,
        modes: [
            {
                button: `${id}Decode`,
                run: (text) => {
                    mode = "decode";
                    ignored = [];
                    const { bytes, other = [], note = "" } = decode(text);
                    ignored = other;
                    return withNote(results(bytes), note);
                },
            },
            {
                button: `${id}Encode`,
                run: (text) => {
                    mode = "encode";
                    ignored = [];
                    const all = results(new TextEncoder().encode(text));
                    return withNote(all, encodeNote?.(all[tab]) ?? "");
                },
            },
        ],
        watch,
        flow: () => flow(mode),
        errorPrefix: `Couldn't convert the ${name === "Base64" ? name : name.toLowerCase()}`,
        onResult: () => {
            clearIgnored(pane);
            if (ignored.length > 0) {
                showIgnored(pane.querySelector(".tool-pane__status"), ignored, name);
            }
            // Encode shows the page's own tab the first time it runs, as that's what it made; after that, the tab
            // chosen stays
            if (mode === "encode" && lastMode !== "encode") {
                ownTab?.click();
            }
            lastMode = mode;
        },
        onClear: () => clearIgnored(pane),
    });

    // The list is for the input it came from, so it goes as soon as the input changes
    input.addEventListener("input", () => clearIgnored(pane));

    // Opened from Convrtrs, or a link, with text to decode
    openedText(id).then((opened) => {
        if (opened?.error) {
            showToast("Couldn't open the text", opened.error, "danger");
        } else if (opened) {
            input.value = opened.text;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            document.getElementById(`${id}Decode`).click();
            input.focus();
        }
    });
}
