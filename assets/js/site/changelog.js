// Search and sort on the changelog list (changelog.njk). The list is built 15 releases a page, grouped by year
// (partials/release-list.njk). A search or another order covers every release, so it reads them all from
// /changelog/releases.json and draws the results here, a page at a time with the same page links. The search, order and
// page go in the address (/changelog/?q=morse&sort=date&page=2), so they can be shared and the back button works.
// Clearing them puts back the page as it was built.
import { findReleases, pageOf, groupByYear, findSnippet } from "../lib/changelog.js";

const form = document.querySelector("[data-release-search]");
const input = document.getElementById("releaseSearch");
const sort = document.getElementById("releaseSort");
const status = document.querySelector("[data-release-status]");
const count = document.querySelector("[data-release-count]");
const clear = document.querySelector("[data-release-clear]");
const list = document.querySelector("[data-release-list]");
const pagesBox = document.querySelector("[data-release-pages]");

const PAGE_SIZE = 15;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The page as it was built, to put back when the search and order are cleared
const built = { list: list.innerHTML, pages: pagesBox.innerHTML, address: location.pathname };

let index;

/**
 * Loads every release and the tags' names, once.
 *
 * @returns {Promise<{tags: Record<string, {name: string, description: string}>, releases: Array<object>}>} The releases.
 */
function loadIndex() {
    index ??= fetch("/changelog/releases.json").then((response) => {
        if (!response.ok) {
            throw new Error(`the server said ${response.status}`);
        }
        return response.json();
    });
    return index;
}

/**
 * Makes an element with a class and text.
 *
 * @param {string} tag - The element's tag name.
 * @param {string} [className] - Its class.
 * @param {string} [text] - Its text.
 * @returns {HTMLElement} The element.
 */
function make(tag, className, text) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (text !== undefined) {
        element.textContent = text;
    }
    return element;
}

/**
 * Draws one release as partials/release-list.njk does, with the words around the search's match in its notes.
 *
 * @param {object} release - The release.
 * @param {Record<string, {name: string, description: string}>} tags - The tags' names and descriptions.
 * @param {string} query - The search.
 * @returns {HTMLLIElement} The release's row.
 */
function drawRelease(release, tags, query) {
    const row = make("li", "release");
    const link = make("a", "release__version", release.version);
    link.href = release.url;
    const [, month, day] = release.date.split("-");
    const date = make("time", "release__date", `${Number(day)} ${MONTHS[Number(month) - 1]}`);
    date.dateTime = release.date;
    const summary = make("p", "release__summary");
    release.summary.forEach((part, i) => {
        if (i > 0) {
            summary.append(" · ");
        }
        if (part.count) {
            summary.append(make("b", "", String(part.count)), " ");
        }
        summary.append(part.label);
    });
    row.append(link, date, summary);

    const snippet = query && !release.version.includes(query.trim()) ? findSnippet(release.text, query) : null;
    if (snippet) {
        const words = make("p", "release__snippet");
        words.append(snippet.before, make("mark", "", snippet.match), snippet.after);
        row.append(words);
    }
    if (release.tags.length) {
        const tagList = make("ul", "release__tags");
        tagList.setAttribute("aria-label", "Tags");
        for (const key of release.tags) {
            const tagLink = make("a", `release-tag badge-${key}`, tags[key]?.name ?? key);
            tagLink.href = `/changelog/tag/${encodeURIComponent(key)}/`;
            tagLink.title = tags[key]?.description ?? "";
            const item = make("li");
            item.append(tagLink);
            tagList.append(item);
        }
        row.append(tagList);
    }
    return row;
}

/**
 * The address for a page of results.
 *
 * @param {{query: string, order: string, page: number}} state - The search, order and page.
 * @returns {string} The address.
 */
function addressFor({ query, order, page }) {
    const params = new URLSearchParams();
    if (query) {
        params.set("q", query);
    }
    if (order !== "version") {
        params.set("sort", order);
    }
    if (page > 1) {
        params.set("page", String(page));
    }
    return `/changelog/?${params}`;
}

/**
 * Draws the page links as macros/pagination.njk does: Previous, first, the pages around this one, last and Next.
 *
 * @param {{query: string, order: string, page: number}} state - The search, order and page.
 * @param {number} pages - How many pages there are.
 * @returns {void}
 */
