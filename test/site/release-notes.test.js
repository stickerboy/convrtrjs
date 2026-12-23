import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildReleaseNotes, discordMarkdown, findEntry, shortNotes, LIMIT } from "../../scripts/release-notes.mjs";

const HOME = "https://www.convrtr.xyz";

/**
 * Builds a changelog entry for the tests.
 *
 * @param {string} body - The notes under the front matter.
 * @returns {string} The entry.
 */
const entry = (body) => `---\ntitle: "9.9.9"\ndate: "2026-01-01"\ntags:\n - release\n---\n${body}`;

describe("release notes", () => {
    it("leaves out the front matter and Behind the scenes", () => {
        const notes = discordMarkdown(entry("## Bug fixes\n- Fixed a thing\n\n## Behind the scenes improvements\n<details>\n<summary>Technical</summary>\n\n- Moved a file\n</details>"), HOME);
        assert.equal(notes, "## Bug fixes\n- Fixed a thing");
    });

    it("makes the site's links absolute and leaves others alone", () => {
        const notes = discordMarkdown(entry("- See [Settings](/settings/) and [Pagefind](https://pagefind.app/)"), HOME);
        assert.equal(notes, "- See [Settings](https://www.convrtr.xyz/settings/) and [Pagefind](https://pagefind.app/)");
    });

    it("turns screenshots into links, and drops other HTML", () => {
        const notes = discordMarkdown(entry("[![The new sidebar](/assets/img/a.png)](/assets/img/a.png)\n\n- Press <kbd>Ctrl</kbd> + <kbd>K</kbd>\n- <span>Kept</span> text\n\n![](/b.png)"), HOME);
        assert.equal(notes, "[The new sidebar](https://www.convrtr.xyz/assets/img/a.png)\n\n- Press Ctrl + K\n- Kept text\n\n[Screenshot](https://www.convrtr.xyz/b.png)");
    });

    it("keeps notes that fit whole", () => {
        const { notes, url, shortened } = buildReleaseNotes(entry("## Improvements\n- Faster"), { version: "9.9.9", homepage: HOME });
        assert.equal(notes, "## Improvements\n- Faster");
        assert.equal(url, "https://www.convrtr.xyz/changelog/9.9.9/");
        assert.equal(shortened, false);
    });

    it("shortens notes over the limit to the intro, the new features by name, counts and a link", () => {
        const body = `An intro\n\n## New features\n### Sidebar\n- One\n- ${"Two ".repeat(80)}\n### [Settings](/settings/)\n- Three\n\n## Improvements\n- A\n- B\n\n## Bug fixes\n- C\n\n## A11y\n- D`;
        const { notes, shortened } = buildReleaseNotes(entry(body), { version: "9.9.9", homepage: HOME, limit: 250 });
        assert.equal(shortened, true);
        assert.equal(notes, "An intro\n\n## New features\n- Sidebar\n- [Settings](https://www.convrtr.xyz/settings/)\n\n"
            + "Plus 2 improvements, 1 bug fix and 1 a11y change.\n\n[Read the full changelog](https://www.convrtr.xyz/changelog/9.9.9/)");
    });

    it("lists the new features' bullet points when they have no headings, and counts without any", () => {
        assert.match(shortNotes("## New features\n- Alpha\n- Beta", "u", 4096), /^## New features\n- Alpha\n- Beta\n\n\[Read/);
        assert.match(shortNotes("## Improvements\n- A\n\n## Bug fixes\n- B", "u", 4096), /^With 1 improvement and 1 bug fix\.\n\n\[Read/);
    });

    it("cuts at a line break when even the short notes are too long", () => {
        const features = Array.from({ length: 50 }, (_, i) => `### Feature number ${i}`).join("\n");
        const notes = shortNotes(`## New features\n${features}`, "https://x/", 300);
        assert.ok(notes.length <= 300);
        assert.match(notes, /- Feature number \d+\n\n\[Read the full changelog\]\(https:\/\/x\/\)$/);
    });

    it("fits every release in the changelog in Discord's limit", () => {
        const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
        const files = fs.readdirSync("changelog", { recursive: true }).filter((file) => file.endsWith(".md"));
        assert.ok(files.length > 80);
        for (const file of files) {
            const version = file.replace(/\\/g, "/").split("/").at(-1).replace(/\.md$/, "");
            const { notes } = buildReleaseNotes(fs.readFileSync(findEntry(version), "utf8"), { version, homepage: pkg.homepage });
            assert.ok(notes.length <= LIMIT, `${version}: ${notes.length}`);
            assert.doesNotMatch(notes, /<\/?(details|summary)|!\[|\]\(\//, version);
        }
    });

    it("finds a version's entry, and refuses one without", () => {
        assert.match(findEntry("4.0.0").replace(/\\/g, "/"), /changelog\/4\/4\.0\/4\.0\.0\.md$/);
        assert.throws(() => findEntry("0.0.1"), /No changelog entry for 0\.0\.1/);
        assert.throws(() => findEntry("../x"), /No changelog entry/);
    });
});
