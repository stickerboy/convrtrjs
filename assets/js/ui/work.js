// Keep my work: what's typed into a tool, and the tool's own settings, kept in this browser so they're still there after
// a refresh or a later visit. It's off to start with, and one setting for every tool. The work itself is kept in
// IndexedDB, one record for each tool, keyed by the tool's folder and id (such as "ciphers/vigenere"); whether to keep it,
// and for how long, are settings in local storage like the rest. Nothing here is ever sent anywhere, and saved work is
// never part of an exported settings file.
import { getLocalStorageItem, saveLocalStorage } from "./storage.js";

export const KEEP_KEY = "keepWork";
export const KEEP_FOR_KEY = "keepWorkFor";
// How long work that hasn't changed is kept: days, or until it's cleared
export const KEEP_FOR = ["1", "7", "30", "forever"];
export const KEEP_FOR_START = "7";
// The most text kept for a tool, all its boxes together: the most a tool takes
export const KEEP_LIMIT = 1000000;

const DB_NAME = "convrtr";
const STORE = "work";
const DAY = 24 * 60 * 60 * 1000;
// Saved once typing stops for this long, and when the page is left
const SAVE_DELAY = 1000;

/**
 * Whether Keep my work is on.
 *
 * @returns {boolean} True if it's on.
 */
export const isKeeping = () => getLocalStorageItem(KEEP_KEY) === "on";

/**
 * Turns Keep my work on or off, and tells every switch on the page.
 *
 * @param {boolean} on - Whether it's on.
 * @returns {void}
 */
export function setKeeping(on) {
    saveLocalStorage(KEEP_KEY, "Keep my work", on ? "on" : "off", "Whether tools keep what you type in this browser");
    document.dispatchEvent(new CustomEvent("convrtr:keepwork", { detail: { on } }));
}

/**
 * How long work is kept, as saved, or 7 days to start with.
 *
 * @returns {string} "1", "7", "30" or "forever".
 */
export function keepFor() {
    const value = String(getLocalStorageItem(KEEP_FOR_KEY));
    return KEEP_FOR.includes(value) ? value : KEEP_FOR_START;
}

/**
 * Saves how long work is kept.
 *
 * @param {string} value - "1", "7", "30" or "forever".
 * @returns {void}
 */
export function setKeepFor(value) {
    saveLocalStorage(KEEP_FOR_KEY, "Keep work for", value, "How long tools keep work that hasn't changed");
}

/**
 * How long work is kept, in words.
 *
 * @param {string} value - "1", "7", "30" or "forever".
 * @returns {string} Such as "for 7 days", or "until you clear it".
 */
export function keepForText(value) {
    return value === "forever" ? "until you clear it" : `for ${value} ${value === "1" ? "day" : "days"}`;
}

/**
 * Whether work last changed at a time has been kept for longer than it should be.
 *
 * @param {number} updated - When it last changed, in milliseconds since 1970.
 * @param {string} setting - How long work is kept: "1", "7", "30" or "forever".
 * @param {number} [now] - The time now (default: now).
 * @returns {boolean} True if it should be forgotten.
 */
export function isExpired(updated, setting, now = Date.now()) {
    return setting !== "forever" && now - updated > Number(setting) * DAY;
}

/**
 * How long ago something was, in words, to the largest whole unit.
 *
 * @param {number} ms - How long ago, in milliseconds.
 * @returns {string} Such as "a moment", "5 minutes", "1 hour" or "3 days".
 */
export function timeAgo(ms) {
    const units = [["day", DAY], ["hour", 60 * 60 * 1000], ["minute", 60 * 1000]];
    for (const [name, size] of units) {
        const count = Math.floor(ms / size);
        if (count >= 1) {
            return `${count} ${name}${count === 1 ? "" : "s"}`;
        }
    }
    return "a moment";
}

/**
 * How much a tool's kept work holds, in words.
 *
 * @param {string[]} inputs - The text of each of its boxes.
 * @returns {string} Such as "312 characters".
 */