function drawPages(state, pages) {
    pagesBox.replaceChildren();
    if (pages < 2) {
        return;
    }
    const nav = make("nav", "px-2");
    nav.setAttribute("aria-label", "Changelog navigation");
    const ul = make("ul", "pagination flex-wrap");
    /**
     * One link in the page list, or the current page or a disabled arrow as plain text.
     *
     * @param {string} label - What it says, such as "2" or "Next".
     * @param {number} page - The page it goes to.
     * @param {{current?: boolean, disabled?: boolean, aria?: string}} [options] - Whether it's the current
     *   page, or can't be used, and a label for screen readers.
     * @returns {HTMLElement} The list item.
     */
    const item = (label, page, { current = false, disabled = false, aria } = {}) => {
        const li = make("li", `page-item${current ? " active" : ""}${disabled ? " disabled" : ""}`);
        const target = current || disabled ? make("span", "page-link", label) : make("a", "page-link", label);
        if (!current && !disabled) {
            target.href = addressFor({ ...state, page });
            target.dataset.page = String(page);
        }
        if (current) {
            target.setAttribute("aria-current", "page");
        }
        if (aria) {
            target.setAttribute("aria-label", aria);
        }
        li.append(target);
        ul.append(li);
    };
    item("Previous", state.page - 1, { disabled: state.page === 1 });
    if (state.page > 1) {
        item("«", 1, { aria: "Jump to first page" });
    }
    for (let page = Math.max(1, state.page - 1); page <= Math.min(pages, state.page + 2); page++) {
        item(String(page), page, { current: page === state.page });
    }
    if (state.page < pages) {
        item("»", pages, { aria: "Jump to last page" });
    }
    item("Next", state.page + 1, { disabled: state.page === pages });
    nav.append(ul);
    pagesBox.append(nav);
}

/**
 * The search, order and page in the address.
 *
 * @returns {{query: string, order: string, page: number}} The state.
 */
function readAddress() {
    const params = new URLSearchParams(location.search);
    const order = params.get("sort");
    return {
        query: (params.get("q") ?? "").trim(),
        order: ["version", "date", "oldest"].includes(order) ? order : "version",
        page: Number(params.get("page")) || 1,
    };
}

/**
 * Shows the list for a search, order and page: the page as it was built if there's no search and the usual order, or
 * the matching releases otherwise.
 *
 * @param {{query: string, order: string, page: number}} state - The search, order and page.
 * @returns {Promise<void>} Resolves once it's drawn.
 */
async function show(state) {
    if (!state.query && state.order === "version") {
        list.innerHTML = built.list;
        pagesBox.innerHTML = built.pages;
        status.hidden = true;
        return;
    }
    let data;
    try {
        data = await loadIndex();
    } catch (error) {
        index = undefined;
        count.textContent = `Couldn't load the releases to search, as ${error.message}: try again`;
        status.hidden = false;
        clear.hidden = !state.query;
        return;
    }
    const found = findReleases(data.releases, { query: state.query, sort: state.order });
    const { items, page, pages } = pageOf(found, state.page, PAGE_SIZE);
    const years = {};
    found.forEach((release) => {
        const year = release.date.slice(0, 4);
        years[year] = (years[year] ?? 0) + 1;
    });

    list.replaceChildren(...groupByYear(items).flatMap((group) => {
        const heading = make("h2", "release-list__year", `${group.year} `);
        heading.append(make("span", "", `${years[group.year]} release${years[group.year] === 1 ? "" : "s"}`));
        const rows = make("ol", "release-list__items");
        rows.append(...group.items.map((release) => drawRelease(release, data.tags, state.query)));
        return [heading, rows];
    }));
    drawPages({ ...state, page }, pages);

    status.hidden = !state.query;
    clear.hidden = !state.query;
    count.textContent = found.length
        ? `${found.length} release${found.length === 1 ? "" : "s"} match “${state.query}”`
        : `No releases match “${state.query}”: try fewer or other words`;
}

/**
 * Shows the list for what's in the search and order boxes, from the first page, and keeps the address in step.
 *
 * @param {boolean} [push=false] - Whether to add a step to the browser's history, rather than replace this one.
 * @returns {void}
 */
function update(push = false) {
    const state = { query: input.value.trim(), order: sort.value, page: 1 };
    const address = !state.query && state.order === "version" ? built.address : addressFor(state);
    history[push ? "pushState" : "replaceState"](null, "", address);
    show(state);
}

/**
 * Puts the search and order from the address in their boxes, and shows the list for them.
 *
 * @returns {void}
 */
function fromAddress() {
    const state = readAddress();
    input.value = state.query;
    sort.value = state.order;
    show(state);
}

form.hidden = false;
form.addEventListener("submit", (event) => event.preventDefault());

// Typing waits for a short pause, so each key doesn't redraw the list
let timer;
input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => update(), 200);
});
sort.addEventListener("change", () => update(true));
clear.addEventListener("click", () => {
    input.value = "";
    update(true);
    input.focus();
});

// Page links for results stay on this page, so the search isn't lost
pagesBox.addEventListener("click", (event) => {
    const link = event.target.closest("a[data-page]");
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) {
        return;
    }
    event.preventDefault();
    history.pushState(null, "", link.href);
    show(readAddress());
    form.scrollIntoView({ block: "start" });
});
window.addEventListener("popstate", fromAddress);

if (location.search) {
    fromAddress();
}
