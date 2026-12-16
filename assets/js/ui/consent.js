// Whether Google Analytics may run, as the visitor chose on the cookie card (partials/consent.njk) or in Settings.
// Nothing of Google's loads until they allow it. The choice is saved in local storage with the date it was made, and
// asked again a year later. Turning analytics off stops it on the page and deletes the cookies it set.
// Kept apart from the other settings (see KEPT_APART in storage.js): resetting or clearing settings doesn't change it,
// and it isn't exported, as consent belongs to this browser. The Android app has no analytics at all.
import { inApp } from "./app.js";

export const CONSENT_KEY = "analyticsConsent";
export const ALLOWED = "allowed";
export const REFUSED = "refused";
// How long a choice lasts before the card asks again
export const ASK_AGAIN_AFTER = 365 * 24 * 60 * 60 * 1000;
// TermsFeed's cookie banner, which this replaces, kept the choice in these cookies
const OLD_COOKIES = ["cookie_consent_user_accepted", "cookie_consent_level", "cookie_consent_user_consent_token"];

/**
 * Reads a saved choice, as local storage holds it.
 *
 * @param {string|null} raw - The saved JSON, or null if nothing's saved.
 * @param {number} [now] - The time now, in milliseconds.
 * @returns {{ choice: string, date: number }|null} The choice ("allowed" or "refused") and when it was made, or null
 *   if there isn't one, it's unreadable, or it's over a year old.
 */
export function readConsent(raw, now = Date.now()) {
    try {
        const saved = JSON.parse(raw);
        const date = Number(saved?.date);
        if ((saved?.value !== ALLOWED && saved?.value !== REFUSED) || !Number.isFinite(date) || date > now || now - date > ASK_AGAIN_AFTER) {
            return null;
        }
        return { choice: saved.value, date };
    } catch {
        return null;
    }
}

/**
 * The visitor's choice, if they've made one in the last year.
 *
 * @returns {{ choice: string, date: number }|null} The choice and when it was made, or null.
 */
export const getConsent = () => readConsent(localStorage.getItem(CONSENT_KEY));

/**
 * Whether analytics is allowed.
 *
 * @returns {boolean} Whether the visitor allowed it in the last year.
 */
export const isAllowed = () => getConsent()?.choice === ALLOWED;

/**
 * Whether a cookie is one of Google Analytics': _ga, or _ga_ followed by the property's id.
 *
 * @param {string} name - The cookie's name.
 * @returns {boolean} Whether it's Google Analytics'.
 */
export const isAnalyticsCookie = (name) => name === "_ga" || name.startsWith("_ga_");

/**
 * The domains a cookie for this host could have been set on: the host itself and each domain above it, such as
 * "www.convrtr.xyz", ".www.convrtr.xyz", ".convrtr.xyz". Google Analytics sets its cookies on the highest one it can.
 *
 * @param {string} hostname - The page's host name.
 * @returns {string[]} The domains, the host's own first.
 */
export function cookieDomains(hostname) {
    const parts = hostname.split(".");
    const domains = [hostname];
    for (let i = 0; i < parts.length - 1; i++) {
        domains.push(`.${parts.slice(i).join(".")}`);
    }
    return domains;
}

/**
 * The names of the cookies on this page that are Google Analytics' or TermsFeed's.
 *
 * @param {string} cookies - The page's cookies, as document.cookie gives them.
 * @returns {string[]} Their names.
 */
export function cookiesToDelete(cookies) {
    return cookies.split(";").map((cookie) => cookie.split("=")[0].trim())
        .filter((name) => name && (isAnalyticsCookie(name) || OLD_COOKIES.includes(name)));
}

/**
 * Deletes Google Analytics' cookies, and the ones TermsFeed's banner left, from every domain they could be on.
 *
 * @param {{ analytics?: boolean }} [options] - Whether to delete Google Analytics' too, or only TermsFeed's.
 * @returns {void}
 */
export function deleteCookies({ analytics = true } = {}) {
    const expired = "expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
    for (const name of cookiesToDelete(document.cookie)) {
        if (!analytics && isAnalyticsCookie(name)) {
            continue;
        }
        document.cookie = `${name}=; ${expired}`;
        for (const domain of cookieDomains(location.hostname)) {
            document.cookie = `${name}=; ${expired}; domain=${domain}`;
        }
    }
}

/**
 * The Google Analytics property, from the cookie card.
 *
 * @returns {string|undefined} Its measurement id, such as "G-XXXXXXX".
 */
const propertyId = () => document.getElementById("consent")?.dataset.gaId;

/**
 * Starts Google Analytics, if the visitor allowed it and it isn't running already: loads Google's tag and counts this
 * page view. Never in the Android app.
 *
 * @returns {void}
 */
export function startAnalytics() {
    const id = propertyId();
    if (!id || !isAllowed() || inApp() || document.querySelector("script[data-analytics]")) {
        return;
    }
    window[`ga-disable-${id}`] = false;
    window.dataLayer = window.dataLayer || [];
    /**
     * Google's command queue, which its tag reads once it loads.
     *
     * @returns {void}
     */
    window.gtag = function () {
        window.dataLayer.push(arguments);
    };
    window.gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "granted" });
    window.gtag("js", new Date());
    window.gtag("config", id);
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.dataset.analytics = "";
    document.head.append(script);
}

/**
 * Stops Google Analytics on this page, if it was running, and deletes its cookies.
 *
 * @returns {void}
 */
function stopAnalytics() {
    const id = propertyId();
    if (id) {
        // Google's documented switch: its tag sends nothing more while this is set
        window[`ga-disable-${id}`] = true;
    }
    window.gtag?.("consent", "update", { analytics_storage: "denied" });
    deleteCookies();
}

/**
 * Saves the visitor's choice, starts or stops analytics to match, and tells the page (a "convrtr:consent" event, which
 * the cookie card and Settings listen for).
 *
 * @param {boolean} allowed - Whether they allowed analytics.
 * @returns {void}
 */
export function setConsent(allowed) {
    localStorage.setItem(CONSENT_KEY, JSON.stringify({
        id: CONSENT_KEY,
        name: "Analytics cookies",
        value: allowed ? ALLOWED : REFUSED,
        description: "Whether Google Analytics may run, and when you chose",
        date: Date.now()
    }));
    if (allowed) {
        startAnalytics();
    } else {
        stopAnalytics();
    }
    document.dispatchEvent(new CustomEvent("convrtr:consent", { detail: { allowed } }));
}

/**
 * Says what was chosen and when, for Settings.
 *
 * @param {{ choice: string, date: number }|null} consent - The choice, as getConsent gives it.
 * @returns {string} Such as "You allowed this on 14 December 2026.", or "You haven't chosen yet."
 */
export function consentText(consent) {
    if (!consent) {
        return "You haven't chosen yet, so it's off.";
    }
    const day = new Date(consent.date).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
    return `You ${consent.choice === ALLOWED ? "allowed this" : "turned this off"} on ${day}.`;
}

