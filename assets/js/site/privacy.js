// The privacy page's list of what this site has saved in the browser (privacy.md, .privacy-localstorage). Everything
// shown comes from storage, which can hold text typed into the site, so all of it is escaped before it goes in the page.
import { isLikelyJSON } from "../lib/strings.js";
import { escapeHtml } from "../ui/escape.js";

/**
 * Reads one saved item: a JSON object's fields (such as the theme's name and description), or the value as it is.
 *
 * @param {string} key - The item's key.
 * @param {string} value - What's saved under it.
 * @returns {{key: string, id?: string, name?: string, value?: string, description?: string}} The item.
 */
function readItem(key, value) {
    if (isLikelyJSON(value)) {
        try {
            return { key, ...JSON.parse(value) };
        } catch {
            // Not JSON after all: shown as it is
        }
    }
    return { key, value };
}

/**
 * One item in the list: its key, exactly as it's saved, and what it holds in plain words where there are some.
 *
 * @param {{key: string, id?: string, name?: string, value?: unknown, description?: string}} item - The item.
 * @returns {string} The row's HTML, with everything from storage escaped.
 */
function rowHtml({ key, id, name, value, description }) {
    let shown;
    if (id === "theme" || id === "legacy") {
        shown = escapeHtml(name ?? key) + (description ? ` — ${escapeHtml(description)}` : "");
    } else if (value === "true" || value === "false") {
        shown = value === "false" ? "Collapsed" : "Expanded";
    } else {
        shown = escapeHtml(typeof value === "string" ? value : JSON.stringify(value));
    }
    return `<div><dt><code>${escapeHtml(key)}</code></dt><dd>${shown}</dd></div>`;
}

/**
 * The whole list, laid out like Settings → Your data: every saved item, sorted by name, or a note that nothing's saved.
 *
 * @returns {string} The HTML.
 */
function storageHtml() {
    if (localStorage.length === 0) {
        return `<p class="settings-data__empty">Nothing from this site is saved in your browser right now.</p>`;
    }
    const items = Object.entries(localStorage)
        .map(([key, value]) => readItem(key, value))
        .sort((a, b) => a.key.toLowerCase().localeCompare(b.key.toLowerCase()));
    return `<dl class="settings-data__list privacy-saved__list">${items.map(rowHtml).join("")}</dl>`;
}

/**
 * How many items are saved, for the fold's summary: "1 item", "6 items", or "Nothing saved", as Settings words it.
 *
 * @param {number} count - How many items localStorage holds.
 * @returns {string} The count in words.
 */
function countText(count) {
    if (count === 0) {
        return "Nothing saved";
    }
    return `${count} ${count === 1 ? "item" : "items"}`;
}

const container = document.querySelector(".privacy-localstorage");
if (container) {
    container.innerHTML = storageHtml();
}
// The count shows in the fold's summary, so how much is saved can be seen before it's opened
const count = document.querySelector("[data-saved-count]");
if (count) {
    count.textContent = countText(localStorage.length);
}
