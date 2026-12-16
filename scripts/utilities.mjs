// Trims Bootstrap's utility and grid classes to the ones the site uses. Run by `npm run utilities`, and before the
// Sass builds. Bootstrap makes a class for every value of every utility, and every column, offset and gutter, at every
// breakpoint, about a third of main.css, and the site uses a few hundred of them. This writes:
//   scss/abstracts/_utilities-used.scss   for each utility the site uses: the values it uses, and whether it uses
//                                         them at a breakpoint (d-md-none) or in print (d-print-none); the grid
//                                         classes it uses (col-md-6, g-3); and the list-group colours it uses
// which scss/abstracts/_utilities-trim.scss applies to $utilities before the classes are made, vendor/_grid-columns.scss
// uses to make only those grid classes, and vendor/_bootstrap.scss uses for list-group. A utility the site doesn't use
// at all is left out. The file is committed, as main.css is; test/site/utilities.test.js fails when it's out of date.
//
// Classes are found by name (mb-3, d-md-flex) in templates, Markdown, data, the Eleventy config and scripts, and in
// @extend in the site's Sass. A class whose name only exists in a variable would be missed: add it to ALWAYS.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as sass from "sass";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

export const SCSS = "scss/abstracts/_utilities-used.scss";

// Named only in a variable, so not found in the sources; none yet
const ALWAYS = [];

const SOURCES = ["_includes", "_templates", "_data", "pages", "changelog", "community", "config", "assets/js"];
const SKIP = ["assets/js/vendor"];

// Reads Bootstrap's utilities as scss/main.scss configures them, before they're trimmed: the same imports, up to
// abstracts/utilities, then one @debug line for each utility, and one for the breakpoints
const DUMP = `
@use "sass:map";
@use "sass:meta";
@import "bootstrap-scss/functions";
@import "abstracts/variables";
@import "bootstrap-scss/variables";
@import "bootstrap-scss/variables-dark";
@import "abstracts/theme-colors";
@import "bootstrap-scss/maps";
@import "abstracts/maps";
@import "bootstrap-scss/mixins";
@import "abstracts/mixins";
@import "bootstrap-scss/utilities";
@import "abstracts/utilities";
@debug "B|#{map.keys($grid-breakpoints)}";
@debug "G|#{$grid-columns}|#{$grid-row-columns}|#{map.keys($gutters)}|#{map.keys($theme-colors)}";
@each $key, $u in $utilities {
  @if $u != null {
    $values: map.get($u, values);
    $names: if(meta.type-of($values) == map, map.keys($values), $values);
    $keys: ();
    @each $name in $names { $keys: append($keys, if($name == null, "null", "#{$name}"), comma); }
    $class: if(map.has-key($u, class), map.get($u, class), nth(map.get($u, property), 1));
    @debug "U|#{$key}|#{if($class == null, "", $class)}|#{map.get($u, responsive) == true}|#{map.get($u, print) == true}|#{if(map.has-key($u, state), map.get($u, state), "")}|#{$keys}";
  }
}
`;

/**
 * Bootstrap's utilities, as scss/main.scss configures them, and its breakpoints.
 *
 * @returns {{ breakpoints: string[], utilities: { key: string, prefix: string, responsive: boolean, print: boolean,
 *   states: string[], values: string[] }[], grid: { columns: number, rowColumns: number, gutters: string[] },
 *   colors: string[] }} The breakpoints after xs; each utility: its class prefix, whether Bootstrap makes breakpoint
 *   and print classes for it, its states (such as hover) and its value names ("null" for the one without a suffix, as
 *   in .border); the grid's columns, row columns and gutter sizes; and the theme colours.
 */
