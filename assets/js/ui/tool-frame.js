import { readToolInput } from "./tool.js";
import { bindInputList } from "./input-list.js";
import { showToast } from "./toast.js";
import { getLocalStorageItem, saveLocalStorage } from "./storage.js";
import { countGraphemes } from "../lib/toolkit.js";
import { escapeHtml } from "./escape.js";
import { bindKeepWork } from "./work.js";

// Also given from here, as the tools import it with the frame
export { escapeHtml };

// Live typing stops here, where the large data warning starts; the buttons still work up to the 1 million cap
const LIVE_LIMIT = 200000;

/**
 * Finds an element by its id.
 *
 * @param {string} id - The id.
 * @returns {HTMLElement|null} The element, if the page has it.
 */
const byId = (id) => document.getElementById(id);
// Up to this length, the input is counted on every key; past it, after a short pause, as counting text that isn't
// plain ASCII takes a few milliseconds for every 10,000 characters
const COUNT_NOW_LIMIT = 50000;

/**
 * How many characters text has, counted as they are seen, as the tools themselves count them: an emoji with a skin
 * tone, or a flag, is one character (see countGraphemes).
 *
 * @param {string} text - The text to count.
 * @returns {string} The count, as "1,234 characters".
 */
const characters = (text) => {
    const length = countGraphemes(text);
    return `${length.toLocaleString()} character${length === 1 ? "" : "s"}`;
};

/**
 * A result with a note for the status line, such as what was left out of it. A mode's run can return one, or a promise
 * of one, in place of its result.
 */
class NotedResult {
    /**
     * Keeps a result and its note together.
     *
     * @param {*} result - The result, as the mode would otherwise return it.
     * @param {string} note - What to say about it, or "" for nothing.
     */
    constructor(result, note) {
        this.result = result;
        this.note = note;
    }
}

/**
 * Gives a result with a note for the status line (see NotedResult).
 *
 * @param {*} result - The result.
 * @param {string} note - What to say about it, or "" for nothing.
 * @returns {NotedResult} The result and its note.
 */
export const withNote = (result, note) => new NotedResult(result, note);

/**
 * Says which characters were left out of a result, for a status line: up to five, then "and others".
 *
 * @param {string[]} missing - The characters left out, once each.
 * @param {string} what - What they had none of, e.g. "Braille".
 * @returns {string} "No Braille for "😀", so left out", or "" if nothing was.
 */
export function leftOutNote(missing, what) {
    if (missing.length === 0) {
        return "";
    }
    const list = missing.slice(0, 5).map((char) => `"${char}"`).join(", ");
    return `No ${what} for ${list}${missing.length > 5 ? " and others" : ""}, so left out`;
}

