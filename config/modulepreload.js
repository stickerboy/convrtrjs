import fs from "node:fs";
import path from "node:path";

// Preloads every module a page will import. Module scripts import others, which import more, and the browser only
// finds each import once the file before it has arrived, so on a slow connection the site's scripts load a round trip
// at a time. A <link rel="modulepreload"> for each one, in the page's head, lets the browser fetch them all at once.
//
// The list is worked out from the built page: its local module scripts, then every static import in them, followed
// through, with bare names resolved by the page's import map. Dynamic import() is left out, as it's loaded on demand
// (such as the console's libraries, site/console.js), and so are JSON modules, which take a different preload.

// Where each URL's file is in the repo: the npm packages copied to /assets/js/vendor/ (see the passthrough copy in
// eleventy.config.js), then the site's own scripts
const SOURCES = [
    ["/assets/js/vendor/noble-hashes/", "node_modules/@noble/hashes/"],
    ["/assets/js/", "assets/js/"],
];

/**
 * The modules a script imports statically: import ... from "x", import "x" and export ... from "x". Dynamic import()
 * and anything in a comment are left out.
 *
 * @param {string} source - The script's code.
 * @returns {string[]} Each import's specifier, as written.
 */
export function staticImports(source) {
    const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
    const found = [];
    for (const match of code.matchAll(/(?:^|[;}\n])\s*(?:import|export)\s*(?:[\w*{}\s,$]+?\s*from\s*)?["']([^"']+)["']/g)) {
        found.push(match[1]);
    }
    return found;
}

/**
 * Resolves an import's specifier to a URL path on the site: relative to the importing script, or a bare name through
 * the import map.
 *
 * @param {string} specifier - The import, as written, such as "../ui/toast.js" or "@noble/hashes/sha2.js".
 * @param {string} from - The importing script's URL path, such as "/assets/js/site/main.js".
 * @param {Record<string, string>} [imports] - The import map's "imports".
 * @returns {string|null} The URL path, or null for one that isn't on the site (another origin, or an unknown bare name).
 */
export function resolveImport(specifier, from, imports = {}) {
    if (specifier.startsWith("./") || specifier.startsWith("../") || specifier.startsWith("/")) {
        return new URL(specifier, `https://site${from}`).pathname;
    }
    // A bare name: the longest import map prefix that matches it
    const prefix = Object.keys(imports).filter((key) => key.endsWith("/") ? specifier.startsWith(key) : specifier === key)
        .sort((a, b) => b.length - a.length)[0];
    if (!prefix) {
        return null;
    }
    const target = imports[prefix] + specifier.slice(prefix.length);
    return target.startsWith("/") ? new URL(target, "https://site/").pathname : null;
}

/**
 * The repo file a site URL path is copied from.
 *
 * @param {string} urlPath - The URL path, such as "/assets/js/ui/toast.js".
 * @returns {string|null} The file's path, or null if it isn't one of the site's scripts.
 */
export function sourceFile(urlPath) {
    const [prefix, folder] = SOURCES.find(([url]) => urlPath.startsWith(url)) ?? [];
    return prefix ? path.join(folder, urlPath.slice(prefix.length)) : null;
}

/**
 * Every module the entry scripts import, directly or through others, in the order they're first found. The entries
 * themselves are left out, as the page already loads them.
 *
 * @param {string[]} entries - The page's module scripts, as URL paths.
 * @param {(urlPath: string) => string|null} read - Gives a script's code, or null if it doesn't exist.
 * @param {Record<string, string>} [imports] - The import map's "imports".
 * @returns {string[]} The URL paths.
 */
export function moduleGraph(entries, read, imports = {}) {
    const seen = new Set(entries);
    const found = [];
    const queue = [...entries];
    while (queue.length) {
        const current = queue.shift();
        const code = read(current);
        if (code === null) {
            continue;
        }
        for (const specifier of staticImports(code)) {
            const url = resolveImport(specifier, current, imports);
            if (!url || url.endsWith(".json") || seen.has(url)) {
                continue;
            }
            seen.add(url);
            found.push(url);
            queue.push(url);
        }
    }
    return found;
}

/**
 * Adds a modulepreload link to a page's head for every module its scripts import.
 *
 * @param {string} html - The page.
 * @param {(urlPath: string) => string|null} read - Gives a script's code, or null if it doesn't exist.
 * @returns {string} The page, with the links before </head>.
 */
export function addModulePreloads(html, read) {
    const entries = [...html.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*>/g)]
        .map((tag) => tag[0].match(/\bsrc=["']([^"']+)["']/)?.[1])
        .filter((src) => src?.startsWith("/"));
    if (!entries.length || !html.includes("</head>")) {
        return html;
    }
    let imports = {};
    const map = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
    if (map) {
        try {
            imports = JSON.parse(map[1]).imports ?? {};
        } catch {
            // A broken import map breaks the page anyway; preload what can be found without it
        }
    }
    const modules = moduleGraph(entries, read, imports);
    if (!modules.length) {
        return html;
    }
    const links = modules.map((url) => `<link rel="modulepreload" href="${url}">`).join("\n        ");
    return html.replace("</head>", `    ${links}\n    </head>`);
}

/**
 * The Eleventy plugin: a transform that adds the links to every HTML page, reading each script once per build.
 *
 * @param {object} eleventyConfig - Eleventy's configuration.
 * @returns {void}
 */
export default function (eleventyConfig) {
    const cache = new Map();
    eleventyConfig.on("eleventy.before", () => cache.clear());
    /**
     * Reads a site script from the repo, once per build.
     *
     * @param {string} urlPath - Its URL path.
     * @returns {string|null} Its code, or null if it isn't there.
     */
    const read = (urlPath) => {
        if (!cache.has(urlPath)) {
            const file = sourceFile(urlPath);
            cache.set(urlPath, file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null);
        }
        return cache.get(urlPath);
    };
    eleventyConfig.addTransform("modulepreload", function (content) {
        return this.page.outputPath?.endsWith(".html") ? addModulePreloads(content, read) : content;
    });
}
