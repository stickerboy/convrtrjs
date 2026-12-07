// Opening a format's own page (/convrtrs/<format>/) with text, from Convrtrs or another tool. Short text goes in the
// link: /convrtrs/binary/#binary=<text>, which also works from other sites, as Convrtrs' own links do. Longer text
// would make a very long address, so the link carries a one-off code instead, and the new page asks the page that
// opened it for the text over a BroadcastChannel. Either way the text stays in the browser: an address's # part isn't
// sent to the server, and the channel only reaches this site's other tabs.

// The most characters a link carries, and the most a page opens from one
export const LINK_LIMIT = 10000;
const CHANNEL = "convrtr-format-pages";
// How long a page waits for the text, and how long the page that opened it keeps offering it
const WAIT_MS = 2000;
const OFFER_MS = 5 * 60 * 1000;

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
 * The address of a format's page with text to open, as described above.
 *
 * @param {string} format - The format's id, such as "binary".
 * @param {string} text - The text to open, or "" for the page on its own.
 * @returns {string} The address.
 */
export function formatPageUrl(format, text) {
    const page = `/convrtrs/${format}/`;
    if (text === "") {
        return page;
    }
    if (text.length <= LINK_LIMIT || !answering()) {
        return `${page}#${new URLSearchParams({ [format]: text })}`;
    }
    const code = crypto.randomUUID();
    offers.set(code, text);
    setTimeout(() => offers.delete(code), OFFER_MS);
    return `${page}#from=${code}`;
}

/**
 * Keeps a link to a format's page pointing at the text it should open, updated as it's used (clicked, middle-clicked,
 * opened from the keyboard or its menu), so it always carries the text as it is then.
 *
 * @param {HTMLAnchorElement} link - The link.
 * @param {string} format - The format's id, such as "binary".
 * @param {() => string} text - Gives the text to open.
 * @returns {void}
 */
export function bindFormatLink(link, format, text) {
    const update = () => {
        link.href = formatPageUrl(format, text());
    };
    // It has an address from the start, so it acts as a link (a pointer, and reachable with Tab) before it's used
    update();
    for (const type of ["pointerdown", "keydown", "contextmenu", "click"]) {
        link.addEventListener(type, update);
    }
}

/**
 * Reads the text a format's page was opened with, and clears it from the address, so reloading or sharing the page
 * doesn't bring it back. A + in a Base64 link is read as a digit, not a space.
 *
 * @param {string} format - The page's format id, such as "binary".
 * @returns {Promise<{text: string}|{error: string}|null>} The text, what went wrong, or null if it wasn't opened with any.
 */
export async function openedText(format) {
    const hash = location.hash.slice(1);
    const params = new URLSearchParams(format === "base64" ? hash.replace(/\+/g, "%2B") : hash);
    const text = params.get(format);
    const code = params.get("from");
    if (text === null && code === null) {
        return null;
    }
    history.replaceState(null, "", location.pathname + location.search);

    if (text !== null) {
        return text.length > LINK_LIMIT
            ? { error: `The link's text is too long to open: over ${LINK_LIMIT.toLocaleString()} characters` }
            : { text };
    }
    if (typeof BroadcastChannel !== "function") {
        return { error: "Your browser couldn't pass the text over: copy and paste it instead" };
    }
    const asking = new BroadcastChannel(CHANNEL);
    return new Promise((resolve) => {
        const timer = setTimeout(() => {
            asking.close();
            resolve({ error: "The text is no longer available, as the page it came from has closed or already passed it over: open it from there again, or copy and paste it" });
        }, WAIT_MS);
        asking.addEventListener("message", ({ data }) => {
            if (data?.type === "text" && data.code === code) {
                clearTimeout(timer);
                asking.close();
                resolve({ text: String(data.text) });
            }
        });
        asking.postMessage({ type: "request", code });
    });
}
