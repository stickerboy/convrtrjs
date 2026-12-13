import { readExifTags, summariseExif } from '../../lib/files/exif.js';
import { bindFileDrop } from '../../ui/file-drop.js';
import { escapeHtml } from '../../ui/tool-frame.js';

// Convrtrs' address, from the link in the intro, so it follows the site's base path
const convrtrsUrl = document.querySelector("[data-convrtrs-link]").href;
// The longest text sent to Convrtrs in a link, as Convrtrs reads no more
const LINK_LIMIT = 10000;
const ENCODING_NAMES = { binary: "binary", hex: "hex", base64: "Base64" };

/**
 * A file's size in KB, or MB from 1 MB up.
 *
 * @param {number} bytes - The size in bytes.
 * @returns {string} The size, such as "12.3 KB".
 */
const fileSize = (bytes) => bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
/**
 * A latitude or longitude in degrees, with its direction, such as "55.86100° N".
 *
 * @param {number} value - The degrees, negative for south or west.
 * @param {string} positive - The direction for positive values, "N" or "E".
 * @param {string} negative - The direction for negative values, "S" or "W".
 * @returns {string} The degrees and direction.
 */
const degrees = (value, positive, negative) => `${Math.abs(value).toFixed(5)}° ${value >= 0 ? positive : negative}`;
/**
 * A count and a word, plural unless there's one, such as "3 tags".
 *
 * @param {number} count - How many.
 * @param {string} word - The word for one.
 * @returns {string} The count and word.
 */
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? "" : "s"}`;

/**
 * A tag's value, marked if it's a text field, with what it looks encoded as and a link to decode it in
 * Convrtrs. The value goes in the link after #, so it isn't sent anywhere, and Convrtrs only ever puts it in
 * a box as text.
 *
 * @param {{value: string, text?: boolean, encoding?: string}} tag - The tag.
 * @returns {string} The value's HTML, escaped.
 */
function valueHtml(tag) {
    const value = escapeHtml(tag.value || "—");
    if (!tag.text) {
        return value;
    }
    const link = tag.encoding && tag.value.length <= LINK_LIMIT
        ? ` · <a href="${escapeHtml(`${convrtrsUrl}#${tag.encoding}=${encodeURIComponent(tag.value)}`)}" class="text-convrtr" target="_blank" rel="noopener">` +
          `Open in Convrtrs<span class="visually-hidden"> (new tab)</span></a>`
        : "";
    const hint = tag.encoding ? `<span class="exif-hint">Looks like ${ENCODING_NAMES[tag.encoding]}${link}</span>` : "";
    return `<mark>${value}</mark>${hint}`;
}

/**
 * Rows of a list of tags, each a name and a value.
 *
 * @param {Array<[string, string]>} rows - Each tag's name, and its value as HTML that's already escaped.
 * @returns {string} The rows' HTML.
 */
const rowsHtml = (rows) => rows.map(([name, html]) => `<dt>${escapeHtml(name)}</dt><dd>${html}</dd>`).join("");
/**
 * One of the highlight cards, such as Location.
 *
 * @param {string} title - The card's title.
 * @param {Array<[string, string]>} rows - Its tags, each a name and a value as escaped HTML.
 * @param {{icon?: string, warn?: boolean, extra?: string}} [options] - An icon's HTML before the title,
 *   whether to mark it as a warning, and HTML to add after the tags, such as a link.
 * @returns {string} The card's HTML.
 */
const card = (title, rows, { icon = "", warn = false, extra = "" } = {}) =>
    `<section class="exif-card${warn ? " exif-card--warn" : ""}"><h3 class="exif-card__title">${icon}${title}</h3>` +
    `<dl class="exif-tags">${rowsHtml(rows)}</dl>${extra}</section>`;

/**
 * The highlights: text fields, location, camera and dates, each only when the image has it.
 *
 * @param {{textFields: object[], location: object|null, camera: Array<[string, string]>, dates: Array<[string, string]>}} summary
 *   - What summariseExif found.
 * @returns {string} The cards' HTML, or "" if there are none.
 */
function cardsHtml({ textFields, location, camera, dates }) {
    const cards = [];
    if (textFields.length) {
        cards.push(card("Text fields", textFields.map((tag) => [`${tag.name} (${tag.group})`, valueHtml(tag)]),
            { icon: `<i class="bi bi-exclamation-triangle" aria-hidden="true"></i>`, warn: true }));
    }
    if (location) {
        const { latitude, longitude } = location;
        const map = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`;
        cards.push(card("Location", [
            ["Latitude", degrees(latitude, "N", "S")], ["Longitude", degrees(longitude, "E", "W")],
            ...(location.altitude ? [["Altitude", escapeHtml(location.altitude)]] : []),
        ], { icon: `<i class="bi bi-geo-alt" aria-hidden="true"></i>`, extra:
            `<p class="exif-card__link"><a href="${escapeHtml(map)}" class="text-convrtr" target="_blank" rel="noopener">` +
            `Open in OpenStreetMap<span class="visually-hidden"> (new tab)</span> <i class="bi bi-box-arrow-up-right" aria-hidden="true"></i></a></p>` }));
    }
    if (camera.length) {
        cards.push(card("Camera", camera.map(([name, value]) => [name, escapeHtml(value)])));
    }
    if (dates.length) {
        cards.push(card("Dates", dates.map(([name, value]) => [name, escapeHtml(value)])));
    }
    return cards.length ? `<div class="exif-cards">${cards.join("")}</div>` : "";
}

