// In the Android app: shows what's only for the app ([data-app-only], such as the header's App settings button and cog
// menu item in partials/header.njk) and hides what isn't ([data-app-hidden], such as the footer's Cookie settings, as
// the app has no analytics), and opens the app's settings. In a browser nothing changes.
import { inApp, openAppSettings } from "../ui/app.js";

if (inApp()) {
    for (const element of document.querySelectorAll("[data-app-only]")) {
        element.hidden = false;
    }
    for (const element of document.querySelectorAll("[data-app-hidden]")) {
        element.hidden = true;
    }
    document.addEventListener("click", (event) => {
        const button = event.target.closest("[data-app-settings]");
        if (!button) {
            return;
        }
        bootstrap.Tooltip.getInstance(button)?.hide();
        // The cog menu stays open until it's closed (data-bs-auto-close="false"), so close it behind the settings
        const menu = button.closest(".dropdown-menu")?.parentElement.querySelector("[data-bs-toggle='dropdown']");
        if (menu) {
            bootstrap.Dropdown.getInstance(menu)?.hide();
        }
        openAppSettings();
    });
}
