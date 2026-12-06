/**
 * Saves text as a .txt file. It's made in the browser from the text itself, so it works for large text and any
 * characters, unlike a data: address.
 *
 * @param {string} name - The file's name, without .txt.
 * @param {string} text - What goes in it.
 * @returns {void}
 */
export function downloadText(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${name}.txt`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
