import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isExpired, timeAgo, workSize, keepForText, KEEP_FOR, KEEP_FOR_START } from "../../assets/js/ui/work.js";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("Keep my work", () => {
    it("starts on 7 days, one of the choices", () => {
        assert.equal(KEEP_FOR_START, "7");
        assert.ok(KEEP_FOR.includes(KEEP_FOR_START));
    });

    it("forgets work once it's gone unchanged for longer than it's kept", () => {
        const now = 100 * DAY;
        assert.equal(isExpired(now - 7 * DAY, "7", now), false);
        assert.equal(isExpired(now - 7 * DAY - 1, "7", now), true);
        assert.equal(isExpired(now - 2 * DAY, "1", now), true);
        assert.equal(isExpired(now - 29 * DAY, "30", now), false);
    });

    it("keeps work until it's cleared, however old", () => {
        assert.equal(isExpired(0, "forever", 1000 * DAY), false);
    });

    it("says how long ago, to the largest whole unit", () => {
        assert.equal(timeAgo(0), "a moment");
        assert.equal(timeAgo(59 * 1000), "a moment");
        assert.equal(timeAgo(MINUTE), "1 minute");
        assert.equal(timeAgo(5 * MINUTE + 30 * 1000), "5 minutes");
        assert.equal(timeAgo(HOUR), "1 hour");
        assert.equal(timeAgo(2 * HOUR + 59 * MINUTE), "2 hours");
        assert.equal(timeAgo(DAY), "1 day");
        assert.equal(timeAgo(6 * DAY + 23 * HOUR), "6 days");
    });

    it("counts the characters in every box, an emoji as one", () => {
        assert.equal(workSize(["Hello"]), "5 characters");
        assert.equal(workSize(["a", ""]), "1 character");
        assert.equal(workSize(["😀"]), "1 character");
        assert.equal(workSize(["ab", "cd", "ef"]), "6 characters");
        assert.equal(workSize([""]), "0 characters");
    });

    it("says how long work is kept", () => {
        assert.equal(keepForText("1"), "for 1 day");
        assert.equal(keepForText("7"), "for 7 days");
        assert.equal(keepForText("forever"), "until you clear it");
    });
});