/**
 * Every tag, in a fold per group, closed; filtering opens the groups with a match.
 *
 * @param {{name: string, tags: {name: string, value: string}[]}[]} groups - The tags, by group.
 * @param {string} query - The filter, or "" for every tag.
 * @returns {{html: string, count: number}} The folds' HTML, and how many tags they show.
 */
function foldsHtml(groups, query) {
    const search = query.trim().toLowerCase();
    const shown = groups.map((group) => ({ ...group, tags: group.tags.filter((tag) =>
        !search || tag.name.toLowerCase().includes(search) || tag.value.toLowerCase().includes(search)) }))
        .filter((group) => group.tags.length);
    if (!shown.length) {
        return { html: `<p class="file-empty">No tags match “${escapeHtml(query.trim())}”</p>`, count: 0 };
    }
    return {
        html: shown.map((group) => `<details class="tool-fold"${search ? " open" : ""}><summary>` +
            `<i class="bi bi-chevron-right tool-fold__chevron" aria-hidden="true"></i>${escapeHtml(group.name)}<small>${plural(group.tags.length, "tag")}</small></summary>` +
            `<div class="exif-fold"><dl class="exif-tags">${rowsHtml(group.tags.map((tag) => [tag.name, valueHtml(tag)]))}</dl></div></details>`).join(""),
        count: shown.reduce((sum, group) => sum + group.tags.length, 0),
    };
}

/**
 * Every tag as text, for select, copy and download: each group's name, then its tags, one per line.
 *
 * @param {{name: string, tags: {name: string, value: string}[]}[]} groups - The tags, by group.
 * @returns {string} The text.
 */
const copyText = (groups) => groups.map((group) =>
    [group.name, ...group.tags.map((tag) => `${tag.name}: ${tag.value}`)].join("\n")).join("\n\n");

bindFileDrop({
    id: "exif",
    errorPrefix: "Couldn't read the image",
    run: async ([file], output) => {
        /**
         * The file's type, size and dimensions, for the line under its name.
         *
         * @param {object|undefined} summary - What summariseExif found, if anything.
         * @returns {string} The details, separated by dots.
         */
        const meta = (summary) => [summary?.groups.find((g) => g.id === "file")?.tags.find((t) => t.name === "FileType")?.value || file.type,
            fileSize(file.size), summary?.width && summary?.height ? `${summary.width} × ${summary.height}` : null].filter(Boolean).join(" · ");
        let summary;
        try {
            summary = summariseExif(await readExifTags(file, true));
        } catch (error) {
            if (error.name !== "MetadataMissingError") {
                throw error;
            }
        }
        /**
         * The file's name and details at the top of the results.
         *
         * @param {string} [badges] - Badges' HTML, such as the tag count.
         * @returns {string} The heading's HTML.
         */
        const heading = (badges = "") => `<div class="file-summary"><span class="file-summary__name">${escapeHtml(file.name)}</span>` +
            `<span class="file-summary__meta">${escapeHtml(meta(summary))}</span>${badges}</div>`;
        if (!summary?.count) {
            output.innerHTML = heading() + `<p class="file-empty">This image has no Exif or other metadata the reader can find.</p>`;
            delete output.dataset.copy;
            return "";
        }

        const { groups, count, textFields, location } = summary;
        const badges = `<span class="file-summary__badges"><span class="file-badge">${plural(count, "tag")}</span>` +
            (location ? `<span class="file-badge file-badge--warn">Has a location</span>` : "") +
            (textFields.length ? `<span class="file-badge file-badge--warn">${plural(textFields.length, "text field")}</span>` : "") + `</span>`;
        output.innerHTML = heading(badges) + `<div data-exif-cards>${cardsHtml(summary)}</div>` +
            `<div class="exif-all"><h3 class="exif-all__title">Every tag</h3>` +
            `<div class="exif-all__filter"><div class="input-group"><label class="input-group-text" for="exifFilter"><i class="bi bi-search" aria-hidden="true"></i>` +
            `<span class="visually-hidden">Filter tags</span></label><input type="search" class="form-control" id="exifFilter" ` +
            `placeholder="Filter tags, such as date or GPS" autocomplete="off" spellcheck="false" aria-describedby="exifFilterCount"></div>` +
            `<span class="tool-pane__status" id="exifFilterCount" role="status"></span></div><div data-exif-folds>${foldsHtml(groups, "").html}</div></div>`;
        output.dataset.copy = copyText(groups);

        // Filtering hides the highlights, so what matches is in view
        // The parts are found now, as the results move to the page once they're drawn
        const filter = output.querySelector("#exifFilter");
        const folds = output.querySelector("[data-exif-folds]");
        const cards = output.querySelector("[data-exif-cards]");
        const filterCount = output.querySelector("#exifFilterCount");
        filter.addEventListener("input", () => {
            const { html, count: matched } = foldsHtml(groups, filter.value);
            folds.innerHTML = html;
            cards.hidden = filter.value.trim() !== "";
            filterCount.textContent = filter.value.trim() ? `${matched} of ${plural(count, "tag")}` : "";
        });
        return "";
    },
});
