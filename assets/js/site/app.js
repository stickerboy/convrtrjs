// In the Android app: shows what's only for the app, such as the header's App settings button and cog menu item
// (partials/header.njk), and opens the app's settings from them. In a browser they stay hidden.
import { inApp, openAppSettings } from "../ui/app.js";

if (inApp()) {
    for (const element of document.querySelectorAll("[data-app-only]")) {
        element.hidden = false;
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
