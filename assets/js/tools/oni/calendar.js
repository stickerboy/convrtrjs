import { calendar } from '../../lib/oni/calendar.js';
import { bindToolFrame, withNote } from '../../ui/tool-frame.js';

/**
 * Picks the characters, and says why there are none when the data is too short to reach the first position.
 *
 * @param {string} text - The data string.
 * @returns {NotedResult} The characters picked, with a note when there are none.
 */
function pick(text) {
    const picked = calendar(text);
    return withNote(picked, picked ? "" : `The first character picked is at position 31, and the data has only ${Array.from(text).length.toLocaleString()}`);
}

bindToolFrame({
    id: "calendar",
    modes: [{ button: "calendarRun", run: pick }],
    flow: () => ["Characters at calendar positions"],
    errorPrefix: "Couldn't pick the characters",
});
