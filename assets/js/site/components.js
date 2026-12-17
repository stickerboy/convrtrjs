// Bootstrap components. Imported first by main.js, so other modules reuse these instances
// (getInstance / getOrCreateInstance) instead of creating duplicates.

// Enable tooltips
const tooltipTriggerList = document.querySelectorAll(`[data-bs-toggle="tooltip"]`);
const tooltipList = [...tooltipTriggerList].map(tooltipTriggerEl => new bootstrap.Tooltip(tooltipTriggerEl));

// Enable dropdowns
const dropdownElementList = document.querySelectorAll(".dropdown-toggle");
const dropdownList = [...dropdownElementList].map(dropdownToggleEl => new bootstrap.Dropdown(dropdownToggleEl));

// How long a tooltip stays up on a touch screen, where a tap counts as hovering until something else is tapped
const TOUCH_TOOLTIP_MS = 2000;

/**
 * Hides every tooltip on the page.
 *
 * @returns {void}
 */
function hideAllTooltips() {
    document.querySelectorAll(`[data-bs-toggle="tooltip"], [data-bs-original-title]`).forEach(el => {
        bootstrap.Tooltip.getInstance(el)?.hide();
    });
}

// A menu opening, or the page going out of sight (another app, or the app's own settings), leaves no tooltip behind
document.addEventListener("show.bs.dropdown", hideAllTooltips);
document.addEventListener("visibilitychange", () => {
    if (document.hidden) hideAllTooltips();
});
window.addEventListener("pagehide", hideAllTooltips);

// On touch screens, tooltips go away on their own
if (matchMedia("(hover: none)").matches) {
    document.addEventListener("shown.bs.tooltip", event => {
        const tooltip = bootstrap.Tooltip.getInstance(event.target);
        setTimeout(() => tooltip?.hide(), TOUCH_TOOLTIP_MS);
    });
}
