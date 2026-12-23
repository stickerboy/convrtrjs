import copyToClipboard from "../ui/clipboard.js";
import { showToast } from "../ui/toast.js";
import { downloadText } from "../ui/download.js";
import { textOf, isHeld, showHeld } from "../ui/held.js";

/**
 * Selects all text within an element (works with textareas and divs)
 * https://stackoverflow.com/a/20079910/3172872
 * @param {HTMLElement} element - The element containing the text to be selected.
 * @param {boolean} [trim=false] - Trim a textarea's spaces from either end before selecting it.
 * @returns {void}
 */
function selectAllText(element, trim = false) {
    if (element.localName === "textarea") {
        element.focus();
        if (trim) {
            element.value = element.value.trim();
        }
        element.setSelectionRange(0, element.value.length);
    } else {
        const selection = window.getSelection();
        selection.removeAllRanges();

        const range = document.createRange();
        range.selectNodeContents(element);
        selection.addRange(range);
    }
}

// The header's Clear data button is site/clear-data.js

// The select, copy and download buttons act on the .data-to-copy.active element in their tool pane (macros/tool-frame.njk),
// or in their card for tools without one. Results drawn as HTML, such as tables, can give their text in data-copy.

// The boxes whose red "nothing here" outline each button clears before it acts
const textareas = document.querySelectorAll(".form-control, .data-to-copy");

// Select and focus contents of an element
const selectButtons = document.getElementsByClassName("btn-select");
if (selectButtons.length > 0) {
    Array.from(selectButtons, c => c.addEventListener("click", function () {
        let card = c.closest(".tool-pane, .card");
        let textarea = card.querySelector(".data-to-copy.active");
        let dtc = textarea.localName === "textarea" ? textOf(textarea) : (textarea.dataset.copy ?? textarea.textContent);
        const tooltip = bootstrap.Tooltip.getInstance(c);

        Array.from(selectButtons, button => {
            button.classList.remove("btn-convrtr", "btn-danger");
            button.classList.add("btn-light");
        });

        Array.from(textareas, ta => {
            ta.classList.remove("is-invalid");
        });

        if (dtc.trim() === "") {
            showToast("Warning", "There is no content in the container you are trying to select", "warning");
            textarea.classList.add("is-invalid");
            tooltip.setContent({ ".tooltip-inner": "No data to select" });
            setTimeout(() => {
                tooltip.setContent({ ".tooltip-inner": "Select All" });
            }, 3430);
            c.classList.replace("btn-light", "btn-danger");
            return;
        }

        if (textarea.classList.contains("is-invalid")) {
            textarea.classList.remove("is-invalid");
        }
        c.classList.replace("btn-light", "btn-convrtr");
        tooltip.setContent({ ".tooltip-inner": "Selected!" });
        setTimeout(() => {
            c.classList.replace("btn-convrtr", "btn-light");
            tooltip.setContent({ ".tooltip-inner": "Select All" });
        }, 3430);

        // A box too long to show is shown first, as only text on the page can be selected
        if (isHeld(textarea)) {
            showHeld(textarea);
        }
        selectAllText(textarea, false);
    }));
}

// Copy current textarea contents to clipboard
const copyButtons = document.getElementsByClassName("btn-copy");
if (copyButtons.length > 0) {
    Array.from(copyButtons, c => c.addEventListener("click", function () {
        let card = c.closest(".tool-pane, .card");
        let textarea = card.querySelector(".data-to-copy.active");
        let dtc = textarea.localName === "textarea" ? textOf(textarea) : (textarea.dataset.copy ?? textarea.textContent);
        const tooltip = bootstrap.Tooltip.getInstance(c);

        Array.from(copyButtons, button => {
            button.classList.remove("btn-convrtr", "btn-danger");
            button.classList.add("btn-light");
        });

        Array.from(textareas, ta => {
            ta.classList.remove("is-invalid");
        });

        if (dtc.trim() === "") {
            showToast("Warning", "There is no content in the container you are trying to copy", "warning");
            textarea.classList.add("is-invalid");
            tooltip.setContent({ ".tooltip-inner": "No data to copy" });
            setTimeout(() => {
                tooltip.setContent({ ".tooltip-inner": "Copy to clipboard" });
            }, 3430);
            c.classList.replace("btn-light", "btn-danger");
            return;
        }

        if (textarea.classList.contains("is-invalid")) {
            textarea.classList.remove("is-invalid");
        }
        if (!copyToClipboard(dtc, c)) {
            return false;
        }

        c.classList.replace("btn-light", "btn-convrtr");
        setTimeout(() => {
            c.querySelector(".bi-clipboard").classList.toggle("bi-clipboard-check-fill");
            tooltip.setContent({ ".tooltip-inner": "Copied!" });
        }, 343);
        setTimeout(() => {
            c.classList.replace("btn-convrtr", "btn-light");
            c.querySelector(".bi-clipboard").classList.toggle("bi-clipboard-check-fill");
            tooltip.setContent({ ".tooltip-inner": "Copy to clipboard" });
        }, 3430);
    }));
}

// Download the contents of the closest textarea
const downloadButtons = document.getElementsByClassName("btn-download");
if (downloadButtons.length > 0) {
    Array.from(downloadButtons, c => c.addEventListener("click", function () {
        let card = c.closest(".tool-pane, .card");
        let textarea = card.querySelector(".data-to-copy.active");
        let dt = card.dataset.downloadName ?? card.querySelector(".card-label").textContent;
        let dtc = textarea.localName === "textarea" ? textOf(textarea) : (textarea.dataset.copy ?? textarea.textContent);
        const tooltip = bootstrap.Tooltip.getInstance(c);

        Array.from(downloadButtons, button => {
            button.classList.remove("btn-convrtr", "btn-danger");
            button.classList.add("btn-light");
        });

        Array.from(textareas, ta => {
            ta.classList.remove("is-invalid");
        });

        if (dtc.trim() === "") {
            showToast("Warning", "There is no content in the container you are trying to download", "warning");
            textarea.classList.add("is-invalid");
            tooltip.setContent({ ".tooltip-inner": "No data to download" });
            setTimeout(() => {
                tooltip.setContent({ ".tooltip-inner": "Download" });
            }, 3430);
            c.classList.replace("btn-light", "btn-danger");
            return;
        }

        if (textarea.classList.contains("is-invalid")) {
            textarea.classList.remove("is-invalid");
        }
        // Made from the text itself (ui/download.js), so half an emoji, such as Decimal 55296, doesn't stop it
        downloadText(dt, dtc);

        c.classList.replace("btn-light", "btn-convrtr");
        tooltip.setContent({ ".tooltip-inner": "Downloaded!" });
        setTimeout(() => {
            c.classList.replace("btn-convrtr", "btn-light");
            tooltip.setContent({ ".tooltip-inner": "Download" });
        }, 3430);
    }));
}
