// What each changelog entry changed, read from its notes for the changelog list: how many bullet points each section
// has ("9 improvements · 2 bug fixes"), its plain text for search, and the list of every release that search reads
// (/changelog/releases.json).
import fs from "node:fs";

// The front matter at the top of an entry, between --- lines
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

// Each entry's notes, read once per build
const cache = new Map();

/**
 * Turns a line of Markdown into plain text: no HTML, links as their text, no emphasis marks.
 *
 * @param {string} markdown - The Markdown.
 * @returns {string} The plain text.
 */
function plain(markdown) {
    return markdown
        .replace(/<[^>]+>/g, " ")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[*_`]/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

/**
 * Reads an entry's notes into its sections: the top level of headings it uses (## or ###), with how many bullet
 * points each has and the names of the headings just under it, such as "Hex reversing" under "New features".
 *
 * @param {string} inputPath - The entry's Markdown file.
 * @returns {{sections: Array<{heading: string, count: number, areas: string[]}>, text: string}} The sections, and
 *   the notes as plain text.
 */
export function releaseNotes(inputPath) {
    if (cache.has(inputPath)) {
        return cache.get(inputPath);
    }
    const notes = readNotes(fs.readFileSync(inputPath, "utf8"));
    cache.set(inputPath, notes);
    return notes;
}

/**
 * Reads an entry's Markdown into its sections, as releaseNotes does for a file.
 *
 * @param {string} markdown - The entry, with or without its front matter.
 * @returns {{sections: Array<{heading: string, count: number, areas: string[]}>, text: string}} The sections, and
 *   the notes as plain text.
 */
export function readNotes(markdown) {
    const content = markdown.replace(FRONT_MATTER, "");
    const lines = content.split(/\r?\n/);
    const levels = lines.map((line) => line.match(/^(#{2,4}) /)?.[1].length).filter(Boolean);
    const top = levels.length ? Math.min(...levels) : 0;
    const sections = [];
    let current = null;
    for (const line of lines) {
        const heading = line.match(/^(#{2,4}) (.+)/);
        if (heading && heading[1].length === top) {
            current = { heading: plain(heading[2]), count: 0, areas: [] };
            sections.push(current);
        } else if (heading && current && heading[1].length === top + 1) {
            current.areas.push(plain(heading[2]));
        } else if (/^\s*- /.test(line)) {
            if (!current) {
                current = { heading: "Changes", count: 0, areas: [] };
                sections.push(current);
            }
            current.count++;
        }
    }
    return { sections: sections.filter((section) => section.count || section.areas.length), text: plain(content.replace(/^#+ |^\s*- /gm, "")) };
}

/**
 * Forgets the notes read so far, so a rebuild reads any that changed.
 *
 * @returns {void}
 */
export function resetReleaseNotes() {
    cache.clear();
}

/**
 * The short name for a section's bullet points, in the singular and plural, such as ["bug fix", "bug fixes"].
 *
 * @param {string} heading - The section's heading, such as "Bug fixes".
 * @returns {[string, string]} The names.
 */
function countName(heading) {
    const name = heading.toLowerCase();
    if (name.startsWith("new")) return ["new feature", "new features"];
    if (name.startsWith("improve")) return ["improvement", "improvements"];
    if (name.startsWith("bug")) return ["bug fix", "bug fixes"];
    if (name.startsWith("behind")) return ["behind the scenes", "behind the scenes"];
    if (name.startsWith("security")) return ["security fix", "security fixes"];
    return [`${name} change`, `${name} changes`];
}

/**
 * Sums up what a release changed, from its sections: how many bullet points each has, or, for notes without any, the
 * sections and their areas.
 *
 * @param {Array<{heading: string, count: number, areas: string[]}>} sections - The release's sections.
 * @returns {Array<{count?: number, label: string}>} Each part of the summary, such as {count: 9, label:
 *   "improvements"}, or {label: "First release"}.
 */
export function summaryParts(sections) {
    const counted = sections.filter((section) => section.count > 0);
    if (counted.length) {
        return counted.map((section) => {
            const [one, many] = countName(section.heading);
            return { count: section.count, label: section.count === 1 ? one : many };
        });
    }
    if (sections.length) {
        return sections.map((section) => ({ label: section.areas.length ? `${section.heading}: ${section.areas.join(", ")}` : section.heading }));
    }
    return [{ label: "First release" }];
}

/**
 * A changelog entry's date as YYYY-MM-DD, read in UTC as the other date filters are.
 *
 * @param {Date} date - The date.
 * @returns {string} The date.
 */
const isoDay = (date) => new Date(date).toISOString().slice(0, 10);

/**
 * Groups changelog entries by the year they came out, keeping their order. A year only has one group as long as the
 * entries are in date order, which version order is too.
 *
 * @param {Array<{date: Date}>} items - The entries.
 * @returns {Array<{year: string, items: Array<object>}>} The groups.
 */
export function groupByYear(items) {
    const groups = [];
    for (const item of items) {
        const year = isoDay(item.date).slice(0, 4);
        if (groups.at(-1)?.year !== year) {
            groups.push({ year, items: [] });
        }
        groups.at(-1).items.push(item);
    }
    return groups;
}

/**
 * How many changelog entries came out each year.
 *
 * @param {Array<{date: Date, data: {tags?: string[]}}>} items - The entries.
 * @param {string} [tag] - Only count entries with this tag.
 * @returns {Record<string, number>} The count for each year.
 */
export function yearCounts(items, tag) {
    const counts = {};
    for (const item of items) {
        if (tag && !withTag([item], tag).length) {
            continue;
        }
        const year = isoDay(item.date).slice(0, 4);
        counts[year] = (counts[year] || 0) + 1;
    }
    return counts;
}

/**
 * The changelog entries with a tag, ignoring stray spaces around the entries' tags.
 *
 * @param {Array<{data: {tags?: string[]}}>} items - The entries.
 * @param {string} tag - The tag.
 * @returns {Array<object>} The entries with it, in the order given.
 */
export function withTag(items, tag) {
    return items.filter((item) => (item.data.tags || []).some((t) => String(t).trim() === tag));
}

/**
 * Every release, for the changelog's search and sort (assets/js/site/changelog.js).
 *
 * @param {Array<{url: string, date: Date, inputPath: string, data: {title: string, tags?: string[]}}>} items - The
 *   changelog entries.
 * @returns {Array<{version: string, date: string, url: string, tags: string[], summary: Array<{count?: number, label:
 *   string}>, text: string}>} The releases.
 */
export function releaseIndex(items) {
    return items.map((item) => {
        const notes = releaseNotes(item.inputPath);
        return {
            version: String(item.data.title),
            date: isoDay(item.date),
            url: item.url,
            tags: (item.data.tags || []).map((tag) => String(tag).trim()),
            summary: summaryParts(notes.sections),
            text: notes.text,
        };
    });
}

/**
 * Adds the changelog filters: releaseSummary, groupByYear, yearCounts, withTag, releasesJson and dayMonth.
 *
 * @param {object} eleventyConfig - Eleventy's config.
 * @returns {void}
 */
export default function (eleventyConfig) {
    eleventyConfig.addFilter("releaseSummary", (item) => summaryParts(releaseNotes(item.inputPath).sections));
    eleventyConfig.addFilter("withTag", withTag);
    eleventyConfig.addFilter("groupByYear", groupByYear);
    eleventyConfig.addFilter("yearCounts", yearCounts);
    // Every release, with the tags' names and descriptions, for /changelog/releases.json. < is escaped, so the text
    // could also go in a <script> without closing it.
    eleventyConfig.addFilter("releasesJson", (items, labels = []) => {
        const tags = Object.fromEntries(labels.map((label) => [label.key, { name: label.friendlyName, description: label.description }]));
        return JSON.stringify({ tags, releases: releaseIndex(items) }).replace(/</g, "\\u003c");
    });
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    // e.g. "21 Oct"
    eleventyConfig.addFilter("dayMonth", (date) => {
        const d = new Date(date);
        return `${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
    });
    eleventyConfig.on("eleventy.before", resetReleaseNotes);
}
