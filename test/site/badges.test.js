import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { badge, commitCount, dependencyVersion, lastUpdated } from "../../config/badges.js";

/**
 * Decodes the SVG inside a badge's img element.
 *
 * @param {string} img - The img element.
 * @returns {string} The SVG.
 */
const svgOf = (img) => Buffer.from(img.match(/base64,([^"]+)"/)[1], "base64").toString("utf8");

describe("About page badges", () => {
    it("reads dependency versions without their range mark", () => {
        const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
        assert.equal(dependencyVersion("pagefind"), pkg.dependencies.pagefind.replace(/^\^/, ""));
        assert.equal(dependencyVersion("no-such-package"), "unknown");
    });

    it("counts commits with thousands separated", () => {
        assert.match(commitCount(), /^(\d{1,3}(,\d{3})*|unknown)$/);
    });

    it("finds the newest changelog date", () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), "badges-"));
        fs.mkdirSync(path.join(dir, "1"));
        fs.writeFileSync(path.join(dir, "1", "1.0.0.md"), '---\ntitle: "1.0.0"\ndate: "2024-03-05"\n---\n');
        fs.writeFileSync(path.join(dir, "1.1.0.md"), "---\r\ndate: 2025-01-09\r\n---\r\n");
        assert.equal(lastUpdated(dir), "Jan 09, 2025");
        fs.rmSync(dir, { recursive: true });
    });

    it("draws a for-the-badge image with its value in the alt text", () => {
        const img = badge("version");
        const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
        assert.match(img, new RegExp(`alt="GitHub latest release: v${pkg.version.replace(/\./g, "\\.")}"`));
        const svg = svgOf(img);
        assert.match(svg, /LATEST VERSION/);
        assert.match(svg, /#156052/);
        assert.match(svg, /<image[^>]+data:image\/svg\+xml;base64/);
        assert.doesNotMatch(svg, /<script/i);
    });

    it("leaves the logo out where a badge has none", () => {
        assert.doesNotMatch(svgOf(badge("pagefind")), /<image/);
    });

    it("refuses a badge it doesn't know", () => {
        assert.throws(() => badge("stars"), /No badge called "stars"/);
    });
});
