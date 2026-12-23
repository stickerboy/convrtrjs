import { describe, it, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";

// site/controls.js wires up the Select, Copy and Download buttons as soon as it loads, so it runs against a small
// stand-in page: two tool panes, one with text and one empty, each with the three buttons. Only what the buttons
// touch is faked: classes, the pane and box lookups, Bootstrap's tooltips and toasts, the clipboard and the app's
// saveFile bridge, which saves downloads here as it does in the Android app.

/** A class list, as element.classList. */
class FakeClassList {
    /**
     * A class list.
     *
     * @param {string} names - The classes, space-separated.
     */
    constructor(names) {
        this.names = new Set(names.split(" ").filter(Boolean));
    }

    /**
     * Adds classes.
     *
     * @param {...string} names - The classes.
     * @returns {void}
     */
    add(...names) {
        names.forEach(name => this.names.add(name));
    }

    /**
     * Removes classes.
     *
     * @param {...string} names - The classes.
     * @returns {void}
     */
    remove(...names) {
        names.forEach(name => this.names.delete(name));
    }

    /**
     * Whether it has a class.
     *
     * @param {string} name - The class.
     * @returns {boolean} True if it has it.
     */
    contains(name) {
        return this.names.has(name);
    }

    /**
     * Swaps a class for another, if it has it.
     *
     * @param {string} from - The class to take away.
     * @param {string} to - The class to put in its place.
     * @returns {boolean} True if it had the first.
     */
    replace(from, to) {
        if (!this.names.has(from)) return false;
        this.names.delete(from);
        this.names.add(to);
        return true;
    }

    /**
     * Adds a class it hasn't got, or takes away one it has.
     *
     * @param {string} name - The class.
     * @returns {boolean} True if it has it now.
     */
    toggle(name) {
        if (this.names.has(name)) {
            this.names.delete(name);
            return false;
        }
        this.names.add(name);
        return true;
    }
}

/** An element, with only what the buttons use. */
class FakeElement {
    /**
     * An element.
     *
     * @param {string} localName - Its tag, such as "textarea".
     * @param {string} [className] - Its classes.
     * @param {object} [props] - Anything else it has, such as value or dataset.
     */
    constructor(localName, className = "", props = {}) {
        this.localName = localName;
        this.classList = new FakeClassList(className);
        this.children = [];
        this.parent = null;
        this.dataset = {};
        this.textContent = "";
        this.listeners = [];
        Object.assign(this, props);
    }

    /**
     * Adds children.
     *
     * @param {...FakeElement} children - The children.
     * @returns {FakeElement} This element, to chain.
     */
    append(...children) {
        children.forEach(child => {
            child.parent = this;
            this.children.push(child);
        });
        return this;
    }

    /**
     * Whether it matches a selector made of a tag and classes, such as ".tool-pane, .card", ".data-to-copy.active"
     * or "strong".
     *
     * @param {string} selector - The selector.
     * @returns {boolean} True if it matches any part.
     */
    matches(selector) {
        return selector.split(",").some(part => {
            const [tag, ...names] = part.trim().split(".");
            return (!tag || tag === this.localName) && names.every(name => this.classList.contains(name));
        });
    }

    /**
     * It and everything inside it.
     *
     * @returns {FakeElement[]} The elements, in page order.
     */
    all() {
        return [this, ...this.children.flatMap(child => child.all())];
    }

    /**
     * The nearest of it and its ancestors that matches.
     *
     * @param {string} selector - The selector.
     * @returns {FakeElement|null} The element, or null.
     */
    closest(selector) {
        for (let el = this; el; el = el.parent) {
            if (el.matches(selector)) return el;
        }
        return null;
    }

    /**
     * The first element inside it that matches, where a space means "inside", as in ".toast-header strong".
     *
     * @param {string} selector - The selector.
     * @returns {FakeElement|null} The element, or null.
     */
    querySelector(selector) {
        const [first, ...inside] = selector.trim().split(/\s+/);
        for (const el of this.all().slice(1)) {
            if (!el.matches(first)) continue;
            const found = inside.length ? el.querySelector(inside.join(" ")) : el;
            if (found) return found;
        }
        return null;
    }

    /**
     * An attribute; none are set.
     *
     * @returns {null} Always null.
     */
    getAttribute() {
        return null;
    }

    /**
     * Listens for an event.
     *
     * @param {string} type - The event, such as "click".
     * @param {Function} listener - What to do.
     * @returns {void}
     */
    addEventListener(type, listener) {
        this.listeners.push({ type, listener });
    }

    /**
     * Clicks it.
     *
     * @returns {void}
     */
    click() {
        this.listeners.filter(({ type }) => type === "click").forEach(({ listener }) => listener.call(this));
    }

    /**
     * Focuses it.
     *
     * @returns {void}
     */
    focus() {
        page.focused = this;
    }

    /**
     * Selects part of its text.
     *
     * @param {number} start - Where the selection starts.
     * @param {number} end - Where it ends.
     * @returns {void}
     */
    setSelectionRange(start, end) {
        this.selection = [start, end];
    }
}

/**
 * A tool pane with a box and the Select, Copy and Download buttons, as macros/tool-frame.njk draws it.
 *
 * @param {string} name - The name its download is saved under.
 * @param {string} text - What's in its box.
 * @returns {{pane: FakeElement, box: FakeElement, select: FakeElement, copy: FakeElement, download: FakeElement}}
 *   The pane and its parts.
 */
function toolPane(name, text) {
    const box = new FakeElement("textarea", "form-control data-to-copy active", { value: text });
    const select = new FakeElement("button", "btn btn-light btn-select");
    const copy = new FakeElement("button", "btn btn-light btn-copy").append(new FakeElement("i", "bi bi-clipboard"));
    const download = new FakeElement("button", "btn btn-light btn-download");
    const pane = new FakeElement("div", "tool-pane", { dataset: { downloadName: name } }).append(box, select, copy, download);
    return { pane, box, select, copy, download };
}

const full = toolPane("binary", "Hello");
const empty = toolPane("hex", "");
const toastHeader = new FakeElement("div", "toast-header text-bg-convrtr").append(new FakeElement("strong"));
const toastBody = new FakeElement("div", "toast-body");
const toastElement = new FakeElement("div", "toast").append(toastHeader, toastBody);
const root = new FakeElement("body").append(full.pane, empty.pane, toastElement);

const page = { focused: null, copied: [], saved: [], toasts: [], tooltips: new Map() };

globalThis.document = {
    /**
     * The elements with a class.
     *
     * @param {string} name - The class.
     * @returns {FakeElement[]} The elements.
     */
    getElementsByClassName: name => root.all().filter(el => el.classList.contains(name)),
    /**
     * The elements that match a selector.
     *
     * @param {string} selector - The selector.
     * @returns {FakeElement[]} The elements.
     */
    querySelectorAll: selector => root.all().filter(el => el.matches(selector)),
    /**
     * The toast, the only element looked up by id.
     *
     * @returns {FakeElement} The toast.
     */
    getElementById: () => toastElement,
};

globalThis.bootstrap = {
    Tooltip: {
        /**
         * An element's tooltip, which keeps what it says.
         *
         * @param {FakeElement} el - The element.
         * @returns {{text: string, setContent: Function}} Its tooltip.
         */
        getInstance(el) {
            if (!page.tooltips.has(el)) {
                page.tooltips.set(el, {
                    text: "",
                    /**
                     * Changes what it says.
                     *
                     * @param {object} content - The new content, by selector.
                     * @returns {void}
                     */
                    setContent(content) {
                        this.text = content[".tooltip-inner"];
                    },
                });
            }
            return page.tooltips.get(el);
        },
    },
    Toast: class {
        /**
         * No toast is made before.
         *
         * @returns {null} Always null.
         */
        static getInstance() {
            return null;
        }

        /**
         * Shows the toast, keeping its heading, colour and message.
         *
         * @returns {void}
         */
        show() {
            page.toasts.push({
                heading: toastHeader.querySelector("strong").textContent,
                warning: toastHeader.classList.contains("text-bg-warning"),
                message: toastBody.textContent,
            });
        }
    },
};

Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
        clipboard: {
            /**
             * Copies text.
             *
             * @param {string} text - The text.
             * @returns {Promise<void>} Resolves once it's copied.
             */
            writeText: async text => {
                page.copied.push(text);
            },
        },
    },
});

