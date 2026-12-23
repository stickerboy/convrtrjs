// Characters with a meaning in HTML, and how each is written so it shows as itself
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/**
 * Makes text safe to put in HTML, between tags or in an attribute in either kind of quotes, so it always shows as the
 * text it is and never as markup. Everything the site builds as HTML from text it didn't write goes through this.
 *
 * @param {*} text - The text; anything else is turned into text first, and null or undefined is empty.
 * @returns {string} The text, with & < > " and ' written as entities.
 *
 * @example
 * // Input: `<b title='x'>"Hi" & bye</b>`
 * // Output: "&lt;b title=&#39;x&#39;&gt;&quot;Hi&quot; &amp; bye&lt;/b&gt;"
 */
export function escapeHtml(text) {
    return String(text ?? "").replace(/[&<>"']/g, (character) => ENTITIES[character]);
}
