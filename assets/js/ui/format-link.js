// Opening another page with text, from Convrtrs or another tool: a format's own page (/convrtrs/<format>/), or a
// tool with its settings, such as the Caesar cipher with a shift of 13. Short text goes in the link:
// /convrtrs/binary/#binary=<text>, or /ciphers/caesar/#shift=13&text=<text>, which also works from other sites, as
// Convrtrs' own links do. Longer text would make a very long address, so the link carries a one-off code instead, and
// the new page asks the page that opened it for the text over a BroadcastChannel. Either way the text stays in the
// browser: an address's # part isn't sent to the server, and the channel only reaches this site's other tabs.
// The Android app opens links in the same view, so the page that opened one has gone by the time the new one asks:
// there the text waits in session storage instead, which only this view can read. The app can also open a page with
// #shared, for text shared to it (see ui/app.js).
import { showToast } from "./toast.js";
import { inApp, takeSharedText } from "./app.js";

// The most characters a link carries, and the most a page opens from one
export const LINK_LIMIT = 10000;
const CHANNEL = "convrtr-format-pages";
// How long a page waits for the text, and how long the page that opened it keeps offering it
const WAIT_MS = 2000;
const OFFER_MS = 5 * 60 * 1000;

// Where the app keeps a long link's text: one at a time, as only the last link followed matters
export const STORED_LINK = "convrtrLinkText";

const offers = new Map();
let channel;

/**
 * Starts answering other tabs that ask for text this page offered, once.
 *
 * @returns {BroadcastChannel|null} The channel, or null in a browser without BroadcastChannel.
 */
function answering() {
    if (channel === undefined) {
        channel = typeof BroadcastChannel === "function" ? new BroadcastChannel(CHANNEL) : null;
        channel?.addEventListener("message", ({ data }) => {
            if (data?.type === "request" && offers.has(data.code)) {
                channel.postMessage({ type: "text", code: data.code, text: offers.get(data.code) });
                offers.delete(data.code);
            }
        });
    }
    return channel;
}

/**
 * Keeps a long link's text in session storage for the page it opens, in the app.
 *
 * @param {string} code - The link's one-off code.
 * @param {string} text - The text.
 * @param {Storage} [storage] - Where to keep it.
 * @returns {boolean} True if it was kept, false if storage refused (when it's full, say).
 */
export function storeLinkText(code, text, storage = globalThis.sessionStorage) {
    try {
        storage.setItem(STORED_LINK, JSON.stringify({ code, text }));
        return true;
    } catch {
        return false;
    }
}

/**
 * Takes a long link's text from session storage, if it's the one this link's code is for.
 *
 * @param {string} code - The link's one-off code.
 * @param {Storage} [storage] - Where it was kept.
 * @returns {string|null} The text, or null if there isn't any for this code.
 */
export function takeStoredLinkText(code, storage = globalThis.sessionStorage) {
    try {
        const stored = JSON.parse(storage.getItem(STORED_LINK));
        if (stored?.code !== code || typeof stored.text !== "string") {
            return null;
        }
        storage.removeItem(STORED_LINK);
        return stored.text;
    } catch {
        return null;
    }
}

/**
 * The address of a page with text to open, as described above, keeping any settings already in its # part.
 *
 * @param {string} address - The page, with any settings, such as "/ciphers/caesar/#shift=13".
 * @param {string} key - What the text is called in the link, such as "binary" or "text".
 * @param {string} text - The text to open, or "" for the page with only its settings.
 * @returns {string} The address.
 */
export function pageUrl(address, key, text) {
    const [page, hash = ""] = address.split("#");
    const params = new URLSearchParams(hash);
    if (text !== "") {
        const code = text.length > LINK_LIMIT ? crypto.randomUUID() : null;
        if (code && inApp() && storeLinkText(code, text)) {
            params.set("from", code);
        } else if (code && answering()) {
            offers.set(code, text);
            setTimeout(() => offers.delete(code), OFFER_MS);
            params.set("from", code);
        } else {
            params.set(key, text);
        }
    }
    const rest = params.toString();
    return rest ? `${page}#${rest}` : page;
}

/**
 * The address of a format's own page with text to open.
 *
 * @param {string} format - The format's id, such as "binary".
 * @param {string} text - The text to open, or "" for the page on its own.
 * @returns {string} The address.
 */
export function formatPageUrl(format, text) {
    return pageUrl(`/convrtrs/${format}/`, format, text);
}

/**
 * Keeps a link to a page pointing at the text it should open, updated as it's used (clicked, middle-clicked, opened
 * from the keyboard or its menu), so it always carries the text as it is then.
 *
 * @param {HTMLAnchorElement} link - The link.
 * @param {string} key - What the text is called in the link, such as "text".
 * @param {() => string} text - Gives the text to open.
 * @param {string} [address] - The page, with any settings; the link's own address if not given.
 * @returns {void}
 */
