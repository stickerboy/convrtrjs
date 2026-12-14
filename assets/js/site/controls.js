import copyToClipboard from "../ui/clipboard.js";
import { clearLocalStorage } from "../ui/storage.js";
import { clearAllWork } from "../ui/work.js";
import { showToast } from "../ui/toast.js";
import { downloadText } from "../ui/download.js";
import { textOf, isHeld, showHeld, clearHeld } from "../ui/held.js";
import * as toolkit from "../lib/toolkit.js";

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

const textareas = document.querySelectorAll(".form-control, .data-to-copy");
const resetButtons = document.querySelectorAll(".btn-reset-data");

if (resetButtons.length > 0) {
    resetButtons.forEach(resetBtn => {
        resetBtn.addEventListener("click", function () {
            const tooltip = bootstrap.Tooltip.getInstance(resetBtn);
            let dtcLength = 0;

            [...textareas].forEach(ta => {
                if (toolkit.inArray(ta.localName, ["div", "tbody"])) {
                    if (ta.innerHTML.length !== 0) {
                        dtcLength += ta.innerHTML.length;
                        ta.innerHTML = "";
                    }
                } else if (ta.localName === "textarea") {
                    // A box too long to show holds its text (ui/held.js)
                    dtcLength += textOf(ta).length;
                    clearHeld(ta);
                    ta.value = "";
                } else {
                    if (ta.value !== undefined && ta.value.length !== 0) {
                        dtcLength += ta.value.length;
                        ta.value = "";
                    }
                }
            });

            // For pages that show something about the boxes, such as the line under each one in Convrtrs
            document.dispatchEvent(new CustomEvent("convrtr:reset"));

            resetBtn.querySelector(".bi").classList.add("convrtr-spin");
            // Settings and Keep my work's saved work both go
            clearLocalStorage();
            clearAllWork();

            setTimeout(() => {
                resetBtn.querySelector(".bi").classList.remove("convrtr-spin");
                tooltip?.hide();

                if (dtcLength === 0) {
                    showToast("Information", "Local storage successfully cleared", "info", 3000);
                } else {
                    showToast("Notice", "All data successfully cleared", "convrtr", 3000);
                }
            }, 1000);
        });
    });
}


// The select, copy and download buttons act on the .data-to-copy.active element in their tool pane (macros/tool-frame.njk),
// or in their card for tools without one. Results drawn as HTML, such as tables, can give their text in data-copy.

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
