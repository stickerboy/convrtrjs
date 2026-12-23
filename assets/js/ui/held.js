// Boxes too long to draw quickly. Drawing millions of characters freezes the page for seconds (Binary is 9 times the
// length of its text), so a box filled with more than HOLD_LIMIT characters keeps its text here instead, and shows
// how long it is with a "Show it" button. Copy, Download and Select All (site/controls.js) read the text from here, so
// they still use all of it.

export const HOLD_LIMIT = 100000;

// Each held box's text, by its textarea
const held = new WeakMap();

/**
 * A box's text, whether it's held or shown.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @returns {string} Its text.
 */
export function textOf(box) {
    return held.has(box) ? held.get(box) : box.value;
}

/**
 * Whether a box is holding its text rather than showing it.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @returns {boolean} True if it's held.
 */
export function isHeld(box) {
    return held.has(box);
}

/**
 * The panel shown in place of a held box, made the first time it's needed, just before the box.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @returns {HTMLElement} The panel.
 */
function panelFor(box) {
    if (box.previousElementSibling?.classList.contains("held-box")) {
        return box.previousElementSibling;
    }
    const panel = document.createElement("div");
    panel.className = "held-box";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", box.labels?.[0]?.textContent.trim() ?? "Box");
    panel.hidden = true;
    const count = document.createElement("strong");
    count.dataset.heldCount = "";
    const note = document.createElement("span");
    note.textContent = "Too long to show quickly. Copy and Download use all of it.";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "btn btn-light";
    button.textContent = "Show it";
    button.addEventListener("click", () => {
        showHeld(box);
        box.focus();
    });
    panel.append(count, note, button);
    box.before(panel);
    return panel;
}

/**
 * Fills a box with text, holding it instead if it's too long to draw quickly.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @param {string} text - Its text.
 * @returns {void}
 */
export function fillBox(box, text) {
    if (text.length <= HOLD_LIMIT) {
        clearHeld(box);
        box.value = text;
        return;
    }
    // Moving focus off the box before it's hidden, to its panel's button, so keyboard users aren't left nowhere
    const hadFocus = document.activeElement === box;
    held.set(box, text);
    box.value = "";
    box.hidden = true;
    const panel = panelFor(box);
    panel.querySelector("[data-held-count]").textContent = `${text.length.toLocaleString()} characters`;
    panel.hidden = false;
    if (hadFocus) {
        panel.querySelector("button").focus();
    }
}

/**
 * Shows a held box's text in the box, which can take a moment for very long text.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @returns {void}
 */
export function showHeld(box) {
    if (!held.has(box)) {
        return;
    }
    const text = held.get(box);
    clearHeld(box);
    box.value = text;
}

/**
 * Lets go of a box's held text, if any, and shows the box again, empty.
 *
 * @param {HTMLTextAreaElement} box - The box.
 * @returns {void}
 */
export function clearHeld(box) {
    if (!held.has(box)) {
        return;
    }
    held.delete(box);
    box.hidden = false;
    panelFor(box).hidden = true;
}
