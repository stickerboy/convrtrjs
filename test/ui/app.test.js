import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { appBridge, inApp, openAppSettings } from "../../assets/js/ui/app.js";

/**
 * A window inside the app, with a bridge that counts how often its settings were opened.
 *
 * @returns {{convrtrApp: {opened: number, openSettings: Function}}} The window.
 */
const appWindow = () => ({
    convrtrApp: {
        opened: 0,
        /**
         * Counts an opening.
         *
         * @returns {void}
         */
        openSettings() {
            this.opened++;
        },
    },
});

describe("Android app bridge", () => {
    it("finds the bridge only when the app has added it", () => {
        const win = appWindow();
        assert.equal(appBridge(win), win.convrtrApp);
        assert.ok(inApp(win));
        assert.equal(appBridge({}), null);
        assert.ok(!inApp({}));
        assert.ok(!inApp({ convrtrApp: {} }), "a bridge without openSettings isn't the app");
        assert.ok(!inApp(null));
    });

    it("is not in the app under Node", () => {
        assert.ok(!inApp());
    });

    it("opens the app's settings through the bridge", () => {
        const win = appWindow();
        assert.equal(openAppSettings(win), true);
        assert.equal(win.convrtrApp.opened, 1);
        assert.equal(openAppSettings({}), false);
    });
});
