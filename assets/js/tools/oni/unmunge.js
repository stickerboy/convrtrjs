import { unmunge } from '../../lib/oni/unmunge.js';
import { bindToolFrame, withNote } from '../../ui/tool-frame.js';

/**
 * Unmunges the data node with the key, saying why the result is empty when the data node is shorter than one row.
 * The frame gives the input first, then the key; unmunge takes them the other way round.
 *
 * @param {string} datanode - The data node.
 * @param {string} key - The key.
 * @returns {NotedResult} The unmunged data, with a note when there's none.
 */
function run(datanode, key) {
    const result = unmunge(key, datanode);
    return withNote(result, result ? "" : "The data node needs at least one full row of 10 characters");
}

bindToolFrame({
    id: "unmunge",
    modes: [{ button: "unmungeRun", run }],
    key: { id: "unmungeKey", flow: "with key", required: "A key is needed to unmunge the data node" },
    errorPrefix: "Couldn't unmunge the data node",
});