export function workSize(inputs) {
    const count = inputs.reduce((sum, text) => sum + [...text].length, 0);
    return `${count.toLocaleString()} character${count === 1 ? "" : "s"}`;
}

// ---------- The store ----------
let db = null;
let opening = null;

/**
 * Opens the database, once, making its store the first time. Some browsers have no IndexedDB, or refuse it in a
 * private window: then it's null, and work isn't kept.
 *
 * @returns {Promise<IDBDatabase|null>} The database, or null if it can't be used.
 */
function openDb() {
    opening ??= new Promise((resolve) => {
        try {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: "key" });
            request.onsuccess = () => {
                db = request.result;
                resolve(db);
            };
            request.onerror = () => resolve(null);
            request.onblocked = () => resolve(null);
        } catch {
            resolve(null);
        }
    });
    return opening;
}

/**
 * Does something with the store and waits for it to be written. Once the database is open the transaction starts
 * straight away, rather than after a wait, so work saved as the page is left is still written.
 *
 * @param {IDBTransactionMode} mode - "readonly" or "readwrite".
 * @param {(store: IDBObjectStore) => IDBRequest|void} act - What to do; its request's result is what's given back.
 * @returns {Promise<any>} The request's result, or undefined if the store can't be used.
 */
function withStore(mode, act) {
    /**
     * Runs the transaction on an open database.
     *
     * @param {IDBDatabase|null} open - The database, or null.
     * @returns {Promise<any>} The request's result.
     */
    const go = (open) => new Promise((resolve) => {
        if (!open) {
            resolve(undefined);
            return;
        }
        try {
            const transaction = open.transaction(STORE, mode);
            const request = act(transaction.objectStore(STORE));
            transaction.oncomplete = () => resolve(request?.result);
            transaction.onerror = () => resolve(undefined);
            transaction.onabort = () => resolve(undefined);
        } catch {
            resolve(undefined);
        }
    });
    return db ? go(db) : openDb().then(go);
}

/**
 * Every tool's kept work, as it's stored, however old.
 *
 * @returns {Promise<object[]>} The records, or none if the store can't be used.
 */
async function allRecords() {
    return (await withStore("readonly", (store) => store.getAll())) ?? [];
}

/**
 * Whether this browser can keep work.
 *
 * @returns {Promise<boolean>} True if it can.
 */
export async function canKeepWork() {
    return (await openDb()) !== null;
}

/**
 * Every tool's kept work, newest first. Work kept longer than it should be is forgotten first.
 *
 * @returns {Promise<{key: string, name: string, inputs: string[], updated: number}[]>} The records.
 */
export async function listWork() {
    const setting = keepFor();
    const records = await allRecords();
    const expired = records.filter((record) => isExpired(record.updated, setting));
    if (expired.length) {
        await withStore("readwrite", (store) => expired.forEach((record) => store.delete(record.key)));
    }
    return records.filter((record) => !expired.includes(record)).sort((a, b) => b.updated - a.updated);
}

/**
 * A tool's kept work, unless it's been kept longer than it should be, when it's forgotten instead.
 *
 * @param {string} key - The tool's folder and id.
 * @returns {Promise<object|null>} Its record, or null.
 */
export async function loadWork(key) {
    const record = await withStore("readonly", (store) => store.get(key));
    if (!record) {
        return null;
    }
    if (isExpired(record.updated, keepFor())) {
        await deleteWork(key);
        return null;
    }
    return record;
}

/**
 * Keeps a tool's work, as it is now.
 *
 * @param {{key: string, name: string, inputs: string[]}} record - The tool's folder and id, its name, its boxes' text,
 *   and anything else it needs to restore it, such as its settings.
 * @returns {Promise<void>} Once it's written.
 */
export async function saveWork(record) {
    await withStore("readwrite", (store) => store.put({ ...record, updated: Date.now() }));
}

