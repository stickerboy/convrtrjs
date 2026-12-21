// Turns a changelog entry into the notes for its GitHub release, which the Release workflow publishes and posts to
// Discord. Run by `npm run release-notes` (the version in package.json) or `npm run release-notes -- 4.0.0`, which
// prints the notes.
//
// Discord shows the notes in an embed, which can't show <details>, images or HTML, and stops at 4,096 characters. So
// the notes leave out Behind the scenes (it stays in the changelog entry and the PR), make the site's links absolute,
// turn screenshots into links and drop other HTML. Notes still over the limit are shortened: the intro, the new
// features by name, how many other changes there are, and a link to the full changelog entry.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readNotes, summaryParts } from "../config/changelog.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// The most a Discord embed's description holds
export const LIMIT = 4096;

// The front matter at the top of an entry, between --- lines
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

/**
 * Finds a version's changelog entry, such as changelog/4/4.0/4.0.0.md.
 *
 * @param {string} version - The version, such as "4.0.0".
 * @param {string} [dir] - The changelog folder.
 * @returns {string} The entry's path.
 * @throws {Error} If the version has no entry.
 */
export function findEntry(version, dir = path.join(root, "changelog")) {
    const [major, minor] = version.split(".");
    const file = path.join(dir, major ?? "", `${major}.${minor}`, `${version}.md`);
    if (!/^\d+\.\d+\.\d+$/.test(version) || !fs.existsSync(file)) {
        throw new Error(`No changelog entry for ${version}: expected ${path.relative(root, file)}`);
    }
    return file;
}

/**
 * Makes a link absolute if it's to the site, such as /settings/ to https://www.convrtr.xyz/settings/.
 *
 * @param {string} url - The link.
 * @param {string} homepage - The site's address, such as "https://www.convrtr.xyz".
 * @returns {string} The link.
 */
function absolute(url, homepage) {
    return url.startsWith("/") ? homepage.replace(/\/$/, "") + url : url;
}

/**
 * Makes an entry's Markdown fit for Discord: no front matter or Behind the scenes, screenshots as links, no HTML, and
 * absolute links to the site.
 *
 * @param {string} markdown - The entry.
 * @param {string} homepage - The site's address, such as "https://www.convrtr.xyz".
 * @returns {string} The notes.
 */
export function discordMarkdown(markdown, homepage) {
    return markdown
        .replace(FRONT_MATTER, "")
        .replace(/\r\n/g, "\n")
        .split(/^#{1,3} Behind the scenes.*$/m)[0]
        .replace(/<details>[\s\S]*?<\/details>/g, "")
        .replace(/\[!\[([^\]]*)\]\([^)]*\)\]\(([^)]+)\)/g, (_, alt, href) => `[${alt || "Screenshot"}](${href})`)
        .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_, alt, src) => `[${alt || "Screenshot"}](${src})`)
        .replace(/<kbd>([^<]*)<\/kbd>/g, "$1")
        .replace(/<[^>]+>/g, "")
        .replace(/\]\(([^)]+)\)/g, (_, url) => `](${absolute(url, homepage)})`)
        .replace(/[ \t]+$/gm, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

/**
 * Joins words into a list, such as "a, b and c".
 *
 * @param {string[]} words - The words.
 * @returns {string} The list.
 */
function listOf(words) {
    return words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/**
 * Cuts notes at the last line break that fits, leaving room for a link to the full entry.
 *
 * @param {string} notes - The notes.
 * @param {string} more - The line that links to the full entry.
 * @param {number} limit - The most characters.
 * @returns {string} The notes, with the link.
 */
function cut(notes, more, limit) {
    const room = limit - more.length - 2;
    const end = notes.lastIndexOf("\n", room);
    return `${notes.slice(0, end > 0 ? end : room).trimEnd()}\n\n${more}`;
}

/**
 * Shortens notes that are over the limit: the intro, the new features by name (or their bullet points, without any
 * named), how many other changes there are, and a link to the full entry.
 *
 * @param {string} notes - The notes, as discordMarkdown makes them.
 * @param {string} url - The full entry's address.
 * @param {number} limit - The most characters.
 * @returns {string} The shortened notes.
 */
export function shortNotes(notes, url, limit = LIMIT) {
    const more = `[Read the full changelog](${url})`;
    const intro = notes.split(/^## /m)[0].trim();
    const sections = notes.split(/^(?=## )/m).filter((part) => part.startsWith("## "));
    const features = sections.find((part) => /^## New/i.test(part));
    const parts = intro ? [intro] : [];
    if (features) {
        const named = [...features.matchAll(/^### (.+)$/gm)].map((match) => `- ${match[1].trim()}`);
        const bullets = features.split("\n").filter((line) => /^- /.test(line));
        parts.push(`## New features\n${(named.length ? named : bullets).join("\n")}`);
    }
    const others = summaryParts(readNotes(sections.filter((part) => part !== features).join("\n")).sections)
        .filter((part) => part.count)
        .map((part) => `${part.count} ${part.label}`);
    if (others.length) {
        parts.push(`${features ? "Plus" : "With"} ${listOf(others)}.`);
    }
    const short = `${parts.join("\n\n")}\n\n${more}`;
    return short.length <= limit ? short : cut(parts.join("\n\n"), more, limit);
}

/**
 * A changelog entry's release notes: in full if they fit in the limit, otherwise shortened.
 *
 * @param {string} markdown - The entry.
 * @param {{version: string, homepage: string, limit?: number}} options - The version, the site's address, and the
 *   most characters.
 * @returns {{notes: string, url: string, shortened: boolean}} The notes, the entry's address on the site, and whether
 *   they were shortened.
 */
export function buildReleaseNotes(markdown, { version, homepage, limit = LIMIT }) {
    const url = `${homepage.replace(/\/$/, "")}/changelog/${version}/`;
    const notes = discordMarkdown(markdown, homepage);
    if (notes.length <= limit) {
        return { notes, url, shortened: false };
    }
    return { notes: shortNotes(notes, url, limit), url, shortened: true };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    const version = process.argv[2] || pkg.version;
    try {
        const { notes, shortened } = buildReleaseNotes(fs.readFileSync(findEntry(version), "utf8"), { version, homepage: pkg.homepage });
        process.stdout.write(`${notes}\n`);
        console.error(`[release-notes] ${version}: ${notes.length} of ${LIMIT} characters${shortened ? ", shortened" : ""}`);
    } catch (error) {
        console.error(`[release-notes] ${error.message}`);
        process.exit(1);
    }
}
