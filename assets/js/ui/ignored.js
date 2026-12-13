import { showToast } from "./toast.js";
import { downloadText } from "./download.js";

// The most ignored characters listed in order on the page; Copy and Download give them all
const SHOWN = 200;
// The most different characters counted on the page, most common first
const KINDS_SHOWN = 12;

/**
 * How an ignored character is shown: as itself, or as its code point if it can't be seen, such as a zero-width space.
 *
 * @param {string} item - The character, or a prefix such as 0b.
 * @returns {string} What to show.
 */
const showItem = (item) => (/^[\p{C}\p{Z}]$/u.test(item) ? `U+${item.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}` : item);

/**
 * Makes an element with a class and, optionally, its text (always as text, never as HTML).
 *
 * @param {string} tag - The element's tag name.
 * @param {string} className - Its classes.
 * @param {string} [text] - Its text.
 * @returns {HTMLElement} The element.
 */
function make(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

/**
 * Says how many items a decoder ignored, such as "6 other characters ignored". A prefix such as 0b makes them items.
 *
 * @param {string[]} items - Each item ignored, in order.
 * @returns {string} The sentence.
 */
export function ignoredSummary(items) {
    const noun = items.some((item) => item.length > 1) ? "item" : "character";
    return `${items.length.toLocaleString()} other ${noun}${items.length === 1 ? "" : "s"} ignored`;
}

/**
 * Removes the ignored characters panel from inside an element.
 *
 * @param {ParentNode} [within=document] - Where to look.
 * @returns {void}
 */
export function clearIgnored(within = document) {
    within.querySelectorAll(".ignored").forEach((panel) => panel.remove());
}

/**
 * Lists what a decoder ignored, after an element such as an input's status line: how many there are, then, when
 * opened, how many of each, the first of them in order, and Copy and Download for them all.
 *
 * @param {Element} after - The element the panel goes after.
 * @param {string[]} items - Each item ignored, in order.
 * @param {string} name - What was decoded, such as "Binary", for the downloaded file's name.
 * @returns {HTMLElement} The panel.
 */
export function showIgnored(after, items, name) {
    const all = items.join("");
    const panel = make("div", "ignored");
    panel.append(make("p", "ignored__head", ignoredSummary(items)));
    const details = make("details", "");
    details.append(make("summary", "btn btn-md btn-light", "Show them"));

    const counts = new Map();
    items.forEach((item) => counts.set(item, (counts.get(item) ?? 0) + 1));
    const kinds = [...counts].sort((a, b) => b[1] - a[1]);
    const list = make("ul", "ignored__kinds");
    list.setAttribute("aria-label", "How many of each");
    kinds.slice(0, KINDS_SHOWN).forEach(([item, count]) => list.append(make("li", "", `${showItem(item)} × ${count.toLocaleString()}`)));
    if (kinds.length > KINDS_SHOWN) {
        list.append(make("li", "", `and ${(kinds.length - KINDS_SHOWN).toLocaleString()} more`));
    }
    details.append(make("p", "ignored__label", "How many of each"), list);

    details.append(make("p", "ignored__label", "In the order they appear"),
        make("div", "ignored__order", items.slice(0, SHOWN).join("") + (items.length > SHOWN ? "…" : "")));
    if (items.length > SHOWN) {
        details.append(make("p", "", `The first ${SHOWN} of ${items.length.toLocaleString()} are shown. Copy and Download give them all.`));
    }

    const buttons = make("div", "d-flex flex-wrap gap-2");
    const copy = make("button", "btn btn-md btn-light", "Copy");
    copy.type = "button";
    copy.addEventListener("click", () => {
        navigator.clipboard?.writeText(all).then(
            () => showToast("Copied", `${ignoredSummary(items).replace(" ignored", "")} copied`, "convrtr", 3000),
            () => showToast("Error", "They couldn't be copied: your browser didn't allow it", "danger"),
        );
    });
    const download = make("button", "btn btn-md btn-light", "Download");
    download.type = "button";
    download.addEventListener("click", () => downloadText(`${name} ignored characters`, all));
    buttons.append(copy, download);
    details.append(buttons);

    panel.append(details);
    after.after(panel);
    return panel;
}

/**
 * Lists what a tool frame's reader ignored, under its input, as the format pages and the hex tools do. Give each run's
 * ignored items to set(), and pass show and clear to bindToolFrame as onResult and onClear. The list goes as soon as
 * the input changes, as it's for the text it came from.
 *
 * @param {string} inputId - The tool's input box's id, such as "reverseText".
 * @param {string} name - What was read, such as "Hex", for the downloaded file's name.
 * @returns {{set: (items: string[]) => void, show: () => void, clear: () => void}} The panel's controls.
 */
export function ignoredPanel(inputId, name) {
    const input = document.getElementById(inputId);
    const pane = input.closest(".tool-pane");
    let items = [];
    /**
     * Removes the list of ignored characters from under the input.
     *
     * @returns {void}
     */
    const clear = () => clearIgnored(pane);
    input.addEventListener("input", clear);
    return {
        set: (list) => {
            items = list;
        },
        show: () => {
            clear();
            if (items.length > 0) {
                showIgnored(pane.querySelector(".tool-pane__status"), items, name);
            }
        },
        clear,
    };
}
