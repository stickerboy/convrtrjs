// The Settings page (settings.njk). Each setting saves as soon as it changes, with the same key and value as the control
// elsewhere on the site that sets it, so they always agree. Your data lists what's saved, exports it to a file and
// imports one (showing what would change first), and Reset all settings clears it. Reset and import offer an Undo.
// Keep my work's settings and saved work are kept apart from the rest: Reset leaves them alone, export never includes
// them, and Clear all saved work, with its own Undo, leaves the settings alone.
import { getLocalStorageItem, isKeptApart, isToolOpen, saveLocalStorage, saveToolOpen } from "../ui/storage.js";
import * as consent from "../ui/consent.js";
import { inApp } from "../ui/app.js";
import { saveFile } from "../ui/download.js";
import * as work from "../ui/work.js";
import { applyDisplayPreferences } from "./preferences.js";
import { applyTheme } from "./theme.js";
import { escapeHtml } from "../ui/escape.js";

const page = document.querySelector("[data-settings]");

if (page) {
    const status = document.getElementById("settingsStatus");
    const sidebar = document.querySelector(".nav-bar .sidebar");
    const desktop = window.matchMedia("(min-width: 768px)");

    /**
     * Shows "Saved" beside what changed for a moment, says it once to screen readers, and updates Your data.
     *
     * @param {string} id - The setting's id, as its "Saved" note's data-saved names it.
     * @param {string} what - What was saved, such as "Theme", for screen readers.
     * @returns {void}
     */
    const saved = (id, what) => {
        const note = page.querySelector(`[data-saved="${id}"]`);
        if (note) {
            note.classList.add("is-shown");
            clearTimeout(note.hideTimer);
            note.hideTimer = setTimeout(() => note.classList.remove("is-shown"), 1500);
        }
        status.textContent = `${what} saved`;
        renderData();
    };

    /**
     * Marks the chosen button in a row of buttons that offers a few values, such as the theme.
     *
     * @param {Element} group - The row of buttons.
     * @param {string} value - The value chosen, as a button's data-value.
     * @returns {void}
     */
    const showSegments = (group, value) => {
        for (const button of group.querySelectorAll("button")) {
            button.setAttribute("aria-pressed", String(button.dataset.value === value));
        }
    };

    // ---------- Appearance ----------
    const theme = document.getElementById("settingTheme");
    /**
     * Marks the chosen theme in the Theme row.
     *
     * @param {string} value - "auto", "light" or "dark".
     * @returns {void}
     */
    const showTheme = (value) => showSegments(theme, value);
    theme.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (button) {
            applyTheme(button.dataset.value);
            saved("settingTheme", "Theme");
        }
    });
    // The navbar's theme menu changes it too
    document.addEventListener("convrtr:themechange", (event) => {
        showTheme(event.detail.theme);
        renderData();
    });

    const panel = document.getElementById("settingPanel");
    panel.addEventListener("change", () => {
        document.dispatchEvent(new CustomEvent("convrtr:sidebarpanel", { detail: { open: panel.checked } }));
        saved("settingPanel", "Tool list setting");
    });
    // The toggle at the top left changes it too, from md up
    if (sidebar) {
        new MutationObserver(() => {
            if (desktop.matches) {
                panel.checked = sidebar.dataset.panel !== "closed";
                renderData();
            }
        }).observe(sidebar, { attributes: true, attributeFilter: ["data-panel"] });
    }

    // ---------- Switches saved as "on" or "off" ----------
    // Live typing uses the same keys, names and values as the switches on the tools (ui/tool-frame.js,
    // tools/text/convrtrs.js); the display settings are applied by site/preferences.js
    const SWITCHES = [
        { id: "settingReduceMotion", key: "reduceMotion", name: "Reduce motion", description: "Whether the site's animations are turned off" },
        { id: "settingCompact", key: "compactLayout", name: "Compact layout", description: "Whether pages use tighter spacing" },
        { id: "settingLive", key: "toolsLive", name: "Live typing", description: "Whether tools convert as you type" },
        { id: "settingConvrtrsLive", key: "convrtrsLive", name: "Convrtrs live typing", description: "Whether Convrtrs converts as you type" },
        { id: "settingAboutOpen", key: "aboutOpen", name: "More about this tool", description: "Whether each tool's More about this tool starts open" },
        { id: "settingMono", key: "monoBoxes", name: "Monospace text", description: "Whether tool boxes use monospace text" },
        { id: "settingChain", key: "chainDecoders", name: "Chain decoders", description: "Whether Convrtrs starts with Chain decoders on" },
        { id: "settingPreserve", key: "preserveSpaces", name: "Preserve spaces", description: "Whether Text tools starts with Preserve spaces on" },
    ];
    for (const setting of SWITCHES) {
        const input = document.getElementById(setting.id);
        input.addEventListener("change", () => {
            saveLocalStorage(setting.key, setting.name, input.checked ? "on" : "off", setting.description);
            applyDisplayPreferences();
            saved(setting.id, setting.name);
        });
    }

    // ---------- Choices of a few values (a row of buttons) ----------
    const SEGMENTS = [
        { id: "settingBoxSize", key: "boxTextSize", name: "Text size", description: "The size of the text in tool boxes", start: "normal" },
        { id: "settingMorsenary", key: "morsenaryDigits", name: "Morsenary digits", description: "Which Morse mark Convrtrs reads as 0 in Morsenary", start: "default" },
    ];
    for (const setting of SEGMENTS) {
        const group = document.getElementById(setting.id);
        group.addEventListener("click", (event) => {
            const button = event.target.closest("button");
            if (button) {
                saveLocalStorage(setting.key, setting.name, button.dataset.value, setting.description);
                applyDisplayPreferences();
                showSegments(group, button.dataset.value);
                saved(setting.id, setting.name);
            }
        });
    }

    // ---------- Caesar shift ----------
    // Saved once it's a whole number from 1 to 25; anything else goes back to what was saved when you leave the box
    const caesarShift = document.getElementById("settingCaesarShift");
    /**
     * Whether the Caesar shift box holds a whole number from 1 to 25, so it can be saved.
     *
     * @returns {boolean} Whether it can be saved.
     */
    const validShift = () => /^\d+$/.test(caesarShift.value) && caesarShift.value >= 1 && caesarShift.value <= 25;
    caesarShift.addEventListener("input", () => {
        if (validShift()) {
            saveLocalStorage("caesarShift", "Caesar shift", String(Number(caesarShift.value)), "The shift the Caesar cipher starts on");
            saved("settingCaesarShift", "Caesar shift");
        }
    });
    caesarShift.addEventListener("change", () => {
        if (!validShift()) {
            caesarShift.value = getLocalStorageItem("caesarShift") || "3";
        }
    });

    const delimiter = document.getElementById("settingDelimiter");
    delimiter.setAttribute("aria-describedby", "settingDelimiter-hint");
    delimiter.addEventListener("change", () => {
        saveLocalStorage("hexDelimiter", "Hex delimiter", delimiter.value, "What goes between bytes when a tool writes hex");
        saved("settingDelimiter", "Hex delimiter");
    });

    // ---------- Category pages ----------
    const categories = [...page.querySelectorAll("[data-settings-category]")];
    /**
     * The switches for each tool in a category, on its fold.
     *
     * @param {Element} category - The category's fold.
     * @returns {HTMLInputElement[]} The switches.
     */
    const toolSwitches = (category) => [...category.querySelectorAll("[data-tool-key]")];
    /**
     * Says how many of a category's tools start open, such as "2 of 3 open", on its fold.
     *
     * @param {Element} category - The category's fold.
     * @returns {void}
     */
    const countCategory = (category) => {
        const switches = toolSwitches(category);
        const open = switches.filter((input) => input.checked).length;
        category.querySelector("[data-category-count]").textContent =
            open === switches.length ? "All open" : open === 0 ? "All collapsed" : `${open} of ${switches.length} open`;
    };
    /**
     * Saves whether a tool starts open on its category page, from its switch.
     *
     * @param {HTMLInputElement} input - The tool's switch.
     * @returns {void}
     */
    const saveTool = (input) => saveToolOpen(input.dataset.toolKey, input.dataset.toolName, input.checked);
    for (const category of categories) {
        const name = category.dataset.categoryName;
        category.addEventListener("change", (event) => {
            const input = event.target.closest("[data-tool-key]");
            if (input) {
                saveTool(input);
                countCategory(category);
                saved(`category-${category.dataset.settingsCategory}`, input.dataset.toolName);
            }
        });
        for (const [selector, open] of [["[data-open-all]", true], ["[data-close-all]", false]]) {
            category.querySelector(selector).addEventListener("click", () => {
                for (const input of toolSwitches(category)) {
                    input.checked = open;
                    saveTool(input);
                }
                countCategory(category);
                saved(`category-${category.dataset.settingsCategory}`, `${name}: ${open ? "all open" : "all collapsed"}`);
            });
        }
    }

    // ---------- Your data ----------
    const data = document.getElementById("settingsData");
    const toolNames = new Map([...page.querySelectorAll("[data-tool-key]")].map((input) => [input.dataset.toolKey, input.dataset.toolName]));
    /**
     * Gives text a capital first letter, such as "On" from "on".
     *
     * @param {string} text - The text.
     * @returns {string} The text with a capital first letter.
     */
    const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1);
    // Saved values in plain words; anything else saved is listed by its own name
    const LABELS = {
        theme: ["Theme", capitalise],
        sidebarPanel: ["Tool list beside the sidebar", (value) => (value === "closed" ? "Hidden" : "Shown")],
        reduceMotion: ["Reduce motion", capitalise],
        compactLayout: ["Compact layout", capitalise],
        toolsLive: ["Live typing", capitalise],
        convrtrsLive: ["Live typing in Convrtrs", capitalise],
        aboutOpen: ["More about this tool", (value) => (value === "on" ? "Open to start with" : "Closed to start with")],
        monoBoxes: ["Monospace text in the boxes", capitalise],
        chainDecoders: ["Chain decoders in Convrtrs", (value) => (value === "on" ? "On to start with" : "Off to start with")],
        preserveSpaces: ["Preserve spaces in Text tools", (value) => (value === "on" ? "On to start with" : "Off to start with")],
        caesarShift: ["Caesar shift", (value) => value],
        morsenaryDigits: ["Morsenary digits", (value) => (value === "flipped" ? "- = 0" : ". = 0")],
        boxTextSize: ["Text size in the boxes", (value) => ({ small: "Smaller", large: "Larger" })[value] || "Normal"],
        hexDelimiter: ["Hex delimiter", (value) => [...delimiter.options].find((option) => option.value === value)?.textContent.trim() || value],
    };

    // Which of the page's groups each saved setting is listed under; anything else goes under Other
    const DATA_GROUPS = {
        Appearance: ["theme", "sidebarPanel", "reduceMotion", "compactLayout"],
        Tools: ["toolsLive", "convrtrsLive", "aboutOpen", "monoBoxes", "boxTextSize", "hexDelimiter"],
        "Tool defaults": ["chainDecoders", "preserveSpaces", "caesarShift", "morsenaryDigits"],
    };
    /**
     * Which of the page's groups a saved setting is listed under in Your data.
     *
     * @param {string} key - The setting's local storage key.
     * @returns {string} The group's name, or "Other".
     */
    const dataGroup = (key) => Object.keys(DATA_GROUPS).find((name) => DATA_GROUPS[name].includes(key)) ?? "Other";

    /**
     * Lists everything saved under Your data, by group and in plain words, and turns Reset and Export off when
     * there's nothing to reset or export.
     *
     * @returns {void}
     */
    function renderData() {
        const rows = [];
        const collapsed = [];
        // Known settings first, in the order the page shows them, then anything else by key
        const order = Object.keys(LABELS);
        const keys = Object.keys(localStorage).sort((a, b) => ((order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)) || a.localeCompare(b));
        for (const key of keys) {
            // Shown with their own switches, below, rather than with the settings Reset puts back
            if (isKeptApart(key)) {
                continue;
            }
            if (toolNames.has(key)) {
                if (!isToolOpen(key)) {
                    collapsed.push(toolNames.get(key));
                }
                continue;
            }
            const value = getLocalStorageItem(key);
            if (LABELS[key]) {
                rows.push([LABELS[key][0], LABELS[key][1](String(value)), dataGroup(key)]);
            } else {
                let name = key;
                try {
                    name = JSON.parse(localStorage.getItem(key))?.name || key;
                } catch {
                    // Saved by something else, as plain text
                }
                rows.push([name, value === false ? localStorage.getItem(key) : value, "Other"]);
            }
        }
        if (collapsed.length) {
            rows.push(["Tools that start collapsed", collapsed.length <= 4 ? collapsed.join(", ") : `${collapsed.length} tools`, "Category pages"]);
        }
        const groupsInOrder = [...Object.keys(DATA_GROUPS), "Category pages", "Other"];
        data.innerHTML = rows.length
            ? `<div class="settings-data__groups">${groupsInOrder.filter((group) => rows.some((row) => row[2] === group)).map((group) => `<section><h3 class="settings-data__heading">${group}</h3><dl class="settings-data__list">${
                rows.filter((row) => row[2] === group).map(([name, value]) => `<div><dt>${escapeHtml(name)}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl></section>`).join("")}</div>`
            : `<p class="settings-data__empty">Nothing saved yet. Everything is as it starts.</p>`;
        document.getElementById("settingsDataCount").textContent = rows.length ? `${rows.length} setting${rows.length === 1 ? "" : "s"}` : "Nothing saved";
        reset.disabled = rows.length === 0;
        exportButton.disabled = !Object.keys(localStorage).some((key) => IMPORTABLE.has(key));
    }

    // Reset, with an Undo in place of a confirm dialog. Undo puts back exactly what was saved.
    const reset = document.getElementById("settingsReset");
    const undo = document.getElementById("settingsUndo");
    let before = null;
    /**
     * Applies what's saved now, after a reset, undo or import: the theme, the sidebar panel, the display settings
     * and every control on the page.
     *
     * @returns {void}
     */
    const applySaved = () => {
        applyTheme(getLocalStorageItem("theme") || "auto", { save: false });
        document.dispatchEvent(new CustomEvent("convrtr:sidebarpanel", { detail: { open: getLocalStorageItem("sidebarPanel") !== "closed", save: false } }));
        applyDisplayPreferences();
        showAll();
    };
    /**
     * Shows the Undo bar with a message, and moves focus to its button.
     *
     * @param {string} message - What was done, such as "All settings are back to how they start."
     * @returns {void}
     */
    const offerUndo = (message) => {
        document.getElementById("settingsUndoText").textContent = message;
        undo.hidden = false;
        document.getElementById("settingsUndoButton").focus();
        status.textContent = message;
    };
    reset.addEventListener("click", () => {
        before = Object.entries(localStorage);
        localStorage.clear();
        // Saved work stays, so whether it's kept, and for how long, stay too, as does the analytics choice
        for (const [key, value] of before) {
            if (isKeptApart(key)) {
                localStorage.setItem(key, value);
            }
        }
        applySaved();
        offerUndo("All settings are back to how they start.");
    });
    document.getElementById("settingsUndoButton").addEventListener("click", () => {
        // Cleared first, so settings an import added go too
        localStorage.clear();
        for (const [key, value] of before ?? []) {
            localStorage.setItem(key, value);
        }
        before = null;
        applySaved();
        undo.hidden = true;
        reset.focus();
        status.textContent = "Settings restored";
    });

    // ---------- Export and import ----------
    // Every setting a file can carry: the name and description Settings saves it with, what it starts as, and the values
    // it can take. Anything else in a file is skipped, so importing can only set what Settings itself can.
    /**
     * The navbar theme menu's button for a theme, which has the theme's name and description.
     *
     * @param {string} value - "auto", "light" or "dark".
     * @returns {HTMLElement|null} The button, if the page has it.
     */
    const themeToggle = (value) => document.querySelector(`[data-bs-theme-value="${value}"]`);
    /**
     * The values a row of buttons offers, such as the theme's.
     *
     * @param {Element} group - The row of buttons.
     * @returns {string[]} Each button's data-value.
     */
    const valuesOf = (group) => [...group.querySelectorAll("button")].map((button) => button.dataset.value);
    const IMPORTABLE = new Map([
        ["theme", { name: (value) => themeToggle(value)?.dataset.themeName || "Theme", description: (value) => themeToggle(value)?.dataset.themeDescription || "", start: "auto", valid: (value) => valuesOf(theme).includes(value) }],
        ["sidebarPanel", { name: "Sidebar panel", description: "Whether the list of tools beside the sidebar is shown", start: "open", valid: (value) => value === "open" || value === "closed" }],
        ...SWITCHES.map((setting) => [setting.key, { ...setting, start: "off", valid: (value) => value === "on" || value === "off" }]),
        ...SEGMENTS.map((setting) => [setting.key, { ...setting, valid: (value) => valuesOf(document.getElementById(setting.id)).includes(value) }]),
        ["caesarShift", { name: "Caesar shift", description: "The shift the Caesar cipher starts on", start: "3", valid: (value) => /^\d+$/.test(value) && value >= 1 && value <= 25 }],
        ["hexDelimiter", { name: "Hex delimiter", description: "What goes between bytes when a tool writes hex", start: " ", valid: (value) => [...delimiter.options].some((option) => option.value === value) }],
        ...[...toolNames].map(([key, name]) => [key, { name, tool: true, start: "true", valid: (value) => value === "true" || value === "false" }]),
    ]);
    /**
     * A setting's name or description, which may depend on its value, as the theme's do.
     *
     * @param {string|((value: string) => string)} field - The text, or a function giving it from the value.
     * @param {string} value - The setting's value.
     * @returns {string} The text.
     */
    const text = (field, value) => (typeof field === "function" ? field(value) : field);
    /**
     * Saves an imported setting with the name and description Settings saves it with.
     *
     * @param {string} key - The setting's key, one of IMPORTABLE's.
     * @param {string} value - Its value, already checked as valid.
     * @returns {void}
     */
    const saveSetting = (key, value) => {
        const setting = IMPORTABLE.get(key);
        if (setting.tool) {
            saveToolOpen(key, setting.name, value === "true");
        } else {
            saveLocalStorage(key, text(setting.name, value), value, text(setting.description, value));
        }
    };
    /**
     * A setting and its value in plain words, as Your data shows them.
     *
     * @param {string} key - The setting's key, one of IMPORTABLE's.
     * @param {string} value - Its value.
     * @returns {[string, string]} Its name and its value in words.
     */
    const describe = (key, value) => (IMPORTABLE.get(key).tool
        ? [`${IMPORTABLE.get(key).name} on its category page`, value === "false" ? "Collapsed" : "Open"]
        : [LABELS[key][0], LABELS[key][1](value)]);

    const exportButton = document.getElementById("settingsExport");
    exportButton.addEventListener("click", () => {
        const settings = {};
        for (const key of Object.keys(localStorage)) {
            if (IMPORTABLE.has(key) && getLocalStorageItem(key) !== false) {
                settings[key] = String(getLocalStorageItem(key));
            }
        }
        const file = new Blob([JSON.stringify({ app: "Convrtr", version: 1, exported: new Date().toISOString(), settings }, null, 2)], { type: "application/json" });
        saveFile(`convrtr-settings-${new Date().toISOString().slice(0, 10)}.json`, file);
        status.textContent = "Settings exported";
    });

    const importFile = document.getElementById("settingsImportFile");
    const importPanel = document.getElementById("settingsImport");
    const importTitle = document.getElementById("settingsImportTitle");
    const importBody = importPanel.querySelector("[data-import-body]");
    const importActions = importPanel.querySelector("[data-import-actions]");
    let importing = [];
    /**
     * Shows the import panel: what a file would change, or why it can't be imported.
     *
     * @param {string} title - The panel's heading.
     * @param {string} body - Its content, as HTML (anything from the file is escaped before it gets here).
     * @param {{error?: boolean, canApply?: boolean}} [options] - Whether it's an error, and whether Import can be
     *   applied.
     * @returns {void}
     */
    const showImport = (title, body, { error = false, canApply = false } = {}) => {
        importTitle.textContent = title;
        importBody.innerHTML = body;
        importPanel.classList.toggle("is-error", error);
        document.getElementById("settingsImportApply").hidden = !canApply;
        document.getElementById("settingsImportCancel").textContent = canApply ? "Cancel" : "Close";
        importActions.hidden = false;
        importPanel.hidden = false;
        importPanel.focus();
    };
    document.getElementById("settingsImportButton").addEventListener("click", () => importFile.click());
    importFile.addEventListener("change", async () => {
        const file = importFile.files[0];
        importFile.value = "";
        if (!file) {
            return;
        }
        let settings;
        try {
            if (file.size > 100000) {
                throw new Error("too large");
            }
            const parsed = JSON.parse(await file.text());
            settings = parsed?.app === "Convrtr" ? parsed.settings : null;
        } catch {
            settings = null;
        }
        if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
            showImport(`${file.name} isn't a Convrtr settings file`, `<p class="settings-import__note">Choose a file made with Export settings, which is named like convrtr-settings-2026-11-04.json.</p>`, { error: true });
            return;
        }
        importing = [];
        let skipped = 0;
        for (const [key, value] of Object.entries(settings)) {
            const setting = IMPORTABLE.get(key);
            if (!setting || typeof value !== "string" || !setting.valid(value)) {
                skipped++;
                continue;
            }
            const now = getLocalStorageItem(key);
            if ((now === false ? setting.start : String(now)) !== value) {
                importing.push([key, value]);
            }
        }
        const skippedNote = skipped ? `<p class="settings-import__note">${skipped} ${skipped === 1 ? "item" : "items"} in the file ${skipped === 1 ? "isn't a setting" : "aren't settings"} this page knows, so ${skipped === 1 ? "it'll" : "they'll"} be left out.</p>` : "";
        if (!importing.length) {
            showImport(`${file.name} has the same settings you have now`, skippedNote);
            return;
        }
        /**
         * A setting's value now, or what it starts as if nothing's saved.
         *
         * @param {string} key - The setting's key, one of IMPORTABLE's.
         * @returns {string} Its value.
         */
        const now = (key) => (getLocalStorageItem(key) === false ? IMPORTABLE.get(key).start : String(getLocalStorageItem(key)));
        const changes = importing.map(([key, value]) => {
            const [name, after] = describe(key, value);
            return `<li><b>${escapeHtml(name)}:</b> ${escapeHtml(describe(key, now(key))[1])} → ${escapeHtml(after)}</li>`;
        }).join("");
        showImport(`${file.name} changes ${importing.length} ${importing.length === 1 ? "setting" : "settings"}`, `<ul class="settings-import__changes">${changes}</ul>${skippedNote}`, { canApply: true });
    });
    document.getElementById("settingsImportApply").addEventListener("click", () => {
        before = Object.entries(localStorage);
        for (const [key, value] of importing) {
            saveSetting(key, value);
        }
        const count = importing.length;
        importing = [];
        importPanel.hidden = true;
        applySaved();
        offerUndo(`${count} ${count === 1 ? "setting" : "settings"} imported.`);
    });
    document.getElementById("settingsImportCancel").addEventListener("click", () => {
        importing = [];
        importPanel.hidden = true;
        document.getElementById("settingsImportButton").focus();
    });

    // ---------- Keep my work ----------
    const keepWork = document.getElementById("settingKeepWork");
    const keepWorkHint = document.getElementById("settingKeepWork-hint");
    const keepFor = document.getElementById("settingKeepFor");
    const workList = document.getElementById("settingsWork");
    const workClear = document.getElementById("settingsWorkClear");
    const workUndo = document.getElementById("settingsWorkUndo");
    let workBefore = null;
    let workUsable = true;

    /**
     * Lists each tool's saved work under Saved work, newest first, with how much and how old, and a Clear button for
     * each. Clear all is turned off when there's nothing to clear.
     *
     * @returns {Promise<void>} Once it's drawn.
     */
    const renderWork = async () => {
        const records = workUsable ? await work.listWork() : [];
        const now = Date.now();
        workList.innerHTML = records.length
            ? `<dl class="settings-data__list settings-work__list">${records.map((record) => `<div><dt>${escapeHtml(record.name)}</dt><dd>` +
                `<span>${work.workSize(record.inputs)} · ${work.timeAgo(now - record.updated)} ago</span>` +
                `<button type="button" class="btn btn-link tool-work__action" data-clear-work="${escapeHtml(record.key)}">Clear<span class="visually-hidden"> ${escapeHtml(record.name)}'s work</span></button></dd></div>`).join("")}</dl>`
            : `<p class="settings-data__empty">${!workUsable ? "This browser can't keep work." : work.isKeeping() ? "No saved work yet." : "No saved work. Turn on Keep my work to keep what you type."}</p>`;
        document.getElementById("settingsWorkCount").textContent = records.length ? `${records.length} tool${records.length === 1 ? "" : "s"}` : "Nothing saved";
        workClear.disabled = records.length === 0;
    };

    /**
     * Shows saved work's Undo bar with a message, and moves focus to its button.
     *
     * @param {string} message - What was done, such as "All saved work cleared."
     * @param {object[]} records - The records to put back if Undo is pressed.
     * @param {boolean} [turnOn] - Whether Undo turns Keep my work back on too.
     * @returns {void}
     */
    const offerWorkUndo = (message, records, turnOn = false) => {
        workBefore = { records, turnOn };
        document.getElementById("settingsWorkUndoText").textContent = message;
        workUndo.hidden = false;
        document.getElementById("settingsWorkUndoButton").focus();
        status.textContent = message;
    };

    keepWork.addEventListener("change", async () => {
        work.setKeeping(keepWork.checked);
        saved("settingKeepWork", "Keep my work");
        if (!keepWork.checked) {
            // Off always means nothing is kept
            const records = await work.clearAllWork();
            await renderWork();
            if (records.length) {
                offerWorkUndo("Keep my work is off, and saved work is cleared.", records, true);
            }
        } else {
            await renderWork();
        }
    });
    keepFor.addEventListener("click", async (event) => {
        const button = event.target.closest("button");
        if (button) {
            work.setKeepFor(button.dataset.value);
            showSegments(keepFor, button.dataset.value);
            saved("settingKeepFor", "Keep it for");
            await renderWork();
        }
    });
    workList.addEventListener("click", async (event) => {
        const button = event.target.closest("[data-clear-work]");
        if (!button) {
            return;
        }
        const records = await work.listWork();
        const record = records.find((item) => item.key === button.dataset.clearWork);
        if (!record) {
            return;
        }
        await work.deleteWork(record.key);
        await renderWork();
        offerWorkUndo(`${record.name}'s work cleared.`, [record]);
    });
    workClear.addEventListener("click", async () => {
        const records = await work.clearAllWork();
        await renderWork();
        offerWorkUndo("All saved work cleared.", records);
    });
    document.getElementById("settingsWorkUndoButton").addEventListener("click", async () => {
        if (workBefore) {
            await work.putAllWork(workBefore.records);
            if (workBefore.turnOn) {
                work.setKeeping(true);
                keepWork.checked = true;
            }
            workBefore = null;
        }
        await renderWork();
        workUndo.hidden = true;
        (workClear.disabled ? keepWork : workClear).focus();
        status.textContent = "Saved work restored";
    });

    /**
     * Sets Keep my work's controls to what's saved, and lists saved work.
     *
     * @returns {void}
     */
    const showWork = () => {
        keepWork.checked = workUsable && work.isKeeping();
        showSegments(keepFor, work.keepFor());
        renderWork();
    };
    work.canKeepWork().then((ok) => {
        workUsable = ok;
        if (!ok) {
            keepWork.disabled = true;
            keepWorkHint.textContent = "Can't keep work in this browser. Some private windows don't allow it.";
            workClear.disabled = true;
        }
        showWork();
    });

    // ---------- Analytics cookies ----------
    // The same choice as the cookie card's (site/consent.js); either one changes the other
    const analytics = document.getElementById("settingAnalytics");
    const analyticsHint = document.getElementById("settingAnalytics-hint");
    const analyticsAbout = analyticsHint.textContent;
    /**
     * Sets the switch to the saved choice, and says when it was made.
     *
     * @returns {void}
     */
    const showAnalytics = () => {
        const choice = consent.getConsent();
        analytics.checked = choice?.choice === consent.ALLOWED;
        analyticsHint.textContent = `${analyticsAbout} ${consent.consentText(choice)}`;
    };
    if (inApp()) {
        // The Android app has no analytics, so there's nothing to choose: the switch goes, and the hint says why
        analytics.checked = false;
        analytics.disabled = true;
        analytics.closest(".setting__control").hidden = true;
        analyticsHint.textContent = "There are no analytics in the app, so nothing is counted.";
    } else {
        analytics.addEventListener("change", () => {
            consent.setConsent(analytics.checked);
            saved("settingAnalytics", "Analytics cookies");
        });
        document.addEventListener("convrtr:consent", showAnalytics);
        showAnalytics();
    }

    // The header's Clear data can clear settings and saved work, and put them back
    document.addEventListener("convrtr:datachanged", applySaved);

    // ---------- Show what's saved ----------
    /**
     * Sets every control on the page to what's saved, and lists it under Your data.
     *
     * @returns {void}
     */
    function showAll() {
        showTheme(getLocalStorageItem("theme") || "auto");
        panel.checked = getLocalStorageItem("sidebarPanel") !== "closed";
        for (const setting of SWITCHES) {
            document.getElementById(setting.id).checked = getLocalStorageItem(setting.key) === "on";
        }
        for (const setting of SEGMENTS) {
            showSegments(document.getElementById(setting.id), getLocalStorageItem(setting.key) || setting.start);
        }
        showWork();
        caesarShift.value = getLocalStorageItem("caesarShift") || "3";
        const savedDelimiter = getLocalStorageItem("hexDelimiter");
        delimiter.value = savedDelimiter === false ? " " : savedDelimiter;
        for (const category of categories) {
            for (const input of toolSwitches(category)) {
                input.checked = isToolOpen(input.dataset.toolKey);
            }
            countCategory(category);
        }
        renderData();
    }
    showAll();
    // The group links in the panel and the row above the groups are marked by site/section-links.js
}
