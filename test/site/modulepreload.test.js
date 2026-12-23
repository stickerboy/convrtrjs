import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { staticImports, resolveImport, sourceFile, moduleGraph, addModulePreloads } from "../../config/modulepreload.js";

/**
 * Reads one of the site's scripts from the repo, as the build does.
 *
 * @param {string} url - Its URL path.
 * @returns {string|null} Its code, or null if it isn't there.
 */
const read = (url) => {
    const file = sourceFile(url);
    return file && fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
};
const IMPORTS = { "@noble/hashes/": "/assets/js/vendor/noble-hashes/" };

describe("modulepreload", () => {
    it("finds static imports and re-exports, over several lines", () => {
        const code = `import a from "./a.js";\nimport {\n  b,\n  c as d\n} from '../b.js';\nimport "./side.js";\nexport * from "./e.js";\nexport { f } from "./f.js";`;
        assert.deepEqual(staticImports(code), ["./a.js", "../b.js", "./side.js", "./e.js", "./f.js"]);
    });

    it("leaves out dynamic imports, comments and strings that only look like imports", () => {
        const code = `const x = import("./lazy.js");\n// import a from "./commented.js";\n/* import b from "./block.js"; */\nconst s = "import c from './string.js'";`;
        assert.deepEqual(staticImports(code), []);
    });

    it("resolves relative imports from the importing script, and bare names through the import map", () => {
        assert.equal(resolveImport("../ui/toast.js", "/assets/js/site/main.js"), "/assets/js/ui/toast.js");
        assert.equal(resolveImport("./theme.js", "/assets/js/site/main.js"), "/assets/js/site/theme.js");
        assert.equal(resolveImport("@noble/hashes/sha2.js", "/assets/js/lib/ciphers/hash.js", IMPORTS), "/assets/js/vendor/noble-hashes/sha2.js");
        assert.equal(resolveImport("left-pad", "/assets/js/site/main.js", IMPORTS), null);
    });

    it("maps site URLs to the repo files they're copied from", () => {
        assert.equal(sourceFile("/assets/js/ui/toast.js").replace(/\\/g, "/"), "assets/js/ui/toast.js");
        assert.equal(sourceFile("/assets/js/vendor/noble-hashes/sha2.js").replace(/\\/g, "/"), "node_modules/@noble/hashes/sha2.js");
        assert.equal(sourceFile("/pagefind/pagefind.js"), null);
    });

    it("follows the site's own imports, leaving out the entries, JSON and the console's libraries", () => {
        const graph = moduleGraph(["/assets/js/site/main.js", "/assets/js/tools/files/check.js"], read, IMPORTS);
        assert.ok(graph.includes("/assets/js/site/theme.js"));
        assert.ok(graph.includes("/assets/js/ui/toast.js"));
        assert.ok(graph.includes("/assets/js/lib/files/check.js"));
        assert.ok(!graph.includes("/assets/js/site/main.js"));
        assert.ok(!graph.some((url) => url.endsWith(".json")));
        assert.ok(!graph.includes("/assets/js/lib/index.js"), "the console loads lib/index.js on demand");
        assert.equal(new Set(graph).size, graph.length);
    });

    it("adds a link for each module before </head>, and leaves pages without module scripts alone", () => {
        const page = `<html><head><title>x</title></head><body><script type="module" src="/assets/js/site/main.js"></script></body></html>`;
        const out = addModulePreloads(page, read);
        assert.match(out, /<link rel="modulepreload" href="\/assets\/js\/site\/theme\.js">[\s\S]*<\/head>/);
        assert.equal(addModulePreloads("<html><head></head><body></body></html>", read), "<html><head></head><body></body></html>");
    });
});