export function bootstrapUtilities() {
    const lines = [];
    sass.compileString(DUMP, {
        loadPaths: [path.join(root, "node_modules"), path.join(root, "scss")],
        quietDeps: true,
        silenceDeprecations: ["import", "global-builtin"],
        logger: { debug: (message) => lines.push(message), warn: () => {} },
    });
    const breakpoints = lines.find((line) => line.startsWith("B|")).slice(2).split(/[ ,]+/).filter((bp) => bp && bp !== "xs");
    const utilities = lines.filter((line) => line.startsWith("U|")).map((line) => {
        const [, key, prefix, responsive, print, states, values] = line.split("|");
        return {
            key,
            prefix,
            responsive: responsive === "true",
            print: print === "true",
            states: states.split(/[ ,]+/).filter(Boolean),
            values: values.split(/, */).filter(Boolean),
        };
    });
    const [columns, rowColumns, gutters, colors] = lines.find((line) => line.startsWith("G|")).slice(2).split("|");
    /**
     * Splits a Sass list, as @debug prints it, into its items.
     *
     * @param {string} list - Such as "0, 1, 2" or "primary secondary".
     * @returns {string[]} The items.
     */
    const names = (list) => list.split(/[ ,]+/).filter(Boolean);
    const grid = { columns: Number(columns), rowColumns: Number(rowColumns), gutters: names(gutters) };
    return { breakpoints, utilities, grid, colors: names(colors) };
}

/**
 * The class Bootstrap makes for a utility's value, as its generate-utility mixin names it.
 *
 * @param {string} prefix - The utility's class prefix, such as "mb", or "" for none.
 * @param {string} infix - The breakpoint or "print", or "" for none.
 * @param {string} value - The value's name, or "null" for none.
 * @returns {string} The class, such as "mb-3", "d-md-none" or "border".
 */
export function className(prefix, infix, value) {
    return [prefix, infix, value === "null" ? "" : value].filter(Boolean).join("-");
}

/**
 * The files to look for classes in: the Eleventy config, templates and Markdown at the top level, and everything in
 * SOURCES other than SKIP.
 *
 * @returns {string[]} Their paths, from the repo's root.
 */
const files = () => [
    "eleventy.config.js",
    ...fs.readdirSync(root).filter((file) => /\.(njk|md)$/.test(file)),
    ...SOURCES.flatMap((dir) => fs.readdirSync(path.join(root, dir), { recursive: true })
        .map((file) => path.join(dir, file).replaceAll("\\", "/"))
        .filter((file) => /\.(njk|md|js|mjs|json|html)$/.test(file) && !SKIP.some((skip) => file.startsWith(skip)))),
];

/**
 * Every word in the site's sources that could be a class, and every class the site's Sass extends.
 *
 * @returns {Set<string>} The words.
 */
export function findWords() {
    const words = new Set(ALWAYS);
    for (const file of files()) {
        for (const word of fs.readFileSync(path.join(root, file), "utf8").split(/[^\w-]+/)) {
            words.add(word);
        }
    }
    for (const file of fs.readdirSync(path.join(root, "scss"), { recursive: true }).filter((file) => file.endsWith(".scss"))) {
        for (const [, name] of fs.readFileSync(path.join(root, "scss", file), "utf8").matchAll(/@extend\s+\.([\w-]+)/g)) {
            words.add(name);
        }
    }
    return words;
}

/**
 * Every class Bootstrap's grid makes, in its order: at each breakpoint, .col, the row columns, the column widths, the
 * offsets, then the gutters.
 *
 * @param {string[]} breakpoints - The breakpoints after xs.
 * @param {{ columns: number, rowColumns: number, gutters: string[] }} grid - The grid's sizes.
 * @returns {string[]} The classes, such as "col-md-6" and "g-3".
 */
export function gridClasses(breakpoints, { columns, rowColumns, gutters }) {
    /**
     * The whole numbers from one to another, as text.
     *
     * @param {number} from - The first.
     * @param {number} to - The last.
     * @returns {string[]} Such as ["1", "2", "3"].
     */
    const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => String(from + i));
    return ["", ...breakpoints].flatMap((bp) => {
        const infix = bp ? `-${bp}` : "";
        return [
            `col${infix}`,
            ...["auto", ...range(1, rowColumns)].map((n) => `row-cols${infix}-${n}`),
            `col${infix}-auto`,
            ...range(1, columns).map((n) => `col${infix}-${n}`),
            ...range(bp ? 0 : 1, columns - 1).map((n) => `offset${infix}-${n}`),
            ...gutters.flatMap((size) => ["g", "gx", "gy"].map((gutter) => `${gutter}${infix}-${size}`)),
        ];
    });
}