/**
 * Forgets a tool's kept work.
 *
 * @param {string} key - The tool's folder and id.
 * @returns {Promise<void>} Once it's gone.
 */
export async function deleteWork(key) {
    await withStore("readwrite", (store) => store.delete(key));
}

/**
 * Forgets every tool's kept work, giving it back for an Undo.
 *
 * @returns {Promise<object[]>} The records that were kept.
 */
export async function clearAllWork() {
    const records = await allRecords();
    await withStore("readwrite", (store) => store.clear());
    return records;
}

/**
 * Puts back records given by clearAllWork or listWork, as they were, for an Undo.
 *
 * @param {object[]} records - The records.
 * @returns {Promise<void>} Once they're written.
 */
export async function putAllWork(records) {
    await withStore("readwrite", (store) => records.forEach((record) => store.put(record)));
}

// ---------- On a tool ----------
/**
 * Wires up Keep my work on a tool: its switch, saving as the tool changes, bringing the work back when the page opens,
 * and the line under the input that says so ("Your work from 2 hours ago · Clear it"), with Undo.
 *
 * Work is saved a second after the tool last changed, and when the page is left. With every box empty, the tool's
 * kept work is forgotten, as it is when the header's Clear data empties the page ("convrtr:reset"). Work isn't brought back over text already in the tool, such as text opened from a link.
 *
 * @param {object} options
 * @param {string} options.key - The tool's folder and id, such as "ciphers/vigenere".
 * @param {string} options.name - The tool's name, for Settings' list of saved work.
 * @param {HTMLInputElement} options.toggle - The tool's Keep my work switch.
 * @param {HTMLElement} [options.hint] - The line under the switch, saying how long work is kept.
 * @param {HTMLElement} options.line - Where to say the work was brought back, with Clear it and Undo.
 * @param {() => {inputs: string[]}} options.read - The tool as it is now: its boxes' text, and anything else it needs
 *   to restore it.
 * @param {(record: object) => void} options.write - Puts a record's work back in the tool, and runs it.
 * @param {() => void} options.clear - Empties the tool's boxes, and its result.
 * @returns {{changed: () => void}} changed, for the tool to call whenever its text or settings change.
 */
