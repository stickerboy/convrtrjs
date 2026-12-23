import { HtmlBasePlugin, RenderPlugin } from "@11ty/eleventy";
import badges from "./config/badges.js";
import changelog from "./config/changelog.js";
import collections from "./config/collections.js";
import computed from "./config/computed.js";
import events from "./config/events.js";
import filters from "./config/filters.js";
import modulepreload from "./config/modulepreload.js";
import { fontVersion } from "./scripts/icons.mjs";

export default function (eleventyConfig) {
    eleventyConfig.addPlugin(RenderPlugin);
    // Links are written from the site root (/hex/). If the site is ever served from a folder, set pathPrefix and this
    // adds it to every URL in the HTML. URLs inside scripts and JSON, such as the import map in layouts/base.njk and
    // redirects.njk, would need it adding by hand.
    eleventyConfig.addPlugin(HtmlBasePlugin);
    eleventyConfig.addPlugin(filters);
    eleventyConfig.addPlugin(collections);
    eleventyConfig.addPlugin(changelog);
    // The About page's badges, drawn at build time
    eleventyConfig.addPlugin(badges);
    eleventyConfig.addPlugin(events);
    // A modulepreload link for every module each page imports, so they load at once rather than a round trip at a time
    eleventyConfig.addPlugin(modulepreload);
    eleventyConfig.addGlobalData("eleventyComputed", computed);
    // Versions the icon font's preload URL to match its @font-face (scripts/icons.mjs)
    eleventyConfig.addGlobalData("iconFontVersion", fontVersion);
    eleventyConfig.addGlobalData("layout", "layouts/base.njk");

    // Repo docs - kept in the root for GitHub, rendered onto /community pages via renderFile
    [
        ".github/",
        "_templates/",
        "a11y.md",
        "about.md",
        "privacy.md",
        "README.md",
        "SECURITY.md",
        "CONTRIBUTING.md",
        "CODE_OF_CONDUCT.md",
        "LICENSE.md",
    ].forEach((ignore) => eleventyConfig.ignores.add(ignore));

    ["assets/css/*.css", "assets/favicons", "assets/img", "assets/fonts", "assets/js"].forEach((asset) =>
        eleventyConfig.addPassthroughCopy(asset)
    );

    // npm packages used in the browser, mapped to their bare names by the import map in layouts/base.njk. A new one
    // needs adding to SOURCES in config/modulepreload.js too, so its files are preloaded.
    eleventyConfig.addPassthroughCopy({
        "node_modules/@noble/hashes/*.js": "assets/js/vendor/noble-hashes",
        "node_modules/@noble/hashes/LICENSE": "assets/js/vendor/noble-hashes/LICENSE",
    });
    // Masonry, the sitemap's card layout: a classic script, served from the site so the sitemap works offline. Its MIT
    // licence is in the file's opening comment.
    eleventyConfig.addPassthroughCopy({
        "node_modules/masonry-layout/dist/masonry.pkgd.min.js": "assets/js/vendor/masonry/masonry.pkgd.min.js",
    });

    // Code blocks can be focused, so keyboard users can scroll the ones too wide for a phone (WCAG 2.1.1)
    eleventyConfig.amendLibrary("md", (md) => {
        for (const rule of ["fence", "code_block"]) {
            const render = md.renderer.rules[rule];
            md.renderer.rules[rule] = (...args) => render(...args).replace(/^<pre\b/, '<pre tabindex="0"');
        }
    });

    // Data and content contain trusted HTML (descriptions, intros), so output isn't escaped
    eleventyConfig.setNunjucksEnvironmentOptions({ autoescape: false });

    // Shared JSON data used by both the browser JS and templates (_data/elements.js, _data/headers.js)
    eleventyConfig.addWatchTarget("assets/js/data/");
    eleventyConfig.setWatchThrottleWaitTime(100);
}

export const config = {
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
};
