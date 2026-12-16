// The About page's badges, made at build time so the page works offline and loads nothing from shields.io. They're
// drawn by badge-maker (the library shields.io uses) in the same style and colours. The logos in badge-logos/ are from
// Simple Icons (CC0).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { makeBadge } from "badge-maker";

const ROOT = path.dirname(import.meta.dirname);
const LOGOS = path.join(import.meta.dirname, "badge-logos");
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
// The badges drawn this build, by name: git and the changelog are read once, not once per badge
let drawn = new Map();
const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * A dependency's version from package.json, without its range mark, such as "3.1.7" for "^3.1.7".
 *
 * @param {string} name - The npm package's name.
 * @returns {string} Its version, or "unknown" if it isn't a dependency.
 */
export function dependencyVersion(name) {
    const range = pkg.dependencies?.[name] ?? pkg.devDependencies?.[name];
    return range ? range.replace(/^[\^~=v]+/, "") : "unknown";
}

/**
 * How many commits the site has, as git counts them. GitHub's build checks out the full history, so it's the true count
 * there too.
 *
 * @returns {string} The count with thousands separated, such as "1,065", or "unknown" outside a git checkout.
 */
export function commitCount() {
    try {
        const count = Number(execFileSync("git", ["rev-list", "--count", "HEAD"], { cwd: ROOT, encoding: "utf8" }));
        return Number.isFinite(count) ? count.toLocaleString("en-GB") : "unknown";
    } catch {
        return "unknown";
    }
}

/**
 * Lists every Markdown file under a folder.
 *
 * @param {string} dir - The folder.
 * @returns {string[]} The files' paths.
 */
function markdownFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        return entry.isDirectory() ? markdownFiles(full) : entry.name.endsWith(".md") ? [full] : [];
    });
}

/**
 * The date of the newest release, from the date: line in each changelog entry's front matter, written like the site's
 * readableDate filter.
 *
 * @param {string} [dir] - The changelog folder.
 * @returns {string} Such as "Oct 21, 2026", or "unknown" if no entry has a date.
 */
export function lastUpdated(dir = path.join(ROOT, "changelog")) {
    let newest = "";
    for (const file of markdownFiles(dir)) {
        const date = fs.readFileSync(file, "utf8").match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})/m)?.[1];
        if (date && date > newest) {
            newest = date;
        }
    }
    if (!newest) {
        return "unknown";
    }
    const d = new Date(newest);
    return `${months[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, "0")}, ${d.getUTCFullYear()}`;
}

/**
 * A Simple Icons logo as a data URL, filled in a colour.
 *
 * @param {string} name - The logo's file name in badge-logos/, without .svg.
 * @param {string} [colour] - The fill colour.
 * @returns {string} The data URL.
 */
function logo(name, colour = "#fff") {
    const svg = fs.readFileSync(path.join(LOGOS, `${name}.svg`), "utf8").replace("<svg ", `<svg fill="${colour}" `);
    return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

/**
 * What each badge says and looks like.
 *
 * @returns {Object<string, {alt: string, label: string, message: string, labelColor?: string, logo?: string}>} The
 *   badges by name.
 */
function badges() {
    return {
        version: { alt: "GitHub latest release", label: "Latest version", message: `v${pkg.version}`, labelColor: "#156052", logo: "github" },
        commits: { alt: "GitHub commit activity", label: "Commits", message: commitCount(), labelColor: "#0f735f", logo: "github" },
        updated: { alt: "GitHub last updated", label: "Last updated", message: lastUpdated(), labelColor: "#12816a", logo: "github" },
        eleventy: { alt: "Eleventy", label: "11ty", message: dependencyVersion("@11ty/eleventy"), logo: "eleventy" },
        bootstrap: { alt: "Bootstrap", label: "Bootstrap", message: dependencyVersion("bootstrap-scss"), labelColor: "#712cf9", logo: "bootstrap" },
        pagefind: { alt: "Pagefind", label: "Pagefind", message: dependencyVersion("pagefind"), labelColor: "#6c757d" },
    };
}

/**
 * Draws every badge as an image, in shields.io's for-the-badge style.
 *
 * @returns {Map<string, string>} Each badge's img element, with the badge as a data URL, by name.
 */
function drawBadges() {
    const images = new Map();
    for (const [name, spec] of Object.entries(badges())) {
        images.set(name, drawBadge(spec));
    }
    return images;
}

/**
 * Draws one badge as an image.
 *
 * @param {{alt: string, label: string, message: string, labelColor?: string, logo?: string}} spec - What it says and
 *   looks like.
 * @returns {string} An img element with the badge as a data URL.
 */
function drawBadge(spec) {
    const svg = makeBadge({
        label: spec.label,
        message: spec.message,
        color: "#f8f9fa",
        ...(spec.labelColor && { labelColor: spec.labelColor }),
        ...(spec.logo && { logoBase64: logo(spec.logo) }),
        style: "for-the-badge",
    });
    const alt = `${spec.alt}: ${spec.message}`.replace(/"/g, "&quot;");
    return `<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}" alt="${alt}">`;
}

/**
 * A badge as an image, drawn once a build.
 *
 * @param {string} name - The badge: version, commits, updated, eleventy, bootstrap or pagefind.
 * @returns {string} An img element with the badge as a data URL.
 */
export function badge(name) {
    if (!drawn.size) {
        drawn = drawBadges();
    }
    if (!drawn.has(name)) {
        throw new Error(`No badge called "${name}"`);
    }
    return drawn.get(name);
}

/**
 * Adds the badge shortcode, such as {% badge "version" %}.
 *
 * @param {object} eleventyConfig - Eleventy's configuration.
 * @returns {void}
 */
export default function (eleventyConfig) {
    // Draw them again each build, so the dev server picks up new commits and changelog entries
    eleventyConfig.on("eleventy.before", () => {
        drawn = new Map();
    });
    eleventyConfig.addShortcode("badge", badge);
}
