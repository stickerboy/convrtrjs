// Replacement for <pagefind-summary>, which only sets textContent and so can't render markup.
// Renders the same translation strings, wrapping [COUNT] and [SEARCH_TERM] in badges.

import { escapeHtml } from "../ui/escape.js";

/**
 * A value in a badge, such as the number of results.
 *
 * @param {string|number} value - The value.
 * @returns {string} The badge's HTML, with the value escaped.
 */
const badge = (value) => `<span class="badge text-bg-convrtr">${escapeHtml(value)}</span>`;
/**
 * A value in bold brand colour, such as the search term.
 *
 * @param {string} value - The value.
 * @returns {string} Its HTML, escaped.
 */
const formatText = (value) => `<span class="text-convrtr"><strong>${escapeHtml(value)}</strong></span>`;

class ConvrtrSummary extends HTMLElement {
    /**
     * Sets up the summary once it's on the page, and connects to Pagefind's search when it's ready.
     *
     * @returns {void}
     */
    connectedCallback() {
        if (this.containerEl) {
            return;
        }

        this.term = "";
        this.containerEl = document.createElement("div");
        this.containerEl.className = "pf-summary";
        this.containerEl.setAttribute("aria-live", "polite");
        this.appendChild(this.containerEl);

        // Pagefind's script runs after this one, so wait for it if it hasn't yet
        if (window.PagefindComponents) {
            this.connect();
        } else {
            window.addEventListener("DOMContentLoaded", () => this.connect(), { once: true });
        }
    }

    /**
     * Listens to Pagefind's search instance for results, once Pagefind's components have loaded.
     *
     * @returns {void}
     */
    connect() {
        const manager = window.PagefindComponents?.getInstanceManager();
        const instance = manager?.getInstance(this.getAttribute("instance") || "default");

        if (!instance) {
            return;
        }

        this.instance = instance;
        instance.on("search", (term) => {
            this.term = String(term ?? "").trim();
        }, this);
        instance.on("loading", () => {
            if (!this.term) {
                return;
            }
            this.render("searching", { SEARCH_TERM: badge(this.term) }, `Searching for ${formatText(this.term)}...`);
        }, this);
        instance.on("results", (searchResult) => {
            this.onResults(searchResult);
        }, this);
        instance.on("error", (error) => {
            const message = error?.message || instance.translate("error_search") || "Search failed";
            this.containerEl.textContent = `Error: ${message}`;
        }, this);
    }

    /**
     * Says how many pages were found, and for what, or that nothing was.
     *
     * @param {object|null} searchResult - Pagefind's result, with the term, filters and results.
     * @returns {void}
     */
    onResults(searchResult) {
        if (!searchResult) {
            return;
        }

        const count = searchResult.results?.length ?? 0;

        // Filters alone list every page they match (see search-filters.js)
        if (!this.term) {
            this.containerEl.innerHTML = this.instance.faceted
                ? `${badge(count)} page${count === 1 ? "" : "s"} match the selected filters`
                : "";
            return;
        }

        const key = count === 0 ? "zero_results" : count === 1 ? "one_result" : "many_results";
        this.render(
            key,
            { SEARCH_TERM: formatText(this.term), COUNT: badge(count) },
            `${badge(count)} result${count === 1 ? "" : "s"} for ${formatText(this.term)}`
        );
    }

    /**
     * Shows one of Pagefind's translated summary strings, filled in with the values.
     *
     * @param {string} key - The translation's key, such as "many_results".
     * @param {Record<string, string>} values - The values to fill in, as escaped HTML.
     * @param {string} fallback - What to show if there's no translation.
     * @returns {void}
     */
    render(key, values, fallback) {
        // values are pre-escaped badge HTML; translation strings are our own, so innerHTML is safe here
        this.containerEl.innerHTML = this.instance.translate(key, values) || fallback;
    }
}

if (!customElements.get("convrtr-summary")) {
    customElements.define("convrtr-summary", ConvrtrSummary);
}
