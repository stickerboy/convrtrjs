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
 * One row of the table: the item's key, and what it holds in plain words where there are some.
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
    return `<tr>
        <th scope="row"><span class="display-6 fs-6 fw-normal">${escapeHtml(key.charAt(0).toUpperCase() + key.slice(1))}</span></th>
        <td>${shown}</td>
    </tr>`;
}

/**
 * The whole list: a table of every saved item, sorted by name, or a note that nothing's saved.
 *
 * @returns {string} The HTML.
 */
function storageHtml() {
    if (localStorage.length === 0) {
        return `<div class="alert alert-info mb-0" role="alert">You have no local storage items stored for our site at this time.</div>`;
    }
    const items = Object.entries(localStorage)
        .map(([key, value]) => readItem(key, value))
        .sort((a, b) => (a.name ?? a.key).toLowerCase().localeCompare((b.name ?? b.key).toLowerCase()));
    return `<div class="table-responsive">
        <table class="table table-striped mb-0">
            <thead class="table-convrtr">
                <tr>
                    <th scope="col" class="col-4">Storage item</th>
                    <th scope="col">Value</th>
                </tr>
            </thead>
            <tbody class="active" id="lsResults">${items.map(rowHtml).join("")}</tbody>
        </table>
    </div>`;
}

const container = document.querySelector(".privacy-localstorage");
if (container) {
    container.innerHTML = storageHtml();
}
