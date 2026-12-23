// Searching, sorting and paging the changelog's releases (/changelog/releases.json, made by config/changelog.js), for
// assets/js/site/changelog.js.

/**
 * Compares two versions, such as "3.10.0" and "3.9.0", part by part as numbers.
 *
 * @param {string} a - One version.
 * @param {string} b - The other.
 * @returns {number} Below 0 if a is older, above 0 if it's newer, 0 if they're the same.
 */
export function compareVersions(a, b) {
    return a.localeCompare(b, undefined, { numeric: true });
}

/**
 * The releases that match a search, in the order chosen. A release matches if its version or notes contain the search,
 * ignoring case.
 *
 * @param {Array<{version: string, date: string, text: string}>} releases - Every release.
 * @param {{query?: string, sort?: "version"|"date"|"oldest"}} [options] - The search, and the order: newest version
 *   first, newest date first, or oldest first.
 * @returns {Array<object>} The matching releases, in order.
 */
export function findReleases(releases, { query = "", sort = "version" } = {}) {
    const search = query.trim().toLowerCase();
    const found = releases.filter((release) => !search || release.version.includes(search) || release.text.toLowerCase().includes(search));
    /**
     * Sorts releases newest version first.
     *
     * @param {{version: string}} a - One release.
     * @param {{version: string}} b - The other.
     * @returns {number} Negative if a comes first.
     */
    const newest = (a, b) => compareVersions(b.version, a.version);
    const order = {
        version: newest,
        oldest: (a, b) => -newest(a, b),
        date: (a, b) => b.date.localeCompare(a.date) || newest(a, b),
    };
    return found.sort(order[sort] ?? newest);
}

/**
 * One page of a list.
 *
 * @param {Array<object>} list - The whole list.
 * @param {number} page - The page wanted, from 1. Out of range, it's the nearest page there is.
 * @param {number} [size=15] - How many go on a page.
 * @returns {{items: Array<object>, page: number, pages: number}} The page's items, its number, and how many pages
 *   there are (at least 1).
 */
export function pageOf(list, page, size = 15) {
    const pages = Math.max(1, Math.ceil(list.length / size));
    const current = Math.min(Math.max(1, Math.trunc(page) || 1), pages);
    return { items: list.slice((current - 1) * size, current * size), page: current, pages };
}

/**
 * Groups releases by the year they came out, keeping their order.
 *
 * @param {Array<{date: string}>} releases - The releases, with YYYY-MM-DD dates.
 * @returns {Array<{year: string, items: Array<object>}>} The groups.
 */
export function groupByYear(releases) {
    const groups = [];
    for (const release of releases) {
        const year = release.date.slice(0, 4);
        if (groups.at(-1)?.year !== year) {
            groups.push({ year, items: [] });
        }
        groups.at(-1).items.push(release);
    }
    return groups;
}

/**
 * The words around the first match of a search in a release's notes, to show why it matched.
 *
 * @param {string} text - The notes.
 * @param {string} query - The search.
 * @param {number} [before=50] - Characters to show before the match.
 * @param {number} [after=70] - Characters to show after it.
 * @returns {{before: string, match: string, after: string}|null} The words before, the match as written, and the words
 *   after, with … where they're cut; or null if the notes don't contain it.
 */
export function findSnippet(text, query, before = 50, after = 70) {
    const search = query.trim().toLowerCase();
    const at = search ? text.toLowerCase().indexOf(search) : -1;
    if (at < 0) {
        return null;
    }
    const from = Math.max(0, at - before);
    const to = Math.min(text.length, at + search.length + after);
    return {
        before: (from > 0 ? "…" : "") + text.slice(from, at),
        match: text.slice(at, at + search.length),
        after: text.slice(at + search.length, to) + (to < text.length ? "…" : ""),
    };
}