export function bindPageLink(link, key, text, address = link.getAttribute("href")) {
    /**
     * Points the link at the page, with the text as it is now.
     *
     * @returns {void}
     */
    const update = () => {
        link.href = pageUrl(address, key, text());
    };
    // It has an address from the start, so it acts as a link (a pointer, and reachable with Tab) before it's used
    update();
    for (const type of ["pointerdown", "keydown", "contextmenu", "click"]) {
        link.addEventListener(type, update);
    }
}

/**
 * Keeps a link to a format's own page pointing at the text it should open (see bindPageLink).
 *
 * @param {HTMLAnchorElement} link - The link.
 * @param {string} format - The format's id, such as "binary".
 * @param {() => string} text - Gives the text to open.
 * @returns {void}
 */
export function bindFormatLink(link, format, text) {
    bindPageLink(link, format, text, `/convrtrs/${format}/`);
}

/**
 * Waits until every script on the page has run, so text and settings from a link come after the saved ones
 * (site/preferences.js), not before.
 *
 * @returns {Promise<void>} Resolves once the page has loaded.
 */
function loaded() {
    // Page scripts run once the page is "interactive", before DOMContentLoaded; load is there in case that's passed
    return document.readyState === "complete"
        ? Promise.resolve()
        : new Promise((resolve) => {
            document.addEventListener("DOMContentLoaded", () => resolve(), { once: true });
            window.addEventListener("load", () => resolve(), { once: true });
        });
}

/**
 * Reads the text and settings a page was opened with, and clears them from the address, so reloading or sharing the
 * page doesn't bring them back. A + in a Base64 link is read as a digit, not a space.
 *
 * @param {string} key - What the text is called in the link, such as "binary" or "text".
 * @param {string[]} [names] - The settings the page takes from a link, such as ["shift"].
 * @returns {Promise<{text: string, settings: Record<string, string>, error?: string}|null>} The text ("" if there was
 *   only settings), the settings, and what went wrong, if anything; or null if it wasn't opened with either.
 */
export async function openedText(key, names = []) {
    const hash = location.hash.slice(1);
    const params = new URLSearchParams(key === "base64" ? hash.replace(/\+/g, "%2B") : hash);
    const text = params.get(key);
    const code = params.get("from");
    const shared = params.has("shared");
    const settings = Object.fromEntries(names.filter((name) => params.has(name)).map((name) => [name, params.get(name)]));
    if (text === null && code === null && !shared && Object.keys(settings).length === 0) {
        return null;
    }
    history.replaceState(null, "", location.pathname + location.search);
    await loaded();

    if (shared) {
        const sharedText = takeSharedText();
        return sharedText === null
            ? { text: "", settings, error: "The shared text is no longer available: share it to Convrtr again" }
            : { text: sharedText, settings };
    }

    if (text !== null) {
        return text.length > LINK_LIMIT
            ? { text: "", settings, error: `The link's text is too long to open: over ${LINK_LIMIT.toLocaleString()} characters` }
            : { text, settings };
    }
    if (code === null) {
        return { text: "", settings };
    }
    const stored = takeStoredLinkText(code);
    if (stored !== null) {
        return { text: stored, settings };
    }
    if (typeof BroadcastChannel !== "function") {
        return { text: "", settings, error: "Your browser couldn't pass the text over: copy and paste it instead" };
    }
    const asking = new BroadcastChannel(CHANNEL);
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            asking.close();
            resolve({ text: "", settings, error: "The text is no longer available, as the page it came from has closed or already passed it over: open it from there again, or copy and paste it" });
        }, WAIT_MS);
        asking.addEventListener("message", ({ data }) => {
            if (data?.type === "text" && data.code === code) {
                clearTimeout(timer);
                asking.close();
                resolve({ text: String(data.text), settings });
            }
        });
        asking.postMessage({ type: "request", code });
    });
}

/**
 * Opens the text and settings a page was opened with in its tool: sets the settings, puts the text in the input and
 * runs the tool, or says what went wrong. It does the same for a link followed while the page is already open, such
 * as text shared to the Android app while it shows this page.
 *
 * @param {object} options
 * @param {string} [options.key] - What the text is called in the link.
 * @param {string[]} [options.settings] - The settings the page takes from a link, such as ["shift"].
 * @param {(settings: Record<string, string>) => void} [options.apply] - Sets the tool's settings from the link's.
 * @param {HTMLTextAreaElement} options.input - The tool's input.
 * @param {HTMLButtonElement} options.button - The button that runs it.
 * @returns {Promise<void>} Resolves once it's open.
 */
export async function openInto({ key = "text", settings = [], apply = () => {}, input, button }) {
    /**
     * Opens the text and settings in the page's address, if it has any.
     *
     * @returns {Promise<void>} Resolves once it's open.
     */
    const open = async () => {
        const opened = await openedText(key, settings);
        if (!opened) {
            return;
        }
        apply(opened.settings);
        if (opened.error) {
            showToast("Couldn't open the text", opened.error, "danger");
        } else if (opened.text !== "") {
            input.value = opened.text;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            button.click();
            input.focus();
        }
    };
    window.addEventListener("hashchange", open);
    await open();
}
