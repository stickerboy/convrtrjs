import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { appBridge, appMethod, inApp, openAppSettings, SHARED_FILE, takeSharedFile, takeSharedText } from "../../assets/js/ui/app.js";
import { blobToBase64, downloadText, saveFile } from "../../assets/js/ui/download.js";
import { storeLinkText, takeStoredLinkText } from "../../assets/js/ui/format-link.js";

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

describe("Android app bridge methods", () => {
    it("gives a method only if the app has it", () => {
        const win = appWindow();
        assert.equal(appMethod("saveFile", win), null, "this app has no saveFile");
        win.convrtrApp.saveFile = function (name) {
            return `${this === win.convrtrApp} ${name}`;
        };
        assert.equal(appMethod("saveFile", win)("a.txt"), "true a.txt", "bound to the bridge");
        assert.equal(appMethod("saveFile", {}), null, "not in a browser");
    });

    it("takes shared text once, and treats none as null", () => {
        const win = appWindow();
        const queue = ["shared text", ""];
        win.convrtrApp.takeSharedText = () => queue.shift() ?? null;
        assert.equal(takeSharedText(win), "shared text");
        assert.equal(takeSharedText(win), null, "an empty string is nothing shared");
        assert.equal(takeSharedText(win), null);
        assert.equal(takeSharedText({}), null, "not in a browser");
    });

    it("takes a shared file from the app, with its name and type", async () => {
        const asked = [];
        /**
         * The app serving a photo once, then nothing.
         *
         * @param {string} address - What was fetched.
         * @returns {Promise<Response>} The photo, or not found.
         */
        const fetcher = async (address) => {
            asked.push(address);
            return asked.length === 1
                ? new Response(new Uint8Array([0xff, 0xd8, 0xff]), {
                    headers: { "Content-Type": "image/jpeg", "X-File-Name": encodeURIComponent("Café photo.jpg") },
                })
                : new Response(null, { status: 404 });
        };
        const file = await takeSharedFile(appWindow(), fetcher);
        assert.equal(file.name, "Café photo.jpg");
        assert.equal(file.type, "image/jpeg");
        assert.deepEqual([...new Uint8Array(await file.arrayBuffer())], [0xff, 0xd8, 0xff]);
        assert.equal(await takeSharedFile(appWindow(), fetcher), null, "already taken");
        assert.deepEqual(asked, [SHARED_FILE, SHARED_FILE]);
    });

    it("has no shared file in a browser, or when fetching fails", async () => {
        let fetched = false;
        assert.equal(await takeSharedFile({}, async () => { fetched = true; }), null);
        assert.ok(!fetched, "a browser doesn't ask");
        assert.equal(await takeSharedFile(appWindow(), async () => { throw new TypeError("Failed to fetch"); }), null);
    });

    it("names a shared file that came without one", async () => {
        const file = await takeSharedFile(appWindow(), async () => new Response("hi", { headers: { "Content-Type": "text/plain" } }));
        assert.equal(file.name, "Shared file");
    });
});

describe("Saving files in the app", () => {
    it("hands the file to the app as Base64, with its name and type", async () => {
        const calls = [];
        globalThis.convrtrApp = { openSettings() {}, saveFile: (...args) => calls.push(args) };
        try {
            await downloadText("notes", "Héllo");
            await saveFile("data.bin", new Blob([new Uint8Array([0, 255, 16])]));
        } finally {
            delete globalThis.convrtrApp;
        }
        assert.deepEqual(calls, [
            ["notes.txt", "text/plain;charset=utf-8", Buffer.from("Héllo").toString("base64")],
            ["data.bin", "application/octet-stream", "AP8Q"],
        ]);
    });

    it("reads any file as Base64", async () => {
        assert.equal(await blobToBase64(new Blob(["Convrtr"])), "Q29udnJ0cg==");
        assert.equal(await blobToBase64(new Blob([])), "");
    });
});

describe("Long links in the app", () => {
    /**
     * A stand-in for session storage.
     *
     * @param {boolean} [full] - Whether it refuses to save anything.
     * @returns {Storage} The storage.
     */
    const storage = (full = false) => {
        const items = new Map();
        return {
            /**
             * Reads an item.
             *
             * @param {string} key - The item's key.
             * @returns {string|null} Its value, or null if there isn't one.
             */
            getItem: (key) => items.get(key) ?? null,
            /**
             * Saves an item, unless it's full.
             *
             * @param {string} key - The item's key.
             * @param {string} value - Its value.
             * @returns {void}
             */
            setItem(key, value) {
                if (full) {
                    throw new Error("QuotaExceededError");
                }
                items.set(key, value);
            },
            /**
             * Removes an item.
             *
             * @param {string} key - The item's key.
             * @returns {boolean} Whether there was one.
             */
            removeItem: (key) => items.delete(key),
        };
    };

    it("keeps the text for the link's code, and gives it once", () => {
        const store = storage();
        assert.ok(storeLinkText("abc", "long text", store));
        assert.equal(takeStoredLinkText("other", store), null, "another link's code");
        assert.equal(takeStoredLinkText("abc", store), "long text");
        assert.equal(takeStoredLinkText("abc", store), null, "already taken");
    });

    it("keeps only the last link's text", () => {
        const store = storage();
        storeLinkText("one", "first", store);
        storeLinkText("two", "second", store);
        assert.equal(takeStoredLinkText("one", store), null);
        assert.equal(takeStoredLinkText("two", store), "second");
    });

    it("says when storage is full, so the link can carry the text another way", () => {
        assert.equal(storeLinkText("abc", "text", storage(true)), false);
        assert.equal(takeStoredLinkText("abc", storage()), null);
    });
});
