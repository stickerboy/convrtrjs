// Make every tool available in the browser console as convrtr.*, e.g. convrtr.atbashCipher("Hello")
// lib/ holds the pure functions; the image and URL helpers from ui/ are included too, e.g. convrtr.getURLParameter("t")
// They're loaded once the page has finished loading, when the browser is idle, as lib/index.js brings in every library
// and its data, which the page itself doesn't need.

/**
 * Loads every library and puts it on window.convrtr.
 *
 * @returns {Promise<void>} Once convrtr is ready.
 */
async function loadConsole() {
    const [lib, image, url] = await Promise.all([import("../lib/index.js"), import("../ui/image.js"), import("../ui/url.js")]);
    window.convrtr = Object.freeze({ ...lib, ...image, ...url });
}

/**
 * Loads the console's libraries when the browser is next idle, or soon after where it can't say when that is.
 *
 * @returns {void}
 */
function whenIdle() {
    if ("requestIdleCallback" in window) {
        requestIdleCallback(() => loadConsole(), { timeout: 3000 });
    } else {
        setTimeout(loadConsole, 1000);
    }
}

if (document.readyState === "complete") {
    whenIdle();
} else {
    window.addEventListener("load", whenIdle, { once: true });
}
