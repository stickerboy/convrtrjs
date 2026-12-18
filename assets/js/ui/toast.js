/**
 * YEAH Toast! Displays a toast notification, optionally with a button after its message, such as Undo.
 * @param {string} heading - The heading for the toast.
 * @param {string} content - The content of the toast.
 * @param {string} color - The color theme for the toast (optional).
 * @param {number} delay - The delay in milliseconds before the toast disappears (optional, default is 5000 milliseconds).
 * @param {boolean} [autohide=true] - Whether it disappears on its own after the delay.
 * @param {{label: string, onClick: () => any, focus?: boolean}} [action] - A button after the message: its text, what
 *   it does, and whether focus moves to it. The toast closes once it's pressed, unless onClick shows another.
 * @returns {void}
 */
export function showToast(heading, content, color, delay = 5000, autohide = true, action = null) {
    let toastEL = document.getElementById("toast");
    // One toast, kept: its delay and autohide are set for each message. It isn't disposed and made again, as a toast
    // disposed while fading in (a second message within ~150 ms) makes Bootstrap's queued fade fail. Bootstrap reads
    // _config each time it shows or schedules hiding (checked against the vendored 5.3.8).
    let toast = bootstrap.Toast.getInstance(toastEL);
    if (toast) {
        toast._config.delay = delay;
        toast._config.autohide = autohide;
    } else {
        toast = new bootstrap.Toast(toastEL, { delay: delay, autohide: autohide });
    }

    toastEL.addEventListener("hidden.bs.toast", () => {
        toastEL.querySelector(".toast-header").classList.remove("text-bg-warning", "text-bg-danger");
        toastEL.querySelector(".toast-header").classList.add("text-bg-convrtr");
    }, { once: true });

    toastEL.querySelector(".toast-header").classList.remove("text-bg-warning", "text-bg-danger");
    toastEL.querySelector(".toast-header").classList.add("text-bg-convrtr");
    if (color) {
        toastEL.querySelector(".toast-header").classList.replace("text-bg-convrtr", `text-bg-${color}`);
    }
    toastEL.querySelector(".toast-header strong").textContent = heading;
    const body = toastEL.querySelector(".toast-body");
    body.textContent = content;
    let button = null;
    if (action) {
        button = document.createElement("button");
        button.type = "button";
        button.className = "btn btn-outline-convrtr toast-action";
        button.textContent = action.label;
        button.addEventListener("click", () => {
            Promise.resolve(action.onClick()).then(() => {
                // Still this toast's button, so onClick didn't show another in its place
                if (button.isConnected) {
                    toast.hide();
                }
            });
        });
        body.append(" ", button);
    }

    toast.show();
    if (action?.focus) {
        button.focus();
    }
}