/**
 * Wires up a tool built with the toolFrame macro (macros/tool-frame.njk): its action buttons, live typing, the status
 * line, the line above the result saying what made it, "Move to input", and Keep my work (ui/work.js), which keeps the
 * boxes' text, the fields, the watched settings and the mode. Element ids all start with the frame's id: <id>Text,
 * <id>Results, <id>Status, <id>Live, <id>Keep, <id>Work.
 *
 * Each action button is also the tool's mode: it's shown as pressed, and live typing reruns the last one used.
 * Pressing a button checks the input as readToolInput does, with toasts; typing reports problems in the status line.
 *
 * @param {object} options
 * @param {string} options.id - The frame's id, usually the page's file slug.
 * @param {{button: string, run: (text: string, ...keys: string[]) => any}[]} options.modes - Each action button's id
 *   and its conversion, which may be async. With several input boxes, the conversion gets each box's text, then the
 *   fields' values. The first is the mode until another is used. A conversion can return
 *   withNote(result, note) to say something about the result in the status line, such as what was left out.
 * @param {Field|Field[]} [options.key] - Extra fields, such as a cipher key, as readToolInput takes them. A field's
 *   `flow` is how it reads in the flow line: text before its value ("with key" gives "Encrypt with key World"), or
 *   [before, after] (["on", "rails"] gives "Encrypt on 2 rails"). An optional field is left out of the line while empty.
 * @param {string[]} [options.watch] - Ids of other settings the conversion reads, such as switches and dropdowns:
 *   changing one updates the flow line and, with live typing on, runs the tool again.
 * @param {() => Array<string|{value: string}>} [options.flow] - The middle of the flow line, for a tool whose action is
 *   more than its button and fields: text, with {value} for the parts shown in bold. Replaces the fields' `flow`.
 * @param {(result: any, output: HTMLElement) => void} [options.render] - Shows the result, for the "list" and "analysis"
 *   layouts where the output is the tool's own (default: as the result's text). renderResults draws the usual rows.
 * @param {string} [options.moveTab] - With output tabs, the tab "Move to input" always moves, such as the one in the
 *   input's own format (default: the tab showing).
 * @param {string} [options.errorPrefix] - Text shown before an error message, e.g. "Couldn't encrypt".
 * @param {number} [options.limit] - The most characters the tool takes, for a tool whose result gets too big to show
 *   well before the usual 1 million.
 * @param {(result: any) => void} [options.onResult] - Called with each result once it's shown, for a tool that shows
 *   more beside it, such as Lookahead's file type and preview.
 * @param {() => void} [options.onClear] - Called when the result is cleared, such as by a problem or an emptied input,
 *   so whatever onResult showed goes too.
 * @returns {void}
 */