export function bindKeepWork({ key, name, toggle, hint, line, read, write, clear }) {
    let timer;
    let dirty = false;
    // Putting work back changes the tool, which mustn't count as a change, or its age would start again
    let restoring = false;
    let usable = true;
    let lineTimer;

    /**
     * Writes the line under the switch: how long work is kept, or that it can't be.
     *
     * @returns {void}
     */
    const describe = () => {
        if (hint) {
            hint.textContent = !usable ? "Can't keep work in this browser" : toggle.checked ? `Kept in this browser ${keepForText(keepFor())}` : "";
        }
    };

    /**
     * Shows a message on the work line, with a button after it, or hides the line.
     *
     * @param {string} [message] - The message, or nothing to hide the line.
     * @param {{action?: string, onAction?: () => void, hideAfter?: number, kind?: string}} [options] - The button's
     *   text and what it does, how long until the line hides itself, and what the line is showing.
     * @returns {void}
     */
    const showLine = (message = "", { action, onAction, hideAfter, kind = "" } = {}) => {
        clearTimeout(lineTimer);
        const hadFocus = line.contains(document.activeElement);
        // Emptied rather than hidden, so screen readers still hear it as a live region when it next says something
        line.replaceChildren();
        line.dataset.kind = kind;
        if (!message) {
            return;
        }
        line.append(message);
        if (action) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "btn btn-link tool-work__action";
            button.textContent = action;
            button.addEventListener("click", onAction);
            line.append(" · ", button);
            if (hadFocus) {
                button.focus();
            }
        }
        if (hideAfter) {
            lineTimer = setTimeout(() => showLine(), hideAfter);
        }
    };

    /**
     * Saves the tool's work now, if it's changed: or forgets it, with every box empty or the text over the limit.
     *
     * @returns {Promise<void>} Once it's written.
     */
    const save = async () => {
        clearTimeout(timer);
        if (!dirty || !usable || !isKeeping()) {
            return;
        }
        dirty = false;
        const state = read();
        const length = state.inputs.reduce((sum, text) => sum + text.length, 0);
        if (length === 0 || length > KEEP_LIMIT) {
            await deleteWork(key);
        } else {
            await saveWork({ key, name, ...state });
        }
    };

    /**
     * Notes that the tool changed, to save it once changes stop for a second.
     *
     * @returns {void}
     */
    const changed = () => {
        if (restoring || !usable || !isKeeping()) {
            return;
        }
        dirty = true;
        clearTimeout(timer);
        timer = setTimeout(save, SAVE_DELAY);
        // Once the work changes, it's no longer the work from then
        if (line.dataset.kind === "restored") {
            showLine();
        }
    };

    /**
     * Puts a record's work back in the tool without it counting as a change.
     *
     * @param {object} record - The record.
     * @returns {void}
     */
    const putBack = (record) => {
        restoring = true;
        try {
            write(record);
        } finally {
            restoring = false;
        }
    };

    /**
     * Clear it: empties the tool and forgets its work, with Undo for a few seconds.
     *
     * @returns {void}
     */
    const clearIt = () => {
        const before = { key, name, ...read() };
        restoring = true;
        try {
            clear();
        } finally {
            restoring = false;
        }
        dirty = false;
        clearTimeout(timer);
        deleteWork(key);
        showLine("Cleared, and forgotten", {
            action: "Undo",
            hideAfter: 10000,
            kind: "cleared",
            onAction: () => {
                putBack(before);
                saveWork(before);
                showLine("Your work is back", { hideAfter: 4000 });
            },
        });
    };

    /**
     * Brings back the tool's kept work, if there is some and the tool is still empty.
     *
     * @returns {Promise<void>} Once it's done.
     */
    const restore = async () => {
        const record = await loadWork(key);
        if (!record || read().inputs.some((text) => text !== "")) {
            return;
        }
        putBack(record);
        showLine(`Your work from ${timeAgo(Date.now() - record.updated)} ago`, { action: "Clear it", onAction: clearIt, kind: "restored" });
    };

    toggle.checked = isKeeping();
    describe();
    canKeepWork().then((ok) => {
        usable = ok;
        if (!ok) {
            toggle.checked = false;
            toggle.disabled = true;
        }
        describe();
        if (ok && isKeeping()) {
            restore();
        }
    });

    // Off always means nothing is kept: turning it off forgets every tool's work, with Undo
    toggle.addEventListener("change", async () => {
        if (toggle.checked) {
            setKeeping(true);
            showLine();
            return;
        }
        setKeeping(false);
        clearTimeout(timer);
        dirty = false;
        const records = await clearAllWork();
        if (records.length) {
            showLine("Keep my work is off, and saved work is cleared", {
                action: "Undo",
                hideAfter: 10000,
                kind: "off",
                onAction: async () => {
                    await putAllWork(records);
                    setKeeping(true);
                    showLine("Keep my work is on, and saved work is back", { hideAfter: 4000 });
                },
            });
        }
    });
    // This switch, another on the page, or Settings, changed it. Turned on, what's in the tool now is kept too.
    document.addEventListener("convrtr:keepwork", (event) => {
        toggle.checked = usable && event.detail.on;
        describe();
        if (toggle.checked) {
            dirty = true;
            clearTimeout(timer);
            timer = setTimeout(save, SAVE_DELAY);
        }
    });
    // The header's Clear data emptied the page's boxes, so the tool's kept work goes too; its Undo puts them back, so
    // they're kept again
    document.addEventListener("convrtr:reset", () => {
        showLine();
        if (usable && isKeeping()) {
            dirty = true;
            save();
        }
    });
    document.addEventListener("convrtr:restored", changed);
    window.addEventListener("pagehide", save);
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            save();
        }
    });

    return { changed };
}
