// The Convrtr Android app, which shows this site in a WebView and adds window.convrtrApp, a bridge to the app's own
// screens and features. In a browser there's no bridge, and everything here does nothing.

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