globalThis.convrtrApp = {
    /**
     * Opens the app's settings; not used here.
     *
     * @returns {void}
     */
    openSettings() {},
    /**
     * Saves a file, as the app does with downloads.
     *
     * @param {string} name - The file's name.
     * @param {string} type - Its MIME type.
     * @param {string} base64 - Its bytes in Base64.
     * @returns {void}
     */
    saveFile(name, type, base64) {
        page.saved.push({ name, type, text: Buffer.from(base64, "base64").toString("utf8") });
    },
};

// The buttons reset themselves seconds later; the clock only moves when a test moves it
mock.timers.enable({ apis: ["setTimeout"] });
await import("../../assets/js/site/controls.js");

/**
 * Lets promises settle, such as the clipboard's and a download's.
 *
 * @returns {Promise<void>} Resolves once they have.
 */
const settle = () => new Promise(resolve => setImmediate(resolve));

describe("Select, Copy and Download buttons", () => {
    beforeEach(() => {
        mock.timers.tick(5000);
        page.copied.length = 0;
        page.saved.length = 0;
        page.toasts.length = 0;
    });

    it("copies the box's text, then shows it worked for a few seconds", async () => {
        full.copy.click();
        await settle();
        assert.deepEqual(page.copied, ["Hello"]);
        assert.ok(full.copy.classList.contains("btn-convrtr"));
        mock.timers.tick(343);
        assert.equal(page.tooltips.get(full.copy).text, "Copied!");
        assert.ok(full.copy.querySelector(".bi-clipboard").classList.contains("bi-clipboard-check-fill"));
        mock.timers.tick(3430);
        assert.ok(full.copy.classList.contains("btn-light"));
        assert.equal(page.tooltips.get(full.copy).text, "Copy to clipboard");
    });

    it("selects all of the box's text", () => {
        full.select.click();
        assert.equal(page.focused, full.box);
        assert.deepEqual(full.box.selection, [0, 5]);
        assert.equal(page.tooltips.get(full.select).text, "Selected!");
    });

    it("downloads the box's text under the pane's name", async () => {
        full.download.click();
        await settle();
        assert.deepEqual(page.saved, [{ name: "binary.txt", type: "text/plain;charset=utf-8", text: "Hello" }]);
        assert.equal(page.tooltips.get(full.download).text, "Downloaded!");
    });

    it("says there's nothing to copy, select or download in an empty box", async () => {
        for (const [button, verb] of [[empty.copy, "copy"], [empty.select, "select"], [empty.download, "download"]]) {
            button.click();
            assert.ok(button.classList.contains("btn-danger"), `${verb} turns red`);
            assert.equal(page.toasts.at(-1).message, `There is no content in the container you are trying to ${verb}`);
            assert.ok(page.toasts.at(-1).warning);
        }
        await settle();
        assert.deepEqual(page.copied, []);
        assert.deepEqual(page.saved, []);
        assert.ok(empty.box.classList.contains("is-invalid"));
    });

    it("clears every box's red outline before acting", async () => {
        for (const button of [full.copy, full.select, full.download]) {
            empty.box.classList.add("is-invalid");
            button.click();
            assert.ok(!empty.box.classList.contains("is-invalid"), `${[...button.classList.names].at(-1)} clears it`);
        }
        await settle();
    });
});
