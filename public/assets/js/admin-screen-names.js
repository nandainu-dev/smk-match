(() => {
    "use strict";

    const REFRESH_MS = 5000;
    // New rows push the list down, so a refresh must not move a button under a finger.
    const TOUCH_PAUSE_MS = 4000;
    const list = document.getElementById("screen-names");
    let pausedUntil = 0;
    let submitting = false;

    if (!(list instanceof HTMLElement)) {
        return;
    }

    ["pointerdown", "pointermove", "touchmove", "keydown"].forEach((name) => {
        document.addEventListener(name, () => {
            pausedUntil = Date.now() + TOUCH_PAUSE_MS;
        }, { passive: true });
    });
    list.addEventListener("submit", () => {
        submitting = true;
    });

    async function refresh() {
        if (document.hidden || submitting || Date.now() < pausedUntil) {
            return;
        }
        const response = await fetch(window.location.pathname, { cache: "no-store", credentials: "same-origin" });
        if (response.redirected) {
            window.location.reload();
            return;
        }
        if (!response.ok) {
            return;
        }
        const page = new DOMParser().parseFromString(await response.text(), "text/html");
        const fresh = page.getElementById("screen-names");
        if (fresh !== null && !submitting && Date.now() >= pausedUntil && fresh.textContent !== list.textContent) {
            list.replaceChildren(...fresh.childNodes);
        }
    }

    async function loop() {
        try {
            await refresh();
        } catch (_error) {
            // The next round tries again.
        }
        window.setTimeout(loop, REFRESH_MS);
    }

    window.setTimeout(loop, REFRESH_MS);
})();
