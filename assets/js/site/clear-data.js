// The header's Clear data button: asks what to clear in a dialog (partials/clear-data.njk), then clears it, with Undo.
// The choices are the text in this page's boxes, Keep my work's saved work, and settings. Only the page's boxes are
// ticked to start with, so settings and saved work are only cleared when they're chosen. Clearing settings leaves Keep
// my work's own two alone, as Reset all settings does.
//
// Pages hear about it through events: "convrtr:reset" once the page's boxes are emptied, "convrtr:restored" once Undo
// puts them back, and "convrtr:datachanged" once settings or saved work change.
import { getLocalStorageItem } from "../ui/storage.js";
import { showToast } from "../ui/toast.js";
import { textOf, fillBox, clearHeld } from "../ui/held.js";
import * as work from "../ui/work.js";
import { applyTheme } from "./theme.js";
import { applyDisplayPreferences } from "./preferences.js";

const dialog = document.getElementById("clearData");
const buttons = document.querySelectorAll(".btn-reset-data");

/**
 * The boxes and results the page's text is in: tool boxes and fields, and the results drawn under them.
 *
 * @returns {HTMLElement[]} The elements, in page order.
 */
const pageBoxes = () => [...document.querySelectorAll(".form-control, .data-to-copy")].filter((el) => el.type !== "file");

/**
 * Whether an element is a box that's typed into, rather than a result drawn by a tool.
 *
 * @param {HTMLElement} el - The element.
 * @returns {boolean} True for a textarea or input.
 */
const isField = (el) => el.localName === "textarea" || el.localName === "input";

/**
 * How many of the page's boxes have text in them.
 *
 * @returns {number} The count.
 */
const filledBoxes = () => pageBoxes().filter((el) => isField(el) && textOf(el) !== "").length;

/**
 * Whether a local storage key is one of Keep my work's settings, which clearing settings leaves alone.
 *
 * @param {string} key - The key.
 * @returns {boolean} True if it's one of them.
 */
const isWorkSetting = (key) => key === work.KEEP_KEY || key === work.KEEP_FOR_KEY;

/**
 * How many settings are saved: the site's own, other than Keep my work's.
 *
 * @returns {number} The count.
 */
const savedSettings = () => Object.keys(localStorage).filter((key) => !isWorkSetting(key) && getLocalStorageItem(key) !== false).length;

/**
 * A count with its noun, made plural when it needs to be.
 *
 * @param {number} count - How many.
 * @param {string} noun - The noun for one, such as "box".
 * @param {string} [plural] - The noun for several (default: the noun with "s").
 * @returns {string} Such as "1 box" or "3 boxes".
 */
const counted = (count, noun, plural = `${noun}s`) => `${count.toLocaleString()} ${count === 1 ? noun : plural}`;

/**
 * Applies what's saved now, after settings are cleared or put back: the theme, the sidebar panel and the display
 * settings, and tells pages such as Settings, which show them.
 *
 * @returns {void}
 */
const applySettings = () => {
    applyTheme(getLocalStorageItem("theme") || "auto", { save: false });
    document.dispatchEvent(new CustomEvent("convrtr:sidebarpanel", { detail: { open: getLocalStorageItem("sidebarPanel") !== "closed", save: false } }));
    applyDisplayPreferences();
};

/**
 * Sets one of the dialog's choices: whether it's ticked, whether it can be, and the line saying what it holds.
 *
 * @param {string} name - The choice: "page", "work" or "settings".
 * @param {string} detail - What it holds, such as "2 boxes with text", or why there's nothing.
 * @param {boolean} available - Whether there's anything to clear.
 * @param {boolean} ticked - Whether it starts ticked.
 * @returns {void}
 */
function setChoice(name, detail, available, ticked) {
    const input = dialog.querySelector(`[name="${name}"]`);
    input.disabled = !available;
    input.checked = available && ticked;
    input.closest(".clear-data__choice").classList.toggle("is-empty", !available);
    dialog.querySelector(`[data-detail="${name}"]`).textContent = detail;
}

/**
 * Turns Clear off while nothing is ticked.
 *
 * @returns {void}
 */
function updateGo() {
    dialog.querySelector("[data-clear-go]").disabled = !dialog.querySelector(".clear-data__choice input:checked");
}

/**
 * Opens the dialog, saying what each choice holds now. Only the page's boxes start ticked.
 *
 * @returns {Promise<void>} Once it's open.
 */
async function openDialog() {
    const boxes = filledBoxes();
    setChoice("page", boxes ? `${counted(boxes, "box", "boxes")} with text` : "Nothing to clear", boxes > 0, true);
    const usable = await work.canKeepWork();
    const records = usable ? await work.listWork() : [];
    setChoice("work", records.length ? `Kept by Keep my work for ${counted(records.length, "tool")}` : "Nothing saved", records.length > 0, false);
    const settings = savedSettings();
    setChoice("settings", settings ? `${counted(settings, "setting")}, such as the theme and Live typing` : "Nothing saved", settings > 0, false);
    updateGo();
    dialog.returnValue = "";
    dialog.showModal();
}