export function bindToolFrame({ id, modes, key = [], watch = [], flow: describeFlow, render, moveTab, errorPrefix = "Something went wrong", limit, onResult, onClear }) {
    const input = byId(`${id}Text`);
    const output = byId(`${id}Results`);
    const status = byId(`${id}Status`);
    const live = byId(`${id}Live`);
    const frame = input.closest("[data-tool-frame]");
    const fields = [key].flat().map((field) => ({ ...field, el: byId(field.id) }));
    const buttons = modes.map((mode) => ({ ...mode, el: byId(mode.button) }));
    let current = buttons[0];
    // Keep my work, set up once the rest is; typing tells it something changed
    let keeper = null;

    // A frame with several input boxes (the macro's inputs or inputList): each box's text goes to the run in order.
    // A swap, or removing a box with text in it, counts as typing.
    const inputList = frame.querySelector("[data-input-list]");
    const boxSet = inputList
        ? bindInputList(inputList, { onChange: () => typed(), status: byId(`${id}InputStatus`) })
        : null;
    /**
     * The input boxes: the input list's, or the one input.
     *
     * @returns {HTMLTextAreaElement[]} The boxes, in order.
     */
    const boxes = () => (boxSet ? boxSet.boxes() : [input]);
    /**
     * All the input boxes' text together, to check whether there's any and how long it is.
     *
     * @returns {string} The text.
     */
    const allText = () => boxes().map((box) => box.value).join("");

    // The output is a div of text, hidden while it's empty, so a problem empties it rather than leaving an old result
    // showing; or with the "list" and "analysis" layouts, what the tool draws (and counts) itself
    const isResult = output.matches(".tool-pane__result");

    // With output tabs, the tool's run returns a value for each tab, and the result shows the chosen one
    const tabs = [...frame.querySelectorAll("[data-output-tabs] [role=tab]")];
    let results = null;
    let tab = tabs[0]?.dataset.tab;

    /**
     * Empties the result, its count and any tab values, and lets the tool clear whatever it showed beside it.
     *
     * @returns {void}
     */
    const clearOutput = () => {
        results = null;
        output.replaceChildren();
        delete output.dataset.copy;
        frame.querySelector("[data-count-output]").textContent = "";
        onClear?.();
    };

    /**
     * Counts the characters in the input (or each input box) and the result. Typing only changes the input, so only
     * its count needs updating then.
     *
     * @param {{output?: boolean}} [options] - Whether to count the result too (default: yes).
     * @returns {void}
     */
    const updateCounts = ({ output: withOutput = true } = {}) => {
        if (boxSet) {
            // Each box has its own count, beside its label, once it has text
            for (const box of boxes()) {
                box.closest("[data-input-item]").querySelector("[data-count-box]").textContent = box.value ? characters(box.value) : "";
            }
        } else {
            frame.querySelector("[data-count-input]").textContent = characters(input.value);
        }
        if (withOutput && isResult && output.textContent !== "") {
            frame.querySelector("[data-count-output]").textContent = characters(output.textContent);
        }
    };

    /**
     * Shows a message on the status line, red for an error, marks the field it's about as invalid, and updates the
     * counts.
     *
     * @param {string} [message] - The message, or nothing to clear it.
     * @param {{error?: boolean, field?: HTMLElement|null}} [options] - Whether it's an error, and the field at fault.
     * @returns {void}
     */
    const setStatus = (message = "", { error = false, field = null } = {}) => {
        status.textContent = message;
        status.classList.toggle("text-danger", error);
        for (const { el } of fields) {
            el.setAttribute("aria-invalid", String(error && el === field));
        }
        updateCounts();
    };

    /**
     * The current mode's name, as its button says it, such as "Encrypt".
     *
     * @returns {string} The name.
     */
    const modeName = () => current.el.textContent.trim();

    // "Encrypt with key World" on the line above the result, saying what made it, so it only changes when the result does
    const flow = frame.querySelector("[data-flow]");
    const liveHint = frame.querySelector("[data-live-hint]");
    /**
     * Writes the line above the result saying what made it, such as "Encrypt with key World", so it only changes
     * when the result does.
     *
     * @returns {void}
     */
    const drawFlow = () => {
        if (!flow) {
            return;
        }
        /**
         * A value in the flow line, in bold.
         *
         * @param {string} text - The value.
         * @returns {HTMLElement} A b element holding it.
         */
        const bold = (text) => Object.assign(document.createElement("b"), { textContent: text });
        const step = document.createElement("span");
        if (describeFlow) {
            step.append(...describeFlow().map((part) => (typeof part === "string" ? part : bold(part.value || "…"))));
        } else {
            step.append(modeName());
            for (const field of fields.filter((field) => field.flow && (field.required || field.el.value))) {
                const [before, after] = [field.flow].flat();
                step.append(` ${before} `, bold(field.el.value || "…"), after ? ` ${after}` : "");
            }
        }
        flow.replaceChildren(step);
    };
    /**
     * Writes the line under Live typing, following the mode: "Results update as you type", or which button to press.
     *
     * @returns {void}
     */
    const describe = () => {
        liveHint.textContent = live.checked ? "Results update as you type" : `Press ${modeName()} to see results`;
    };

    /**
     * Makes a mode current, showing its button as pressed. A tool with one action has no mode to show, so its button
     * stays an ordinary button.
     *
     * @param {{el: HTMLElement}} mode - The mode, from modes.
     * @returns {void}
     */
    const setMode = (mode) => {
        current = mode;
        for (const button of buttons.length > 1 ? buttons : []) {
            const pressed = button === mode;
            button.el.setAttribute("aria-pressed", String(pressed));
            button.el.classList.toggle("btn-convrtr", pressed);
            button.el.classList.toggle("btn-outline-convrtr", !pressed);
        }
        describe();
    };

    /**
     * Finds a field that's empty when it's required, or doesn't match its pattern, and what to say about it.
     *
     * @returns {{field: HTMLElement, message: string}|null} The field and message, or null if they're all fine.
     */
    const fieldProblem = () => {
        for (const field of fields) {
            const value = field.el.value;
            if (field.required && value.trim() === "") {
                return { field: field.el, message: field.required };
            }
            if (field.pattern && value.length > 0 && !field.pattern.test(value)) {
                return { field: field.el, message: field.invalid };
            }
        }
        return null;
    };

    /**
     * Runs a mode on the input and shows the result, or the problem. Typing reports problems on the status line;
     * pressing a button checks the input as readToolInput does, with toasts.
     *
     * @param {{run: Function}} mode - The mode to run.
     * @param {{typed?: boolean}} [options] - Whether this run comes from typing rather than a button.
     * @returns {void}
     */
    const run = (mode, { typed = false } = {}) => {
        let texts;
        if (typed) {
            const all = allText();
            if (all.trim() === "") {
                clearOutput();
                setStatus();
                return;
            }
            if (limit && all.length > limit) {
                if (isResult) {
                    clearOutput();
                }
                setStatus(`Too long: this tool takes up to ${limit.toLocaleString()} characters`, { error: true });
                return;
            }
            if (all.length > LIVE_LIMIT) {
                setStatus(`Too long to convert as you type: use ${modeName()}`);
                return;
            }
            const problem = fieldProblem();
            if (problem) {
                if (isResult) {
                    clearOutput();
                }
                setStatus(problem.message, { error: true, field: problem.field });
                return;
            }
            texts = boxes().map((box) => box.value);
        } else {
            const values = readToolInput({ input: `${id}Text`, key, limit, boxes: boxSet ? boxes() : undefined });
            if (!values) {
                if (isResult) {
                    clearOutput();
                }
                setStatus();
                return;
            }
            texts = values.texts;
        }

        /**
         * Shows a result, with its note if it has one, and says so if it's empty.
         *
         * @param {*} value - What the mode gave: its result, or a NotedResult.
         * @returns {void}
         */
        const show = (value) => {
            const { result, note } = value instanceof NotedResult ? value : { result: value, note: "" };
            if (render) {
                render(result, output);
            } else if (tabs.length) {
                results = result;
                output.textContent = results[tab] ?? "";
            } else {
                output.textContent = result;
            }
            drawFlow();
            onResult?.(result);
            // The result stays hidden when it's empty, so say so rather than seeming to do nothing
            setStatus(isResult && output.textContent === "" ? ["The result is empty", note].filter(Boolean).join(". ") : note);
        };
        /**
         * Shows what went wrong, as a toast too if a button was pressed, and clears the result.
         *
         * @param {Error} error - The error.
         * @returns {void}
         */
        const fail = (error) => {
            if (!typed) {
                showToast("Error", `${errorPrefix}: ${error.message}`, "danger");
            }
            if (isResult) {
                clearOutput();
            }
            setStatus(`${errorPrefix}: ${error.message}`, { error: true });
        };
        try {
            const result = mode.run(...texts, ...fields.map((field) => field.el.value));
            result instanceof Promise ? result.then(show, fail) : show(result);
        } catch (error) {
            fail(error);
        }
    };

    for (const mode of buttons) {
        mode.el.addEventListener("click", () => {
            setMode(mode);
            keeper?.changed();
            run(mode);
        });
    }

    // Live typing waits for a short pause, so long text isn't converted on every key
    let timer;
    let countTimer;
    /**
     * After the input changes: counts it, and with live typing on, runs the tool once typing pauses. A function, not an
     * arrow, so the input list's onChange above can call it.
     *
     * @returns {void}
     */
    function typed() {
        keeper?.changed();
        clearTimeout(countTimer);
        if (allText().length > COUNT_NOW_LIMIT) {
            countTimer = setTimeout(() => updateCounts({ output: false }), 150);
        } else {
            updateCounts({ output: false });
        }
        if (live.checked) {
            clearTimeout(timer);
            timer = setTimeout(() => run(current, { typed: true }), 150);
        }
    }
    // Listened for on the frame, so boxes added to an input list are heard too
    frame.addEventListener("input", (event) => {
        if (event.target.matches("[data-input-box]")) {
            typed();
        }
    });
    for (const { el } of fields) {
        el.addEventListener("input", () => {
            describe();
            typed();
        });
    }
    for (const setting of watch.map(byId)) {
        setting.addEventListener("change", () => {
            describe();
            typed();
        });
    }

    // Rows of results (see resultRow) each copy their own value
    output.addEventListener("click", (event) => {
        const button = event.target.closest("[data-copy-result]");
        if (!button) {
            return;
        }
        const row = button.closest(".tool-result");
        navigator.clipboard.writeText(row.dataset.value).then(() => {
            const icon = button.querySelector(".bi");
            icon.classList.replace("bi-clipboard", "bi-clipboard-check-fill");
            status.textContent = `Copied ${row.dataset.label}`;
            setTimeout(() => icon.classList.replace("bi-clipboard-check-fill", "bi-clipboard"), 2000);
        }, () => showToast("Error", "Couldn't copy to the clipboard", "danger"));
    });

    /**
     * Chooses an output tab, by click or by the arrow keys, Home and End, as tabs do; the result shows the chosen
     * tab's value.
     *
     * @param {HTMLElement} button - The tab.
     * @param {boolean} [focus] - Whether to move focus to it, as the keys do.
     * @returns {void}
     */
    const selectTab = (button, focus = false) => {
        tab = button.dataset.tab;
        for (const other of tabs) {
            const selected = other === button;
            other.setAttribute("aria-selected", String(selected));
            other.tabIndex = selected ? 0 : -1;
        }
        output.setAttribute("aria-labelledby", button.id);
        if (results) {
            output.textContent = results[tab] ?? "";
            updateCounts();
        }
        if (focus) {
            button.focus();
        }
    };
    for (const button of tabs) {
        button.addEventListener("click", () => selectTab(button));
        button.addEventListener("keydown", (event) => {
            const index = tabs.indexOf(button);
            const next = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 }[event.key];
            if (next !== undefined) {
                event.preventDefault();
                selectTab(tabs[(next + tabs.length) % tabs.length], true);
            }
        });
    }

    // One live typing setting for every tool with a frame, remembered between visits
    live.checked = getLocalStorageItem("toolsLive") === "on";
    live.addEventListener("change", () => {
        saveLocalStorage("toolsLive", "Live typing", live.checked ? "on" : "off", "Whether tools convert as you type");
        describe();
        if (live.checked) {
            run(current, { typed: true });
        }
    });

    // "Move to input": moves the result into the input, so the next run builds on it (what "Chain commands" used to do).
    // The input flashes and says where its text came from, so it's clear what happened.
    const inputStatus = byId(`${id}InputStatus`);
    let movedTimer;
    frame.querySelector("[data-use-as-input]")?.addEventListener("click", () => {
        // With tabs, moveTab's result (such as the hex, for a tool whose input is hex), whichever tab is showing
        const moving = tabs.length && moveTab ? (results?.[moveTab] ?? "") : output.textContent;
        if (moving === "") {
            showToast("Warning", "There's no result to move to the input yet", "warning");
            return;
        }
        // With several boxes, the result goes in the first and the rest are emptied, as it's made from all of them
        if (boxSet) {
            boxSet.fill(moving);
            updateCounts({ output: false });
        } else {
            input.value = moving;
        }
        input.focus();
        input.classList.remove("tool-pane__box--moved");
        void input.offsetWidth; // restart the flash if it's already running
        input.classList.add("tool-pane__box--moved");
        inputStatus.textContent = "Moved from the result";
        clearTimeout(movedTimer);
        movedTimer = setTimeout(() => (inputStatus.textContent = ""), 4000);
        keeper?.changed();
        if (live.checked) {
            run(current, { typed: true });
        } else {
            clearOutput();
            setStatus(`Press ${modeName()} to run the tool on it again`);
        }
    });

    // Keep my work: the boxes' text, the fields and settings the tool reads, and its mode. Results aren't kept, as
    // they're made again from these.
    const settingEls = [...fields.map((field) => field.el), ...watch.map(byId)].filter(Boolean);
    const section = frame.closest("[data-section-key]");
    keeper = bindKeepWork({
        key: section?.dataset.sectionKey ?? id,
        name: section?.querySelector("[data-section-name]")?.dataset.sectionName ?? id,
        toggle: byId(`${id}Keep`),
        hint: frame.querySelector("[data-keep-hint]"),
        line: byId(`${id}Work`),
        read: () => ({
            inputs: boxes().map((box) => box.value),
            fields: Object.fromEntries(settingEls.map((el) => [el.id, el.type === "checkbox" ? el.checked : el.value])),
            mode: current.button,
        }),
        write: ({ inputs, fields: values = {}, mode }) => {
            if (boxSet) {
                boxSet.setTexts(inputs);
            } else {
                input.value = inputs[0] ?? "";
            }
            // Each setting as it was, told it changed so the tool's own code follows, such as a hint that depends on it
            for (const [settingId, value] of Object.entries(values)) {
                const el = settingEls.find((setting) => setting.id === settingId);
                if (!el || (el.localName === "select" && ![...el.options].some((option) => option.value === value))) {
                    continue;
                }
                if (el.type === "checkbox") {
                    el.checked = Boolean(value);
                } else {
                    el.value = value;
                }
                el.dispatchEvent(new Event("input", { bubbles: true }));
                el.dispatchEvent(new Event("change", { bubbles: true }));
            }
            setMode(buttons.find((button) => button.button === mode) ?? current);
            // Run once, now, rather than again when live typing's wait is up
            clearTimeout(timer);
            updateCounts({ output: false });
            run(current, { typed: true });
        },
        clear: () => {
            if (boxSet) {
                boxSet.fill("");
            } else {
                input.value = "";
            }
            clearOutput();
            setStatus();
        },
    });

    // The header's Clear data empties the boxes and the result, and its Undo puts them back: count them again
    document.addEventListener("convrtr:reset", () => setStatus());
    document.addEventListener("convrtr:restored", () => updateCounts());

    setMode(current);
    setStatus();
}


