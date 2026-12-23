import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { compareVersions, findReleases, pageOf, groupByYear, findSnippet } from "../../assets/js/lib/changelog.js";
import { releaseNotes, summaryParts, yearCounts, releaseIndex, withTag, groupByYear as groupEntries } from "../../config/changelog.js";

const releases = [
    { version: "3.9.0", date: "2025-03-01", text: "Morse code speed" },
    { version: "3.10.0", date: "2025-02-01", text: "New hex page" },
    { version: "2.0.0", date: "2024-12-30", text: "Base64 fixes" },
    { version: "3.9.1", date: "2025-03-01", text: "morse timing" },
];

describe("changelog search", () => {
    it("compares versions as numbers", () => {
        assert.ok(compareVersions("3.10.0", "3.9.0") > 0);
        assert.ok(compareVersions("2.0.0", "3.9.0") < 0);
        assert.equal(compareVersions("1.2.3", "1.2.3"), 0);
    });
    it("sorts newest version first by default", () => {
        assert.deepEqual(findReleases(releases).map((r) => r.version), ["3.10.0", "3.9.1", "3.9.0", "2.0.0"]);
    });
    it("sorts by date, then version, and oldest first", () => {
        assert.deepEqual(findReleases(releases, { sort: "date" }).map((r) => r.version), ["3.9.1", "3.9.0", "3.10.0", "2.0.0"]);
        assert.deepEqual(findReleases(releases, { sort: "oldest" }).map((r) => r.version), ["2.0.0", "3.9.0", "3.9.1", "3.10.0"]);
    });
    it("matches notes ignoring case, and versions", () => {
        assert.deepEqual(findReleases(releases, { query: " MORSE " }).map((r) => r.version), ["3.9.1", "3.9.0"]);
        assert.deepEqual(findReleases(releases, { query: "3.10" }).map((r) => r.version), ["3.10.0"]);
        assert.deepEqual(findReleases(releases, { query: "nothing like this" }), []);
    });
    it("doesn't change the list it's given", () => {
        const copy = releases.map((r) => r.version);
        findReleases(releases, { sort: "oldest" });
        assert.deepEqual(releases.map((r) => r.version), copy);
    });
    it("pages a list, keeping the page in range", () => {
        const list = Array.from({ length: 32 }, (_, i) => i);
        assert.deepEqual(pageOf(list, 1), { items: list.slice(0, 15), page: 1, pages: 3 });
        assert.deepEqual(pageOf(list, 3).items, [30, 31]);
        assert.equal(pageOf(list, 9).page, 3);
        assert.equal(pageOf(list, 0).page, 1);
        assert.equal(pageOf(list, Number.NaN).page, 1);
        assert.deepEqual(pageOf([], 2), { items: [], page: 1, pages: 1 });
    });
    it("groups releases by year in order", () => {
        const groups = groupByYear(findReleases(releases, { sort: "date" }));
        assert.deepEqual(groups.map((g) => [g.year, g.items.length]), [["2025", 3], ["2024", 1]]);
    });
    it("finds the words around a match", () => {
        const text = `${"a".repeat(60)} Morse ${"b".repeat(80)}`;
        const snippet = findSnippet(text, "morse");
        assert.equal(snippet.match, "Morse");
        assert.ok(snippet.before.startsWith("…") && snippet.before.length === 51);
        assert.ok(snippet.after.endsWith("…") && snippet.after.length === 71);
        assert.deepEqual(findSnippet("Short Morse note", "morse"), { before: "Short ", match: "Morse", after: " note" });
        assert.equal(findSnippet("Nothing here", "morse"), null);
        assert.equal(findSnippet("Anything", "  "), null);
    });
});

describe("changelog summaries", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "changelog-test-"));
    after(() => fs.rmSync(dir, { recursive: true, force: true }));

    /**
     * Writes a changelog entry to the test's folder.
     *
     * @param {string} name - The file's name.
     * @param {string} content - Its Markdown.
     * @returns {string} Its path.
     */
    const entry = (name, content) => {
        const file = path.join(dir, name);
        fs.writeFileSync(file, content);
        return file;
    };

    it("counts each section's bullet points, with CRLF lines and front matter", () => {
        const file = entry("a.md", "---\r\ntitle: 3.9.0\r\ntags:\r\n  - minor\r\n---\r\n### New features\r\n\r\n#### Hex\r\n\r\n- One\r\n- Two\r\n\r\n### Bug fixes\r\n\r\n- [A fix](https://example.com) for *Morse*\r\n");
        const notes = releaseNotes(file);
        assert.deepEqual(notes.sections, [
            { heading: "New features", count: 2, areas: ["Hex"] },
            { heading: "Bug fixes", count: 1, areas: [] },
        ]);
        assert.ok(notes.text.includes("A fix for Morse"));
        assert.ok(!notes.text.includes("title:"));
        assert.deepEqual(summaryParts(notes.sections), [{ count: 2, label: "new features" }, { count: 1, label: "bug fix" }]);
    });
    it("names notes without bullet points by their sections", () => {
        const file = entry("b.md", "---\ntitle: 3.8.1\n---\n## Improvements\n\n### Morse\n\nSome words.\n");
        assert.deepEqual(summaryParts(releaseNotes(file).sections), [{ label: "Improvements: Morse" }]);
    });
    it("calls an entry with no sections the first release", () => {
        const file = entry("c.md", "---\ntitle: 1.0.0\n---\nHello.\n");
        assert.deepEqual(summaryParts(releaseNotes(file).sections), [{ label: "First release" }]);
    });
    it("gives other sections a plain name", () => {
        assert.deepEqual(summaryParts([{ heading: "Behind the scenes", count: 3, areas: [] }, { heading: "Docs", count: 1, areas: [] }]), [
            { count: 3, label: "behind the scenes" },
            { count: 1, label: "docs change" },
        ]);
    });
    it("counts entries by year, for a tag with stray spaces too", () => {
        const items = [
            { date: new Date("2025-01-02"), data: { tags: ["minor "] } },
            { date: new Date("2025-06-02"), data: { tags: ["patch"] } },
            { date: new Date("2024-06-02"), data: {} },
        ];
        assert.deepEqual(yearCounts(items), { 2025: 2, 2024: 1 });
        assert.deepEqual(yearCounts(items, "minor"), { 2025: 1 });
        assert.deepEqual(groupEntries(items).map((g) => [g.year, g.items.length]), [["2025", 2], ["2024", 1]]);
        assert.deepEqual(withTag(items, "minor"), [items[0]]);
        assert.deepEqual(withTag(items, "hotfix"), []);
    });
    it("lists every release for the search", () => {
        const inputPath = entry("d.md", "---\ntitle: 2.1.0\n---\n### Improvements\n\n- Faster\n");
        const [release] = releaseIndex([{ url: "/changelog/2/2.1/2.1.0/", date: new Date("2024-05-06"), inputPath, data: { title: "2.1.0", tags: ["minor "] } }]);
        assert.deepEqual(release, {
            version: "2.1.0",
            date: "2024-05-06",
            url: "/changelog/2/2.1/2.1.0/",
            tags: ["minor"],
            summary: [{ count: 1, label: "improvement" }],
            text: "Improvements Faster",
        });
    });
});
