// The Convrtr Android app, which shows this site in a WebView and adds window.convrtrApp, a bridge to the app's own
// screens and features. In a browser there's no bridge, and everything here does nothing.
//
// What the site asks of the bridge:
//   openSettings()                    opens the app's settings screen
//   saveFile(name, type, base64)      saves a file the site made, as a browser would download it
//   takeSharedText()                  the text shared to the app, once, for a page opened with #shared (or "")

/**
 * The app's bridge, if the page is inside the app.
 *
 * @param {object} [win] - The window to look in.
 * @returns {object|null} window.convrtrApp, or null in a browser.
 */
export function appBridge(win = globalThis) {
    const bridge = win?.convrtrApp;
    return bridge && typeof bridge.openSettings === "function" ? bridge : null;
}

/**
 * Whether the page is inside the Android app.
 *
 * @param {object} [win] - The window to look in.
 * @returns {boolean} True in the app.
 */
export function inApp(win = globalThis) {
    return appBridge(win) !== null;
}

/**
 * One of the bridge's methods, if the page is in the app and its version of the app has it.
 *
 * @param {string} name - The method, such as "saveFile".
 * @param {object} [win] - The window to look in.
 * @returns {Function|null} The method, bound to the bridge, or null.
 */
export function appMethod(name, win = globalThis) {
    const bridge = appBridge(win);
    return bridge && typeof bridge[name] === "function" ? bridge[name].bind(bridge) : null;
}

/**
 * Opens the app's own settings screen.
 *
 * @param {object} [win] - The window to look in.
 * @returns {boolean} True if the app opened it, false in a browser.
 */
export function openAppSettings(win = globalThis) {
    const bridge = appBridge(win);
    if (!bridge) {
        return false;
    }
    bridge.openSettings();
    return true;
}

/**
 * Takes the text shared to the app (from another app's Share, or the text-selection menu). The app gives it once, so
 * reloading the page doesn't bring it back.
 *
 * @param {object} [win] - The window to look in.
 * @returns {string|null} The text, or null in a browser or if there's none.
 */
export function takeSharedText(win = globalThis) {
    const take = appMethod("takeSharedText", win);
    const text = take ? take() : null;
    return typeof text === "string" && text !== "" ? text : null;
}
