import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readConsent, isAnalyticsCookie, cookieDomains, cookiesToDelete, consentText, ASK_AGAIN_AFTER, ALLOWED, REFUSED } from "../../assets/js/ui/consent.js";

const DAY = 24 * 60 * 60 * 1000;
const NOW = 1000 * DAY;
/**
 * A choice as local storage holds it.
 *
 * @param {string} value - "allowed" or "refused".
 * @param {number} date - When it was made.
 * @returns {string} The saved JSON.
 */
const saved = (value, date) => JSON.stringify({ id: "analyticsConsent", name: "Analytics cookies", value, date });

describe("Analytics consent", () => {
    it("reads a choice and when it was made", () => {
        assert.deepEqual(readConsent(saved(ALLOWED, NOW - DAY), NOW), { choice: ALLOWED, date: NOW - DAY });
        assert.deepEqual(readConsent(saved(REFUSED, NOW), NOW), { choice: REFUSED, date: NOW });
    });

    it("asks again once a choice is over a year old", () => {
        assert.equal(ASK_AGAIN_AFTER, 365 * DAY);
        assert.ok(readConsent(saved(ALLOWED, NOW - ASK_AGAIN_AFTER), NOW));
        assert.equal(readConsent(saved(ALLOWED, NOW - ASK_AGAIN_AFTER - 1), NOW), null);
    });

    it("treats nothing saved, or anything unreadable, as no choice", () => {
        assert.equal(readConsent(null, NOW), null);
        assert.equal(readConsent("not json", NOW), null);
        assert.equal(readConsent(saved("maybe", NOW), NOW), null);
        assert.equal(readConsent(JSON.stringify({ value: ALLOWED }), NOW), null, "no date");
        assert.equal(readConsent(saved(ALLOWED, NOW + DAY), NOW), null, "a date in the future");
    });

    it("knows Google Analytics' cookies", () => {
        assert.ok(isAnalyticsCookie("_ga"));
        assert.ok(isAnalyticsCookie("_ga_7P9LT5PVBK"));
        assert.ok(!isAnalyticsCookie("_gat"));
        assert.ok(!isAnalyticsCookie("theme"));
    });

    it("finds the cookies to delete: Google Analytics' and the ones TermsFeed left", () => {
        assert.deepEqual(cookiesToDelete("_ga=GA1.1.1; other=1; _ga_ABC=GS1; cookie_consent_level=%7B%7D; cookie_consent_user_accepted=true"),
            ["_ga", "_ga_ABC", "cookie_consent_level", "cookie_consent_user_accepted"]);
        assert.deepEqual(cookiesToDelete(""), []);
    });

    it("lists every domain a cookie could have been set on", () => {
        assert.deepEqual(cookieDomains("www.convrtr.xyz"), ["www.convrtr.xyz", ".www.convrtr.xyz", ".convrtr.xyz"], "not the bare .xyz, which browsers refuse");
        assert.deepEqual(cookieDomains("localhost"), ["localhost"]);
    });

    it("says what was chosen, and when", () => {
        assert.equal(consentText(null), "You haven't chosen yet, so it's off.");
        assert.equal(consentText({ choice: ALLOWED, date: Date.UTC(2026, 11, 14, 12) }), "You allowed this on 14 December 2026.");
        assert.equal(consentText({ choice: REFUSED, date: Date.UTC(2026, 0, 2, 12) }), "You turned this off on 2 January 2026.");
    });
});