/**
 * Empties the page's boxes and results, giving back what they held for Undo. A held box (ui/held.js) gives its whole
 * text.
 *
 * @returns {{el: HTMLElement, value: string, copy?: string}[]} What each one held.
 */
function clearPage() {
    const before = [];
    for (const el of pageBoxes()) {
        if (isField(el)) {
            if (textOf(el) === "") {
                continue;
            }
            before.push({ el, value: textOf(el) });
            clearHeld(el);
            el.value = "";
        } else if (el.innerHTML !== "") {
            before.push({ el, value: el.innerHTML, copy: el.dataset.copy });
            el.innerHTML = "";
            delete el.dataset.copy;
        }
    }
    // For pages that show something about the boxes, such as the line under each one in Convrtrs
    document.dispatchEvent(new CustomEvent("convrtr:reset"));
    return before;
}

/**
 * Puts the page's boxes back as clearPage found them.
 *
 * @param {{el: HTMLElement, value: string, copy?: string}[]} before - What clearPage gave.
 * @returns {void}
 */
function restorePage(before) {
    for (const { el, value, copy } of before) {
        if (!el.isConnected) {
            continue;
        }
        if (el.localName === "textarea") {
            fillBox(el, value);
        } else if (isField(el)) {
            el.value = value;
        } else {
            el.innerHTML = value;
            if (copy !== undefined) {
                el.dataset.copy = copy;
            }
        }
    }
    document.dispatchEvent(new CustomEvent("convrtr:restored"));
}

/**
 * Clears settings, other than Keep my work's, giving back everything that was saved for Undo.
 *
 * @returns {[string, string][]} Every local storage item, as it was.
 */
function clearSettings() {
    const before = Object.entries(localStorage);
    localStorage.clear();
    for (const [key, value] of before) {
        if (isWorkSetting(key)) {
            localStorage.setItem(key, value);
        }
    }
    applySettings();
    return before;
}

/**
 * Puts settings back as clearSettings found them.
 *
 * @param {[string, string][]} before - What clearSettings gave.
 * @returns {void}
 */
function restoreSettings(before) {
    localStorage.clear();
    for (const [key, value] of before) {
        localStorage.setItem(key, value);
    }
    applySettings();
}

/**
 * Joins a list of things in words: "a", "a and b", "a, b and c".
 *
 * @param {string[]} items - The things.
 * @returns {string} The list.
 */
const listed = (items) => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0]);

/**
 * Clears what's ticked, then says what went, with Undo.
 *
 * @param {{page: boolean, work: boolean, settings: boolean}} chosen - What to clear.
 * @param {HTMLElement} button - The Clear data button that opened the dialog, which spins while it works.
 * @returns {Promise<void>} Once it's cleared.
 */
async function clearChosen(chosen, button) {
    const icon = button?.querySelector(".bi");
    icon?.classList.add("convrtr-spin");
    const page = chosen.page ? clearPage() : null;
    const records = chosen.work ? await work.clearAllWork() : null;
    const settings = chosen.settings ? clearSettings() : null;
    if (records || settings) {
        document.dispatchEvent(new CustomEvent("convrtr:datachanged"));
    }
    setTimeout(() => icon?.classList.remove("convrtr-spin"), 600);

    const what = listed([chosen.page && "this page's boxes", chosen.work && "saved work", chosen.settings && "settings"].filter(Boolean));
    // Undo stays until it's used or closed, rather than going after a time, and takes focus, so it's easy to reach
    showToast("Cleared", `Cleared ${what}.`, "convrtr", 0, false, {
        label: "Undo",
        focus: true,
        onClick: async () => {
            if (settings) {
                restoreSettings(settings);
            }
            if (records) {
                await work.putAllWork(records);
            }
            if (records || settings) {
                document.dispatchEvent(new CustomEvent("convrtr:datachanged"));
            }
            if (page) {
                restorePage(page);
            }
            showToast("Put back", `Put back ${what}.`, "convrtr", 3000);
            button?.focus();
        },
    });
}

if (dialog && buttons.length) {
    let opener = null;
    for (const button of buttons) {
        button.addEventListener("click", () => {
            opener = button;
            bootstrap.Tooltip.getInstance(button)?.hide();
            openDialog();
        });
    }
    dialog.addEventListener("change", updateGo);
    // The form closes the dialog with the button's value: "clear", or "cancel"; Escape leaves it empty
    dialog.addEventListener("close", () => {
        if (dialog.returnValue !== "clear") {
            return;
        }
        const chosen = Object.fromEntries(["page", "work", "settings"].map((name) => [name, dialog.querySelector(`[name="${name}"]`).checked]));
        if (chosen.page || chosen.work || chosen.settings) {
            clearChosen(chosen, opener);
        }
    });
    // A click on the backdrop, outside the dialog's box, cancels it
    dialog.addEventListener("click", (event) => {
        if (event.target === dialog) {
            const box = dialog.getBoundingClientRect();
            const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
            if (!inside) {
                dialog.close("cancel");
            }
        }
    });
}