/**
 * Draws a "list" layout's results as labelled rows, each with its own copy button, optionally in groups. Each row reads
 * "Label: value" as text, one per line, so select, copy and download above the list give a tidy list.
 *
 * @param {HTMLElement} output - The frame's results list (<id>Results).
 * @param {Array<{label: string, value: string}>|Array<{name: string, note?: string, rows: Array<{label: string, value: string}>}>} items
 *   Rows, or groups of rows with a heading and an optional note.
 * @param {string} [count] - Shown under the list, e.g. "16 hashes".
 * @returns {void}
 */
export function renderResults(output, items, count = "") {
    output.innerHTML = items.map((item) => (item.rows
        ? `<div class="tool-result-group"><h3 class="tool-result-group__title">${escapeHtml(item.name)}` +
          `${item.note ? ` <small>(${escapeHtml(item.note)})</small>` : ""}</h3>\n${item.rows.map(resultRow).join("")}</div>\n`
        : resultRow(item))).join("");
    output.closest("[data-tool-frame]").querySelector("[data-count-output]").textContent = count;
}

/**
 * One row of results (see renderResults): a label, the value, and a button that copies the value.
 *
 * @param {{label: string, value: string}} row - The row's label and value.
 * @returns {string} The row's HTML.
 */
export function resultRow({ label, value }) {
    return `<div class="tool-result" data-value="${escapeHtml(value)}" data-label="${escapeHtml(label)}">` +
        `<span class="tool-result__label">${escapeHtml(label)}<span class="visually-hidden">: </span></span>` +
        `<code class="tool-result__value">${escapeHtml(value)}</code>` +
        `<button type="button" class="btn btn-md btn-light" aria-label="Copy ${escapeHtml(label)}" title="Copy" data-copy-result>` +
        `<i class="bi bi-clipboard" aria-hidden="true"></i></button></div>\n`;
}
