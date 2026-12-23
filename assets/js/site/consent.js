// The cookie card (partials/consent.njk): shown until the visitor allows or refuses Google Analytics, and again a year
// later. The footer's Cookie settings, and the privacy page's link, open it to change the choice. Starts analytics on
// every page once it's allowed. ui/consent.js keeps the choice; Settings has the same choice as a switch.
// The Android app has no analytics: no card, Google's tag never loads, and any cookies it left are deleted.
import * as consent from "../ui/consent.js";
import { inApp } from "../ui/app.js";

const card = document.getElementById("consent");
// Where focus goes back to when the card was opened from a link
let opener = null;

/**
 * Shows the card. Opened from a link, focus moves to it; shown on arrival, it waits, so it doesn't take focus from the
 * page.
 *
 * @param {Element|null} [from] - The link that opened it, if one did.
 * @returns {void}
 */
function showCard(from = null) {
    opener = from;
    card.hidden = false;
    if (from) {
        card.focus();
    }
}

/**
 * Hides the card. If focus was in it and a link opened it, focus goes back to the link; otherwise the browser carries
 * on from where the card was, at the start of the page.
 *
 * @returns {void}
 */
function hideCard() {
    const hadFocus = card.contains(document.activeElement);
    card.hidden = true;
    if (hadFocus && opener) {
        opener.focus();
    }
    opener = null;
}

if (card && inApp()) {
    consent.deleteCookies();
} else if (card) {
    // TermsFeed's banner, which this replaced, left cookies of its own
    consent.deleteCookies({ analytics: false });
    if (consent.isAllowed()) {
        consent.startAnalytics();
    } else if (!consent.getConsent()) {
        showCard();
    }
    card.addEventListener("click", (event) => {
        const button = event.target.closest("[data-consent]");
        if (button) {
            consent.setConsent(button.dataset.consent === "allow");
        }
    });
    document.addEventListener("click", (event) => {
        const link = event.target.closest("[data-consent-open]");
        if (link) {
            event.preventDefault();
            showCard(link);
        }
    });
    // Answered here or in Settings
    document.addEventListener("convrtr:consent", hideCard);
}