/**
 * The grid classes and list-group colours the site uses.
 *
 * @returns {{ grid: string[], listGroup: string[] }} The grid classes, in Bootstrap's order, and the theme colours
 *   used as .list-group-item-<colour>.
 */
export function usedGridAndColors() {
    const { breakpoints, grid, colors } = bootstrapUtilities();
    const words = findWords();
    return {
        grid: gridClasses(breakpoints, grid).filter((name) => words.has(name)),
        listGroup: colors.filter((color) => words.has(`list-group-item-${color}`)),
    };
}

/**
 * For each utility the site uses, the values it uses, and whether it uses any at a breakpoint or in print.
 *
 * @returns {{ key: string, values: string[], responsive: boolean, print: boolean }[]} The utilities, in Bootstrap's
 *   order.
 */
export function usedUtilities() {
    const { breakpoints, utilities } = bootstrapUtilities();
    const words = findWords();
    /**
     * Whether the site uses a class, or its hover (or other state) version.
     *
     * @param {object} utility - The utility.
     * @param {string} name - The class.
     * @returns {boolean} Whether it's used.
     */
    const used = (utility, name) => words.has(name) || utility.states.some((state) => words.has(`${name}-${state}`));
    const found = [];
    for (const utility of utilities) {
        const infixes = ["", ...(utility.responsive ? breakpoints : []), ...(utility.print ? ["print"] : [])];
        const values = utility.values.filter((value) => infixes.some((infix) => used(utility, className(utility.prefix, infix, value))));
        if (!values.length) {
            continue;
        }
        found.push({
            key: utility.key,
            values,
            responsive: utility.responsive && breakpoints.some((bp) => values.some((value) => used(utility, className(utility.prefix, bp, value)))),
            print: utility.print && values.some((value) => used(utility, className(utility.prefix, "print", value))),
        });
    }
    return found;
}

/**
 * The generated Sass file.
 *
 * @param {{ key: string, values: string[], responsive: boolean, print: boolean }[]} used - As usedUtilities gives.
 * @param {{ grid: string[], listGroup: string[] }} other - As usedGridAndColors gives.
 * @returns {string} Its text.
 */
export function render(used, { grid, listGroup }) {
    /**
     * Quotes a name as a Sass string.
     *
     * @param {string} text - The name.
     * @returns {string} Such as "\"col-md-6\"".
     */
    const quote = (text) => `"${text}"`;
    const rows = used.map(({ key, values, responsive, print }) =>
        `    ${quote(key)}: (values: (${values.map(quote).join(", ")},), responsive: ${responsive}, print: ${print}),`);
    /**
     * Writes names as a Sass list, with a trailing comma so one name is still a list.
     *
     * @param {string[]} items - The names.
     * @returns {string} Such as ("col", "g-3",), or () for none.
     */
    const list = (items) => items.length ? `(${items.map(quote).join(", ")},)` : "()";
    return `// Generated by scripts/utilities.mjs: don't edit, run \`npm run utilities\`. ${used.length} utilities, ${grid.length} grid classes.
// The Bootstrap utilities the site uses, the values it uses ("null" is the one without a suffix, as in .border), and
// whether it uses them at a breakpoint or in print. abstracts/_utilities-trim.scss keeps only these.
$convrtr-utilities-used: (
${rows.join("\n")}
);

// The grid classes the site uses (vendor/_grid-columns.scss makes only these), and the colours it uses as
// .list-group-item-<colour> (vendor/_bootstrap.scss)
$convrtr-grid-used: ${list(grid)};
$convrtr-list-group-colors: ${list(listGroup)};
`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const used = usedUtilities();
    const other = usedGridAndColors();
    fs.writeFileSync(path.join(root, SCSS), render(used, other));
    console.log(`[utilities] ${used.length} utilities, ${used.reduce((sum, u) => sum + u.values.length, 0)} values, ${other.grid.length} grid classes`);
}
