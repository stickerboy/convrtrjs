import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { escapeHtml } from "../../assets/js/ui/escape.js";
import { escapeHtml as fromToolFrame } from "../../assets/js/ui/tool-frame.js";

describe("escapeHtml", () => {
    it("writes every character with a meaning in HTML as an entity", () => {
        assert.equal(escapeHtml(`<b title='x'>"Hi" & bye</b>`), "&lt;b title=&#39;x&#39;&gt;&quot;Hi&quot; &amp; bye&lt;/b&gt;");
    });
    it("escapes an ampersand that's already part of an entity, so the text shows as typed", () => {
        assert.equal(escapeHtml("&lt;"), "&amp;lt;");
    });
    it("leaves everything else alone", () => {
        assert.equal(escapeHtml("Café ✓ 😀 \n\t/\\`="), "Café ✓ 😀 \n\t/\\`=");
    });
    it("turns other values into text, and null or undefined into nothing", () => {
        assert.equal(escapeHtml(42), "42");
        assert.equal(escapeHtml(null), "");
        assert.equal(escapeHtml(undefined), "");
        assert.equal(escapeHtml(0), "0");
    });
    it("is the same function the tool frame hands to the tools", () => {
        assert.equal(fromToolFrame, escapeHtml);
    });
});
