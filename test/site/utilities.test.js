import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { usedUtilities, usedGridAndColors, render, className, gridClasses, SCSS } from "../../scripts/utilities.mjs";

// main.css only has the Bootstrap utility classes the site uses (scripts/utilities.mjs), so a class missing from it
// does nothing
describe("utility classes", () => {
    it("names classes as Bootstrap does", () => {
        assert.equal(className("mb", "", "3"), "mb-3");
        assert.equal(className("d", "md", "none"), "d-md-none");
        assert.equal(className("border", "", "null"), "border");
        assert.equal(className("", "", "visible"), "visible");
    });

    it("lists the grid classes in Bootstrap's order, with no .offset-0", () => {
        const names = gridClasses(["md"], { columns: 2, rowColumns: 1, gutters: ["0"] });
        assert.deepEqual(names, ["col", "row-cols-auto", "row-cols-1", "col-auto", "col-1", "col-2", "offset-1", "g-0", "gx-0", "gy-0",
            "col-md", "row-cols-md-auto", "row-cols-md-1", "col-md-auto", "col-md-1", "col-md-2", "offset-md-0", "offset-md-1", "g-md-0", "gx-md-0", "gy-md-0"]);
    });

    it("includes every utility class the site uses (run npm run utilities)", () => {
        assert.equal(fs.readFileSync(SCSS, "utf8").replace(/\r\n/g, "\n"), render(usedUtilities(), usedGridAndColors()));
    });

    it("keeps the classes the site's layout depends on", () => {
        const css = fs.readFileSync("assets/css/main.css", "utf8");
        for (const name of ["d-none", "d-flex", "d-sm-flex", "visually-hidden", "w-100", "text-convrtr", "gap-0"]) {
            assert.ok(css.includes(`.${name}{`) || css.includes(`.${name},`), `.${name} is missing from main.css`);
        }
    });
});
