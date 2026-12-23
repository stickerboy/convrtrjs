// Saving files the site makes: text, settings, images and other files. In a browser they download as usual. In the
// Android app, whose WebView can't download them, they go to the app to save (see ui/app.js).
import { appMethod } from "./app.js";
import { bytesToBase64 } from "../lib/toolkit.js";

/**
 * Reads a file as Base64, as the app's bridge only takes text.
 *
 * @param {Blob} file - The file.
 * @returns {Promise<string>} Its bytes in Base64.
 */
export async function blobToBase64(file) {
    return bytesToBase64(new Uint8Array(await file.arrayBuffer()));
}

/**
 * Downloads from an address with a link, as the browser saves it.
 *
 * @param {string} url - The address: a blob: or data: URL.
 * @param {string} name - The file's name.
 * @returns {void}
 */
function downloadUrl(url, name) {
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
}

/**
 * Saves a file: downloads it in a browser, or hands it to the app to save.
 *
 * @param {string} name - The file's name, with its extension.
 * @param {Blob} file - What goes in it.
 * @returns {Promise<void>} Resolves once it's been handed over.
 */
export async function saveFile(name, file) {
    const save = appMethod("saveFile");
    if (save) {
        save(name, file.type || "application/octet-stream", await blobToBase64(file));
        return;
    }
    const url = URL.createObjectURL(file);
    downloadUrl(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Saves a file from a data: URL, such as a canvas's image.
 *
 * @param {string} name - The file's name, with its extension.
 * @param {string} url - The data: URL.
 * @returns {Promise<void>} Resolves once it's been handed over.
 */
export async function saveDataUrl(name, url) {
    if (appMethod("saveFile")) {
        await saveFile(name, await (await fetch(url)).blob());
        return;
    }
    downloadUrl(url, name);
}

/**
 * Saves text as a .txt file. It's made in the browser from the text itself, so it works for large text and any
 * characters, unlike a data: address.
 *
 * @param {string} name - The file's name, without .txt.
 * @param {string} text - What goes in it.
 * @returns {Promise<void>} Resolves once it's been handed over.
 */
export function downloadText(name, text) {
    return saveFile(`${name}.txt`, new Blob([text], { type: "text/plain;charset=utf-8" }));
}
