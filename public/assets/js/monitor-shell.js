(() => {
    "use strict";

    const POLLING_INTERVAL_MS = 2000;
    const MAX_RETRY_INTERVAL_MS = 10000;
    const REQUEST_TIMEOUT_MS = 8000;
    const WATCHDOG_INTERVAL_MS = 5000;
    const STALLED_AFTER_MS = 25000;
    const SLIDE_DURATION_MS = 12000;
    const SLIDE_TRANSITION_MS = 900;
    const VISIBLE_EVENT_LIMIT = 20;
    const DISPLAY_EVENT_LIMIT = 5;
    const ACTIVITY_ROTATION_MS = 9000;
    const ACTIVITY_HOLD_MS = 20000;
    const REVEAL_INTERVAL_MS = 1100;
    const REVEAL_QUEUE_LIMIT = 6;
    const NEW_BADGE_MS = 8000;
    const FALLBACK_COLORS = ["#ee3f9a", "#0db9d8", "#f3a316"];
    const shell = document.getElementById("monitor-shell");

    if (!(shell instanceof HTMLElement)) {
        return;
    }

    const slides = Array.from(shell.querySelectorAll("[data-monitor-slide]"));
    const order = slides.map((slide) => slide.getAttribute("data-monitor-slide"));
    const activityList = shell.querySelector(".monitor-activity-list");
    const activityPanel = shell.querySelector(".monitor-activity");
    const status = shell.querySelector(".monitor-shell-status");
    const fullscreenButton = shell.querySelector("[data-monitor-fullscreen]");
    const alias = shell.dataset.monitorAlias;
    const qrTarget = shell.dataset.monitorQrTarget;
    const qrCode = shell.querySelector("[data-monitor-qr-code]");
    const monitorFooter = shell.querySelector("[data-monitor-footer]");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const state = {
        activeBatchId: null,
        knownResultIds: new Set(),
        visibleEvents: new Map(),
        revealQueue: [],
        revealTimer: null,
        reconciliationActive: false,
        reconciliationAfterResultId: 0,
        reconciledCount: null,
        requestInFlight: false,
        requestController: null,
        pollRun: 0,
        lastPollAt: Date.now(),
        failures: 0,
        pollTimer: null,
        slideTimer: null,
        activityTimer: null,
        activityOffset: 0,
        holdLatestUntil: 0,
        clockOffset: 0,
        footerKey: null,
        presentationKey: null,
        rosterKey: null,
        feedInitialized: false,
        programsByCode: new Map(),
        wakeLock: null,
    };
    let activeIndex = 0;
    let requestSequence = 0;

    /* Slides */

    function showSlide(index) {
        if (index < 0 || index >= slides.length) {
            return;
        }

        const leaving = slides[activeIndex];
        activeIndex = index;
        const entering = slides[activeIndex];

        slides.forEach((slide) => {
            slide.classList.remove("is-leaving");
            slide.classList.toggle("is-active", slide === entering);
            slide.hidden = slide !== entering;
        });

        // The previous slide stays underneath until the new one has covered it.
        if (leaving !== entering && !reducedMotion.matches) {
            leaving.hidden = false;
            leaving.classList.add("is-leaving");
            window.setTimeout(() => {
                if (leaving.classList.contains("is-leaving")) {
                    leaving.classList.remove("is-leaving");
                    leaving.hidden = true;
                }
            }, SLIDE_TRANSITION_MS);
        }
    }

    function clearSlideTimer() {
        if (state.slideTimer !== null) {
            window.clearTimeout(state.slideTimer);
            state.slideTimer = null;
        }
    }

    function scheduleSlideRotation() {
        clearSlideTimer();

        if (document.hidden || slides.length < 2) {
            return;
        }

        state.slideTimer = window.setTimeout(() => {
            selectSlide((activeIndex + 1) % slides.length);
        }, SLIDE_DURATION_MS);
    }

    function selectSlide(index) {
        showSlide(index);
        scheduleSlideRotation();
    }

    /* Shared helpers */

    function setStatus(message, isConnected = false) {
        if (status instanceof HTMLElement) {
            status.textContent = message;
            status.classList.toggle("is-connected", isConnected);
        }
    }

    function element(tagName, className, text) {
        const node = document.createElement(tagName);
        if (className) {
            node.className = className;
        }
        if (text !== undefined) {
            node.textContent = text;
        }
        return node;
    }

    function setText(target, text) {
        if (target instanceof HTMLElement && target.textContent !== text) {
            target.textContent = text;
        }
    }

    function programLabel(program) {
        if (typeof program?.name === "string" && program.name.trim() !== "") {
            return program.name;
        }

        return typeof program?.code === "string" && program.code.trim() !== "" ? program.code : "program";
    }

    function programCode(program) {
        return typeof program?.code === "string" && program.code.trim() !== ""
            ? program.code.trim()
            : programLabel(program);
    }

    function formatPercentage(value) {
        return Number.isFinite(value) ? `${value.toFixed(1).replace(".", ",")}%` : "—";
    }

    function validColor(value) {
        return typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : null;
    }

    function programColor(program, index = 0) {
        const entry = state.programsByCode.get(programCode(program).toUpperCase());
        return validColor(entry?.program?.primary_color)
            ?? validColor(program?.primary_color)
            ?? FALLBACK_COLORS[(entry?.index ?? index) % FALLBACK_COLORS.length];
    }

    function programList(value) {
        if (typeof value !== "string" || value.trim() === "") {
            return [];
        }

        try {
            const parsed = JSON.parse(value);
            if (Array.isArray(parsed)) {
                return parsed.filter((item) => typeof item === "string" && item.trim() !== "").map((item) => item.trim());
            }
        } catch (_error) {
            // Legacy snapshots may store a plain, comma-delimited description.
        }

        return value.split(/[,\n•]/).map((item) => item.trim()).filter(Boolean);
    }

    function localPresentationImagePath(path) {
        if (typeof path !== "string" || path === "") {
            return null;
        }

        try {
            const candidate = new URL(path, window.location.origin);
            return candidate.origin === window.location.origin
                && (candidate.pathname.startsWith("/assets/") || candidate.pathname.startsWith("/uploads/programs/"))
                ? `${candidate.pathname}${candidate.search}`
                : null;
        } catch (_error) {
            return null;
        }
    }

    function setImage(image, path, alt) {
        if (!(image instanceof HTMLImageElement)) {
            return;
        }

        image.hidden = path === null;
        if (path === null) {
            image.removeAttribute("src");
        } else if (image.getAttribute("src") !== path) {
            image.src = path;
            image.alt = alt;
        }
    }

    function restartAnimation(target, className) {
        target.classList.remove(className);
        void target.offsetWidth;
        target.classList.add(className);
    }

    /* Overview: mascots stand on bars that follow the live percentages. */

    function buildRoster(target, programs) {
        target.replaceChildren(...programs.map((program, index) => {
            const column = element("article", "monitor-podium");
            const path = localPresentationImagePath(program?.mascot_path);
            const mascot = element("div", "monitor-podium__mascot");
            const bar = element("div", "monitor-podium__bar");

            column.style.setProperty("--program-color", programColor(program, index));
            column.style.setProperty("--podium-index", String(index));
            if (path !== null) {
                const image = element("img");
                image.src = path;
                image.alt = "";
                mascot.append(image);
            }
            bar.append(
                element("strong", "monitor-podium__percentage"),
                element("span", "monitor-podium__code", programCode(program)),
                element("span", "monitor-podium__count"),
            );
            column.append(mascot, bar, element("p", "monitor-podium__name", programLabel(program)));
            return column;
        }));
    }

    function renderOverview(monitor) {
        const programs = Array.isArray(monitor?.programs) ? monitor.programs : [];
        const completed = monitor?.summary?.completed_count;
        setText(
            shell.querySelector("[data-monitor-completed-count]"),
            Number.isInteger(completed) && completed >= 0 ? String(completed) : "—",
        );

        const roster = shell.querySelector("[data-monitor-program-roster]");
        if (!(roster instanceof HTMLElement)) {
            return;
        }

        const rosterKey = JSON.stringify(programs.map((program) => [program?.code, program?.name, program?.mascot_path, program?.primary_color]));
        const isNewRoster = state.rosterKey !== rosterKey;
        if (isNewRoster) {
            buildRoster(roster, programs);
            state.rosterKey = rosterKey;
        }

        const averages = programs.map((program) => Number.isFinite(program?.score_average_percentage)
            ? Math.max(0, Math.min(100, program.score_average_percentage))
            : 0);
        const highest = Math.max(...averages, 1);
        programs.forEach((program, index) => {
            const column = roster.children[index];
            const count = Number.isInteger(program?.dominant_count) ? program.dominant_count : null;
            const previousCount = Number(column.dataset.count);

            column.style.setProperty("--podium-level", (averages[index] / highest).toFixed(4));
            setText(column.querySelector(".monitor-podium__percentage"), formatPercentage(program?.score_average_percentage));
            setText(column.querySelector(".monitor-podium__count"), count === null ? "—" : `${count} peserta`);
            if (!isNewRoster && count !== null && count > previousCount) {
                restartAnimation(column, "is-cheering");
            }
            column.dataset.count = String(count ?? 0);
        });
    }

    /* Program slides */

    function renderChipList(target, values, emptyLabel) {
        if (!(target instanceof HTMLElement)) {
            return;
        }

        const items = values.length > 0 ? values : [emptyLabel];
        const key = JSON.stringify(items);
        if (target.dataset.key === key) {
            return;
        }

        target.dataset.key = key;
        target.replaceChildren(...items.map((value, index) => {
            const chip = element("li", "monitor-chip", value);
            chip.style.setProperty("--chip-index", String(index));
            return chip;
        }));
    }

    function renderProgramSlide(slide, programs) {
        const slot = Number(slide.dataset.monitorProgramSlot);
        const program = Number.isInteger(slot) && slot >= 0 ? programs[slot] : null;
        const find = (name) => slide.querySelector(`[data-program-${name}]`);
        const unavailable = find("unavailable");
        const summary = find("summary");

        slide.classList.toggle("is-unavailable", !program);
        if (unavailable instanceof HTMLElement) {
            unavailable.hidden = Boolean(program);
        }
        if (summary instanceof HTMLElement) {
            summary.hidden = !program;
        }
        if (!program) {
            renderChipList(find("skills"), [], "Belum tersedia");
            renderChipList(find("careers"), [], "Belum tersedia");
            return;
        }

        const code = programCode(program);
        const personality = typeof program.personality_title === "string" ? program.personality_title.trim() : "";
        const description = [program.description, program.tagline]
            .find((text) => typeof text === "string" && text.trim() !== "") ?? "";
        const scenePath = localPresentationImagePath(program.monitor_image_path);
        const mascotPath = localPresentationImagePath(program.mascot_path);

        slide.style.setProperty("--program-color", programColor(program, slot));
        slide.style.setProperty("--code-length", String(Math.max(3, code.length)));
        slide.classList.toggle("has-scene", scenePath !== null);
        setText(find("title"), code);
        setText(find("name"), programLabel(program));
        setText(find("personality"), personality);
        find("personality").hidden = personality === "";
        setText(find("description"), description);
        setText(find("dominant-count"), Number.isInteger(program.dominant_count) ? String(program.dominant_count) : "—");
        setText(find("average-percentage"), formatPercentage(program.score_average_percentage));
        renderChipList(find("skills"), programList(program.skills), "Belum tersedia");
        renderChipList(find("careers"), programList(program.careers), "Belum tersedia");
        setImage(find("monitor-image"), scenePath ?? mascotPath, `Ilustrasi ${programLabel(program)}`);
        find("image-empty").hidden = scenePath !== null || mascotPath !== null;
    }

    function renderPresentation(monitor) {
        const programs = Array.isArray(monitor?.programs) ? monitor.programs : [];
        const configuredPrograms = programs.length === 3 ? programs : [];
        state.programsByCode = new Map(programs.map((program, index) => [
            programCode(program).toUpperCase(),
            { program, index },
        ]));

        renderOverview(monitor);
        renderFooter(monitor);
        slides.forEach((slide) => {
            if (slide.dataset.monitorProgramSlot !== undefined) {
                renderProgramSlide(slide, configuredPrograms);
            }
        });
    }

    function localFooterLogoPath(value) {
        return typeof value === "string" && /^\/uploads\/programs\/[a-f0-9]{64}\.(?:jpg|png|webp)$/i.test(value)
            ? value
            : null;
    }

    function renderFooter(monitor) {
        if (!(monitorFooter instanceof HTMLElement) || !monitor?.footer || typeof monitor.footer !== "object") {
            return;
        }

        const logoPath = localFooterLogoPath(monitor.footer.footer_logo_path);
        const configuredText = typeof monitor.footer.footer_text === "string" ? monitor.footer.footer_text.trim() : "";
        const footerText = configuredText || "SMK MATCH • Student Potential Exploration";
        const footerKey = `${logoPath || ""}\u0000${footerText}`;
        if (state.footerKey === footerKey) {
            return;
        }

        const markOrLogo = logoPath === null ? element("span", "monitor-footer__mark", "✦") : element("img");
        if (logoPath !== null) {
            markOrLogo.src = logoPath;
            markOrLogo.alt = "Logo sekolah";
        } else {
            markOrLogo.setAttribute("aria-hidden", "true");
        }

        monitorFooter.replaceChildren(markOrLogo, element("p", "", footerText));
        state.footerKey = footerKey;
    }

    function renderQrCode() {
        if (!(qrCode instanceof HTMLElement) || typeof qrTarget !== "string" || qrTarget === "") {
            return;
        }

        try {
            window.SmkMatchQrSvg.render(qrCode, qrTarget, { foreground: "#25135d", background: "#ffffff" });
        } catch (_error) {
            qrCode.textContent = "QR tidak tersedia.";
        }
    }

    /* Live results: the newest result is always at the bottom. */

    function activityMessage(event) {
        const outcome = event?.outcome;

        if (outcome?.kind === "tie") {
            return "cocok di beberapa jurusan setara";
        }

        return outcome?.kind === "decisive" && outcome.dominant_program
            ? `cocok di ${programLabel(outcome.dominant_program)}`
            : "hasil kuis sudah tersedia";
    }

    function eventPrograms(event) {
        const outcome = event?.outcome;
        if (outcome?.kind === "tie") {
            return Array.isArray(outcome.tied_programs) ? outcome.tied_programs : [];
        }

        return outcome?.kind === "decisive" && outcome.dominant_program ? [outcome.dominant_program] : [];
    }

    function relativeTime(submittedAt) {
        const time = Date.parse(`${String(submittedAt || "").replace(" ", "T")}Z`);
        if (!Number.isFinite(time)) {
            return "";
        }

        const minutes = Math.floor((Date.now() + state.clockOffset - time) / 60000);
        if (minutes < 1) {
            return "Baru saja";
        }
        if (minutes < 60) {
            return `${minutes} menit lalu`;
        }
        if (minutes < 1440) {
            return `${Math.floor(minutes / 60)} jam lalu`;
        }

        return `${Math.floor(minutes / 1440)} hari lalu`;
    }

    function eventSortOrder(left, right) {
        const timeOrder = String(right.submitted_at || "").localeCompare(String(left.submitted_at || ""));
        return timeOrder !== 0 ? timeOrder : Number(right.result_id) - Number(left.result_id);
    }

    function createActivityRow(event) {
        const row = element("li", "monitor-result");
        const programs = eventPrograms(event);
        const avatar = element("span", "monitor-result__avatar");
        const copy = element("span", "monitor-result__copy");
        const tags = element("span", "monitor-result__programs");
        const color = programColor(programs[0]);

        row.dataset.resultId = String(event.result_id);
        row.style.setProperty("--event-color", color);
        avatar.setAttribute("aria-hidden", "true");
        programs.slice(0, 1).forEach((program) => {
            const path = localPresentationImagePath(program?.mascot_path);
            if (path !== null) {
                const image = element("img");
                image.src = path;
                image.alt = "";
                avatar.append(image);
            }
        });
        copy.append(
            element("strong", "monitor-result__name"),
            element("span", "monitor-result__time"),
        );
        programs.forEach((program) => {
            const tag = element("span", "monitor-result__program", programCode(program));
            tag.style.setProperty("--event-color", programColor(program));
            tags.append(tag);
        });
        tags.classList.toggle("has-many", programs.length > 1);
        row.append(avatar, copy, tags);
        return row;
    }

    function updateActivityRow(row, event) {
        const isNew = Number(event.newUntil) > Date.now();
        const name = typeof event.participant_name === "string" ? event.participant_name : "Peserta";
        setText(row.querySelector(".monitor-result__name"), name);
        row.setAttribute("aria-label", `${name}, ${activityMessage(event)}`);
        row.classList.toggle("is-new", isNew);
        setText(row.querySelector(".monitor-result__time"), isNew ? "Baru selesai!" : relativeTime(event.submitted_at));
    }

    function animate(target, keyframes, options) {
        return typeof target.animate === "function" && !reducedMotion.matches && !document.hidden
            ? target.animate(keyframes, options)
            : null;
    }

    function removeRow(row, listTop, top) {
        const animation = animate(row, [
            { opacity: 1, transform: "none" },
            { opacity: 0, transform: "translateY(-40%) scale(.94)" },
        ], { duration: 420, easing: "ease-in", fill: "forwards" });

        if (animation === null) {
            row.remove();
            return;
        }

        row.classList.add("is-removed");
        row.style.top = `${top - listTop}px`;
        animation.onfinish = () => row.remove();
        window.setTimeout(() => row.remove(), 600);
    }

    function renderVisibleEvents() {
        if (!(activityList instanceof HTMLOListElement)) {
            return;
        }

        const events = Array.from(state.visibleEvents.values()).sort(eventSortOrder);
        if (events.length === 0) {
            activityList.replaceChildren(element("li", "monitor-result-empty", "Belum ada hasil. Jadilah peserta pertama!"));
            return;
        }

        if (state.activityOffset >= events.length) {
            state.activityOffset = 0;
        }
        const shown = events.slice(state.activityOffset, state.activityOffset + DISPLAY_EVENT_LIMIT).reverse();
        const current = new Map();
        const listTop = activityList.getBoundingClientRect().top;
        activityList.querySelectorAll(".monitor-result-empty").forEach((row) => row.remove());
        activityList.querySelectorAll(".monitor-result:not(.is-removed)").forEach((row) => {
            row.getAnimations?.().forEach((animation) => animation.finish());
            current.set(row.dataset.resultId, { row, top: row.getBoundingClientRect().top });
        });

        const shownIds = new Set(shown.map((event) => String(event.result_id)));
        const entering = [];
        shown.forEach((event) => {
            const existing = current.get(String(event.result_id));
            const row = existing?.row ?? createActivityRow(event);
            if (!existing) {
                entering.push(row);
            }
            updateActivityRow(row, event);
            activityList.append(row);
        });
        current.forEach(({ row, top }, id) => {
            if (!shownIds.has(id)) {
                removeRow(row, listTop, top);
            }
        });

        current.forEach(({ row, top }, id) => {
            const distance = shownIds.has(id) ? top - row.getBoundingClientRect().top : 0;
            if (Math.abs(distance) > 1) {
                animate(row, [{ transform: `translateY(${distance}px)` }, { transform: "none" }], {
                    duration: 620,
                    easing: "cubic-bezier(.22, 1, .36, 1)",
                });
            }
        });
        entering.forEach((row, index) => {
            const isNew = row.classList.contains("is-new");
            animate(row, isNew
                ? [
                    { opacity: 0, transform: "translateY(130%) scale(.8)" },
                    { opacity: 1, transform: "translateY(-8%) scale(1.04)", offset: 0.65 },
                    { opacity: 1, transform: "none" },
                ]
                : [{ opacity: 0, transform: "translateY(70%)" }, { opacity: 1, transform: "none" }], {
                duration: isNew ? 760 : 520,
                delay: isNew ? 0 : index * 80,
                easing: "cubic-bezier(.22, 1, .36, 1)",
                fill: "backwards",
            });
        });
    }

    function throwConfetti(event) {
        if (!(activityPanel instanceof HTMLElement) || reducedMotion.matches || document.hidden) {
            return;
        }

        const colors = [...eventPrograms(event).map((program) => programColor(program)), "#baff00", "#ffffff"];
        const layer = element("div", "monitor-confetti");
        layer.setAttribute("aria-hidden", "true");
        activityPanel.append(layer);
        for (let index = 0; index < 26; index += 1) {
            const piece = element("i");
            const drift = (Math.random() - 0.5) * 90;
            piece.style.left = `${10 + Math.random() * 80}%`;
            piece.style.background = colors[index % colors.length];
            layer.append(piece);
            animate(piece, [
                { opacity: 1, transform: "translate(0, 0) rotate(0)" },
                { opacity: 1, transform: `translate(${drift}%, ${-900 - Math.random() * 1600}%) rotate(${Math.random() * 540}deg)`, offset: 0.45 },
                { opacity: 0, transform: `translate(${drift * 5}%, 200%) rotate(${Math.random() * 1080}deg)` },
            ], { duration: 1500 + Math.random() * 900, easing: "cubic-bezier(.2, .7, .4, 1)", fill: "forwards" });
        }
        window.setTimeout(() => layer.remove(), 2600);
    }

    // Results that arrive together are shown one by one, so each participant is seen.
    function revealNextEvent() {
        state.revealTimer = null;
        const event = state.revealQueue.shift();
        if (event === undefined) {
            return;
        }

        state.activityOffset = 0;
        state.holdLatestUntil = Date.now() + ACTIVITY_HOLD_MS;
        state.visibleEvents.set(event.result_id, { ...event, newUntil: Date.now() + NEW_BADGE_MS });
        renderVisibleEvents();
        throwConfetti(event);
        window.setTimeout(refreshActivityRows, NEW_BADGE_MS + 50);
        scheduleActivityRotation();
        if (state.revealQueue.length > 0) {
            state.revealTimer = window.setTimeout(revealNextEvent, REVEAL_INTERVAL_MS);
        }
    }

    function refreshActivityRows() {
        activityList?.querySelectorAll(".monitor-result:not(.is-removed)").forEach((row) => {
            const event = state.visibleEvents.get(Number(row.dataset.resultId));
            if (event !== undefined) {
                updateActivityRow(row, event);
            }
        });
    }

    function clearBatchState() {
        state.knownResultIds.clear();
        state.visibleEvents.clear();
        state.revealQueue = [];
        window.clearTimeout(state.revealTimer);
        state.revealTimer = null;
        state.reconciliationActive = false;
        state.reconciliationAfterResultId = 0;
        state.reconciledCount = null;
        state.activityOffset = 0;
        state.presentationKey = null;
        state.feedInitialized = false;
        renderVisibleEvents();
    }

    function scheduleActivityRotation() {
        window.clearTimeout(state.activityTimer);
        state.activityTimer = null;

        if (document.hidden || state.visibleEvents.size <= DISPLAY_EVENT_LIMIT) {
            return;
        }

        const delay = Math.max(ACTIVITY_ROTATION_MS, state.holdLatestUntil - Date.now());
        state.activityTimer = window.setTimeout(() => {
            state.activityOffset += DISPLAY_EVENT_LIMIT;
            renderVisibleEvents();
            scheduleActivityRotation();
        }, delay);
    }

    function addRecentEvents(events) {
        if (!Array.isArray(events)) {
            return;
        }

        const valid = events.filter((event) => Number.isInteger(event?.result_id) && event.result_id > 0);
        const receivedIds = new Set(valid.map((event) => event.result_id));
        const fresh = valid.filter((event) => !state.knownResultIds.has(event.result_id)).sort(eventSortOrder).reverse();
        fresh.forEach((event) => state.knownResultIds.add(event.result_id));

        // Staff can hide a name after it is on screen.
        const names = new Map(valid.map((event) => [event.result_id, event.participant_name]));
        [...state.visibleEvents.values(), ...state.revealQueue].forEach((event) => {
            if (names.has(event.result_id)) {
                event.participant_name = names.get(event.result_id);
            }
        });
        refreshActivityRows();

        let removed = false;
        state.visibleEvents.forEach((_event, resultId) => {
            if (!receivedIds.has(resultId)) {
                state.visibleEvents.delete(resultId);
                removed = true;
            }
        });

        if (!state.feedInitialized) {
            fresh.forEach((event) => state.visibleEvents.set(event.result_id, event));
            state.feedInitialized = true;
            renderVisibleEvents();
            scheduleActivityRotation();
            return;
        }

        state.revealQueue.push(...fresh);
        const overflow = state.revealQueue.splice(0, Math.max(0, state.revealQueue.length - REVEAL_QUEUE_LIMIT));
        overflow.forEach((event) => state.visibleEvents.set(event.result_id, event));
        if (removed || overflow.length > 0) {
            renderVisibleEvents();
        }
        if (state.revealQueue.length > 0 && state.revealTimer === null) {
            revealNextEvent();
        }
    }

    /* Live data */

    function applySnapshot(monitor) {
        const batchId = monitor?.batch?.id;

        if (!Number.isInteger(batchId) || batchId < 1) {
            throw new Error("Invalid monitor batch.");
        }

        if (state.activeBatchId !== batchId) {
            state.activeBatchId = batchId;
            clearBatchState();
        }

        const presentationKey = JSON.stringify({
            summary: monitor?.summary ?? null,
            programs: monitor?.programs ?? null,
            footer: monitor?.footer ?? null,
        });
        if (state.presentationKey !== presentationKey) {
            renderPresentation(monitor);
            state.presentationKey = presentationKey;
        }
        addRecentEvents(monitor.recent_activity);
    }

    function completedCount(monitor) {
        const completed = monitor?.summary?.completed_count;

        if (!Number.isInteger(completed) || completed < 0) {
            throw new Error("Invalid monitor completed count.");
        }

        return completed;
    }

    // A count that cannot be matched is reconciled once, not on every poll.
    function reconciliationIsNeeded(monitor) {
        return state.knownResultIds.size < completedCount(monitor)
            && state.reconciledCount !== completedCount(monitor);
    }

    function endpoint(reconciliationAfterResultId = null) {
        const query = new URLSearchParams({ recentLimit: String(VISIBLE_EVENT_LIMIT) });
        query.set("_", `${Date.now()}-${++requestSequence}`);

        if (reconciliationAfterResultId !== null) {
            query.set("reconciliationAfterResultId", String(reconciliationAfterResultId));
        }

        return `/api/public/monitor/${encodeURIComponent(alias || "")}?${query.toString()}`;
    }

    async function requestSnapshot(reconciliationAfterResultId = null) {
        const controller = new AbortController();
        state.requestController = controller;
        state.lastPollAt = Date.now();
        // The timeout also covers the body: a response can stall after its headers.
        const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

        try {
            const response = await window.fetch(endpoint(reconciliationAfterResultId), {
                headers: {
                    Accept: "application/json",
                    "Cache-Control": "no-cache",
                },
                cache: "no-store",
                signal: controller.signal,
            });

            if (response.status === 404) {
                return null;
            }

            if (!response.ok) {
                throw new Error("Monitor request failed.");
            }

            const payload = await response.json();
            if (!payload || payload.ok !== true || !payload.monitor) {
                throw new Error("Invalid monitor response.");
            }

            const serverTime = Date.parse(response.headers.get("Date") || "");
            if (Number.isFinite(serverTime)) {
                state.clockOffset = serverTime - Date.now();
            }

            return payload.monitor;
        } finally {
            window.clearTimeout(timeout);
        }
    }

    async function reconcile(run) {
        state.reconciliationActive = true;
        state.reconciliationAfterResultId = 0;

        try {
            while (state.reconciliationActive && run === state.pollRun) {
                const reconciliationMonitor = await requestSnapshot(state.reconciliationAfterResultId);
                if (run !== state.pollRun || reconciliationMonitor === null) {
                    return;
                }

                const previousBatchId = state.activeBatchId;
                applySnapshot(reconciliationMonitor);
                if (state.activeBatchId !== previousBatchId) {
                    return;
                }

                const page = reconciliationMonitor.reconciliation;
                if (!page || !Array.isArray(page.result_ids) || typeof page.has_more !== "boolean") {
                    throw new Error("Invalid reconciliation response.");
                }

                page.result_ids.forEach((resultId) => {
                    if (Number.isInteger(resultId) && resultId > 0) {
                        state.knownResultIds.add(resultId);
                    }
                });

                if (!page.has_more) {
                    state.reconciledCount = completedCount(reconciliationMonitor);
                    return;
                }

                if (!Number.isInteger(page.next_page_after_result_id)
                    || page.next_page_after_result_id <= state.reconciliationAfterResultId) {
                    throw new Error("Invalid reconciliation page position.");
                }

                state.reconciliationAfterResultId = page.next_page_after_result_id;
            }
        } finally {
            // Without this, one failed request would stop live updates until a reload.
            if (run === state.pollRun) {
                state.reconciliationActive = false;
            }
        }
    }

    function schedulePoll(delay = POLLING_INTERVAL_MS) {
        window.clearTimeout(state.pollTimer);
        state.pollTimer = state.requestInFlight ? null : window.setTimeout(poll, delay);
    }

    function retryDelay() {
        return Math.min(MAX_RETRY_INTERVAL_MS, POLLING_INTERVAL_MS * 2 ** Math.max(0, state.failures - 1));
    }

    async function poll() {
        state.pollTimer = null;
        if (state.requestInFlight) {
            return;
        }

        const run = ++state.pollRun;
        state.requestInFlight = true;
        state.lastPollAt = Date.now();

        try {
            const monitor = await requestSnapshot();
            if (run !== state.pollRun) {
                return;
            }

            state.failures = 0;
            if (monitor === null) {
                state.activeBatchId = null;
                clearBatchState();
                setStatus("Monitor belum tersedia");
                return;
            }

            applySnapshot(monitor);
            setStatus("Tersambung", true);
            if (reconciliationIsNeeded(monitor)) {
                await reconcile(run);
            }
        } catch (_error) {
            if (run === state.pollRun) {
                state.failures += 1;
                setStatus("Menyambung ulang…");
            }
        } finally {
            if (run === state.pollRun) {
                state.requestInFlight = false;
                schedulePoll(retryDelay());
            }
        }
    }

    function restartPolling() {
        state.pollRun += 1;
        state.requestController?.abort();
        state.requestInFlight = false;
        state.reconciliationActive = false;
        state.failures = 0;
        schedulePoll(0);
    }

    // TVs run for days: if polling ever stalls, start it again without a reload.
    window.setInterval(() => {
        refreshActivityRows();
        if (!document.hidden && Date.now() - state.lastPollAt > STALLED_AFTER_MS) {
            restartPolling();
        }
    }, WATCHDOG_INTERVAL_MS);

    /* TV display */

    async function keepScreenOn() {
        if (document.hidden || state.wakeLock !== null || !("wakeLock" in navigator)) {
            return;
        }

        try {
            state.wakeLock = await navigator.wakeLock.request("screen");
            state.wakeLock.addEventListener("release", () => {
                state.wakeLock = null;
            });
        } catch (_error) {
            // The browser may refuse, for example in battery saver mode.
        }
    }

    function toggleFullscreen() {
        const request = document.fullscreenElement
            ? document.exitFullscreen?.()
            : document.documentElement.requestFullscreen?.();
        request?.catch(() => {});
        keepScreenOn();
    }

    if (fullscreenButton instanceof HTMLButtonElement && document.fullscreenEnabled) {
        let pointerTimer = null;
        fullscreenButton.hidden = false;
        fullscreenButton.addEventListener("click", toggleFullscreen);
        document.addEventListener("fullscreenchange", () => {
            fullscreenButton.textContent = document.fullscreenElement ? "Keluar layar penuh" : "Layar penuh";
        });
        document.addEventListener("pointermove", () => {
            shell.classList.add("has-pointer");
            window.clearTimeout(pointerTimer);
            pointerTimer = window.setTimeout(() => shell.classList.remove("has-pointer"), 3000);
        });
    }

    document.addEventListener("visibilitychange", () => {
        scheduleSlideRotation();
        scheduleActivityRotation();
        if (!document.hidden) {
            keepScreenOn();
            restartPolling();
        }
    });
    window.addEventListener("online", restartPolling);
    window.addEventListener("pageshow", (event) => {
        if (event.persisted) {
            restartPolling();
        }
    });

    showSlide(activeIndex);
    scheduleSlideRotation();
    renderQrCode();
    renderVisibleEvents();
    keepScreenOn();
    poll();
})();
