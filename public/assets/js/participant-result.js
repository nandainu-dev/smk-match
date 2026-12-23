(() => {
    "use strict";

    const mount = document.getElementById("participant-result");
    const dataNode = document.getElementById("participant-result-data");

    if (!(mount instanceof HTMLElement) || !(dataNode instanceof HTMLScriptElement)) {
        return;
    }

    let presentation;

    try {
        presentation = JSON.parse(dataNode.textContent || "{}");
    } catch (_error) {
        presentation = { status: "error", error: { message: "Hasil belum dapat ditampilkan." } };
    }

    const neutralTheme = {
        primary_color: "#312E81",
        accent_color: "#7C3AED",
    };

    const allowedColor = /^#[0-9a-f]{6}$/i;
    const CARD_INK = "#2D1B69";
    const CARD_LIME = "#BFFF00";
    const CARD_CREAM = "#FFF8F0";
    const CARD_WIDTH = 1080;
    // Story text stays clear of the bars that social apps draw over the top and bottom.
    const CARD_FORMATS = {
        story: { label: "Story", height: 1920, sceneHeight: 860 },
        feed: { label: "Feed", height: 1350, sceneHeight: 520 },
    };

    function createElement(tagName, className, text) {
        const element = document.createElement(tagName);

        if (className) {
            element.className = className;
        }

        if (typeof text === "string") {
            element.textContent = text;
        }

        return element;
    }

    function createButton(label, className, handler, disabled = false) {
        const button = createElement("button", `pr-button ${className}`, label);
        button.type = "button";
        button.disabled = disabled;

        if (!disabled) {
            button.addEventListener("click", handler);
        }

        return button;
    }

    function profileMap() {
        const profiles = presentation.presentation?.profiles;

        return profiles && typeof profiles === "object" ? profiles : {};
    }

    function profileFor(programCode) {
        const profile = profileMap()[programCode];

        return profile && typeof profile === "object" ? profile : null;
    }

    function primaryProfile() {
        const profile = presentation.presentation?.primary_profile;

        return profile && typeof profile === "object" ? profile : null;
    }

    function resultData() {
        const result = presentation.result;

        return result && typeof result === "object" ? result : null;
    }

    function resultEntries() {
        const ranking = resultData()?.ranking;

        return Array.isArray(ranking) ? ranking : [];
    }

    function applyTheme(profile) {
        const theme = profile || neutralTheme;

        mount.style.setProperty("--result-primary", resolvedMonitorProgramColor(theme));

        if (allowedColor.test(theme.accent_color || "")) {
            mount.style.setProperty("--result-accent", theme.accent_color);
        } else {
            mount.style.setProperty("--result-accent", neutralTheme.accent_color);
        }
    }

    function displayPercentage(value) {
        const number = Number(value);

        return Number.isFinite(number)
            ? `${number.toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`
            : "Tidak tersedia";
    }

    function visualPercentage(value) {
        const numericValue = Number(value);

        if (!Number.isFinite(numericValue)) {
            return 0;
        }

        return Math.min(100, Math.max(0, numericValue));
    }

    function participantName() {
        const name = presentation.participant?.display_name;

        return typeof name === "string" && name.trim() !== "" ? name : "Sahabat SMK";
    }

    function screen(className) {
        const element = createElement("section", `pr-screen ${className}`);
        element.tabIndex = -1;

        return element;
    }

    function actionRow() {
        return createElement("div", "pr-actions");
    }

    function profileName(profile, fallbackCode) {
        return typeof profile?.display_name === "string" ? profile.display_name : fallbackCode;
    }

    function safeImagePath(path) {
        return typeof path === "string" && (/^\/assets\/[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(path)
            || /^\/uploads\/programs\/[a-f0-9]{64}\.(?:jpg|jpeg|png|webp)$/.test(path));
    }

    function resultImagePath(profile) {
        return safeImagePath(profile?.result_image_path)
            ? profile.result_image_path
            : (safeImagePath(profile?.mascot_path) ? profile.mascot_path : "/assets/mascots/mascot-all.png");
    }

    function shareImagePath(profile) {
        return safeImagePath(profile?.share_image_path)
            ? profile.share_image_path
            : (safeImagePath(profile?.mascot_path) ? profile.mascot_path : "/assets/mascots/mascot-all.png");
    }

    function renderRanking(result) {
        const panel = createElement("section", "pr-panel");
        const title = createElement("h2", "pr-section-title", "Skor Kecenderunganmu");
        const ranking = createElement("div", "pr-ranking");

        panel.append(title);

        resultEntries().forEach((entry) => {
            const programCode = typeof entry?.program === "string" ? entry.program : "Program";
            const programProfile = profileFor(programCode);
            const row = createElement("div", "pr-ranking-row");
            const label = createElement("div", "pr-ranking-label");
            const labelText = createElement("span", "", `${profileName(programProfile, programCode)} (${programCode})`);
            const percentage = createElement("strong", "", displayPercentage(entry?.percentage));
            const meter = createElement("div", "pr-meter");
            const fill = createElement("span", "");
            const barColor = resolvedMonitorProgramColor(programProfile);

            fill.style.setProperty("--program-color", barColor);
            // Bind the immutable snapshot color to the actual painted element.
            // This keeps every row independent of inherited theme state.
            fill.style.setProperty("background-color", barColor, "important");

            fill.style.width = `${visualPercentage(entry?.percentage)}%`;
            label.append(labelText, percentage);
            meter.append(fill);
            row.append(label, meter);
            ranking.append(row);
        });

        panel.append(ranking);

        return panel;
    }

    function renderNormalReveal() {
        const profile = primaryProfile();

        if (!profile) {
            renderError();
            return;
        }

        const reveal = screen("pr-reveal");
        const card = createElement("div", "pr-reveal-card");
        const mascot = createElement("div", "pr-mascot-orb");
        const mascotImage = createElement("img", "");
        const actions = actionRow();
        const programCode = createElement("h1", "pr-code", profile.code || "");
        const primaryColor = resolvedMonitorProgramColor(profile);
        const primaryEntry = resultEntries().find((entry) => entry?.program === profile.code);

        programCode.style.setProperty("color", primaryColor, "important");
        programCode.style.setProperty("text-shadow", `0 0 10px ${primaryColor}, 0 0 24px ${primaryColor}, 0 6px 0 #2d1b69`, "important");
        mascotImage.src = resultImagePath(profile);
        mascotImage.alt = "Maskot program";
        mascot.append(mascotImage);
        card.append(
            createElement("p", "pr-badge", "Hasil terbuka"),
            createElement("p", "pr-personality", profile.personality_title || ""),
            programCode,
            createElement("p", "pr-program-name", profileName(profile, "Program")),
            mascot,
            createElement("p", "pr-participant", `Selamat, ${participantName()}!`),
            createElement("p", "pr-tagline", profile.tagline || ""),
            createElement("p", "pr-tagline", `Kecenderungan tampilan: ${displayPercentage(primaryEntry?.percentage)}`),
        );
        actions.append(createButton("Lihat detail", "pr-button--primary", () => renderDetail()));
        card.append(actions);
        reveal.append(card);
        mount.replaceChildren(reveal);
        reveal.focus();
    }

    function renderTieReveal() {
        const result = resultData();
        const reveal = screen("pr-reveal");
        const card = createElement("div", "pr-reveal-card");
        const mascot = createElement("div", "pr-mascot-orb");
        const mascotImage = createElement("img", "");
        const tieList = createElement("ul", "pr-tie-list");
        const actions = actionRow();
        const tiedPrograms = Array.isArray(result?.tied_programs) ? result.tied_programs : [];

        mascotImage.src = "/assets/mascots/mascot-all.png";
        mascotImage.alt = "Maskot SMK Match";
        mascot.append(mascotImage);

        tiedPrograms.forEach((programCode) => {
            const profile = profileFor(programCode);
            tieList.append(createElement("li", "", profileName(profile, String(programCode))));
        });

        card.append(
            createElement("p", "pr-badge", "Hasil terbuka"),
            createElement("p", "pr-personality", "KEKUATANMU SEIMBANG"),
            createElement("h1", "pr-code pr-code--tie", "HASILMU"),
            mascot,
            createElement("p", "pr-participant", `Hebat, ${participantName()}!`),
            createElement("p", "pr-tagline", "Lebih dari satu kecenderungan tampil sama kuat. Tidak ada satu program yang dipilih sebagai pemenang."),
            tieList,
        );
        actions.append(createButton("Lihat detail", "pr-button--primary", () => renderDetail()));
        card.append(actions);
        reveal.append(card);
        mount.replaceChildren(reveal);
        reveal.focus();
    }

    function renderProfileDetail(profile) {
        const fragment = document.createDocumentFragment();
        const about = createElement("section", "pr-panel");
        const superpower = createElement("section", "pr-panel pr-superpower");
        const skills = createElement("section", "pr-panel");
        const careers = createElement("section", "pr-panel");
        const programInfo = createElement("section", "pr-panel");
        const skillList = createElement("ul", "pr-chip-list");
        const careerList = createElement("ul", "pr-career-list");

        about.append(
            createElement("h2", "pr-section-title", "Tentang Kamu"),
            createElement("p", "pr-copy", typeof profile.description === "string" && profile.description.trim() !== ""
                ? profile.description
                : "Deskripsi program belum tersedia."),
        );
        superpower.append(
            createElement("h2", "pr-section-title", "Superpower"),
            createElement("p", "", profile.superpower || ""),
        );

        (Array.isArray(profile.skills) ? profile.skills : []).forEach((skill) => {
            skillList.append(createElement("li", "", String(skill)));
        });
        skills.append(createElement("h2", "pr-section-title", "Hal yang bisa kamu eksplor"), skillList);

        (Array.isArray(profile.careers) ? profile.careers : []).forEach((career) => {
            careerList.append(createElement("li", "", String(career)));
        });
        careers.append(createElement("h2", "pr-section-title", "Contoh arah karier"), careerList);

        programInfo.append(
            createElement("h2", "pr-section-title", "Mengenal program"),
            createElement("p", "pr-copy", "Gunakan hasil ini sebagai titik awal untuk mencari tahu kegiatan belajar dan karya yang bisa kamu eksplor bersama sekolah."),
        );

        fragment.append(about, superpower, skills, careers, programInfo);

        return fragment;
    }

    function renderTieDetails(content, result) {
        const infoPanel = createElement("section", "pr-panel");
        const tiedPrograms = Array.isArray(result.tied_programs) ? result.tied_programs : [];
        const grid = createElement("div", "pr-tie-profile-grid");

        infoPanel.append(
            createElement("h2", "pr-section-title", "Kekuatan yang sama kuat"),
            createElement("p", "pr-copy", "Kamu dapat mengeksplorasi beberapa arah sekaligus. Hasil setara ini tidak menetapkan satu pemenang."),
        );
        content.append(infoPanel);

        tiedPrograms.forEach((programCode) => {
            const profile = profileFor(programCode);

            if (!profile) {
                return;
            }

            const card = createElement("article", "pr-tie-profile");
            card.append(
                createElement("h3", "", profileName(profile, String(programCode))),
                createElement("p", "", profile.tagline || ""),
            );
            grid.append(card);
        });

        content.append(grid);
    }

    function renderDetail() {
        const result = resultData();

        if (!result) {
            renderError();
            return;
        }

        const isTie = result.is_tie === true;
        const profile = primaryProfile();
        const detail = screen("pr-detail");
        const header = createElement("header", `pr-detail-head${isTie ? " pr-detail-head--tie" : ""}`);
        const content = createElement("div", "");
        const actions = actionRow();

        if (isTie) {
            header.append(
                createElement("h1", "", "Hasil kecenderunganmu"),
                createElement("p", "", "Tidak ada program dominan yang dipilih."),
            );
        } else if (profile) {
            const mascot = createElement("img", "pr-mini-mascot");
            mascot.src = resultImagePath(profile);
            mascot.alt = "Maskot program";
            const text = createElement("div", "");
            text.append(
                createElement("h1", "", profileName(profile, "Program")),
                createElement("p", "", profile.personality_title || ""),
                createElement("p", "", participantName()),
            );
            header.append(mascot, text);
        } else {
            renderError();
            return;
        }

        content.append(renderRanking(result));

        if (isTie) {
            renderTieDetails(content, result);
        } else if (profile) {
            content.append(renderProfileDetail(profile));
        }

        actions.append(
            createButton("Bagikan hasil", "pr-button--primary", () => renderShare()),
            createButton("Selesai", "pr-button--lime", () => renderFinish()),
        );
        detail.append(header, content, actions);
        mount.replaceChildren(detail);
        detail.focus();
    }

    function quizUrl() {
        const path = presentation.quiz_path;

        return typeof path === "string" && /^\/play\/[A-Za-z0-9%._-]+$/.test(path)
            ? `${window.location.origin}${path}`
            : null;
    }

    function tiedProfiles() {
        const codes = resultData()?.tied_programs;

        return (Array.isArray(codes) ? codes : []).map((code) => profileFor(code)).filter(Boolean);
    }

    function shareText(profile, isTie) {
        const url = quizUrl();
        const names = isTie
            ? tiedProfiles().map((item) => item.code).join(" dan ")
            : profileName(profile, "Program");

        return `${isTie ? "Aku sama kuat di" : "Aku cocok di"} ${names} versi SMK Match! Kamu cocok di jurusan apa?${url ? ` Coba kuisnya: ${url}` : ""}`;
    }

    function copyWithFallback(value) {
        const textarea = document.createElement("textarea");
        textarea.value = value;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.append(textarea);
        textarea.select();
        textarea.setSelectionRange(0, textarea.value.length);
        const copied = document.execCommand("copy");
        textarea.remove();

        return copied;
    }

    async function copyLink(feedback) {
        const url = quizUrl();

        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                await navigator.clipboard.writeText(url);
            } else if (!copyWithFallback(url)) {
                throw new Error("copy_failed");
            }
            feedback.textContent = "Tautan kuis disalin. Tempel di bio, chat, atau stiker tautan Story.";
        } catch (_error) {
            feedback.textContent = `Tautan belum dapat disalin. Salin manual: ${url}`;
        }
    }

    function shareCardFilename(format) {
        const normalizedName = participantName().toLocaleLowerCase("id-ID")
            .normalize("NFKD")
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");

        return `hasil-smk-match-${normalizedName || "peserta"}-${format}.jpg`;
    }

    function colorValue(value, fallback) {
        return allowedColor.test(value || "") ? value : fallback;
    }

    function resolvedMonitorProgramColor(profile) {
        const candidate = typeof profile?.primary_color === "string" ? profile.primary_color.trim() : "";

        return colorValue(candidate, neutralTheme.primary_color);
    }

    function relativeLuminance(color) {
        const channels = [1, 3, 5].map((start) => {
            const value = Number.parseInt(color.slice(start, start + 2), 16) / 255;

            return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
        });

        return (0.2126 * channels[0]) + (0.7152 * channels[1]) + (0.0722 * channels[2]);
    }

    /** Returns whichever of ink or white has the higher contrast on the given colour. */
    function contrastTextColor(backgroundColor) {
        const background = relativeLuminance(colorValue(backgroundColor, neutralTheme.primary_color));
        const inkContrast = (background + 0.05) / (relativeLuminance(CARD_INK) + 0.05);
        const whiteContrast = 1.05 / (background + 0.05);

        return inkContrast >= whiteContrast ? CARD_INK : "#FFFFFF";
    }

    function roundedRect(context, x, y, width, height, radius) {
        const safeRadius = Math.min(radius, width / 2, height / 2);
        context.beginPath();
        context.moveTo(x + safeRadius, y);
        context.arcTo(x + width, y, x + width, y + height, safeRadius);
        context.arcTo(x + width, y + height, x, y + height, safeRadius);
        context.arcTo(x, y + height, x, y, safeRadius);
        context.arcTo(x, y, x + width, y, safeRadius);
        context.closePath();
    }

    function loadShareImage(source) {
        return new Promise((resolve, reject) => {
            const image = new Image();
            image.decoding = "async";
            image.onload = () => resolve(image);
            image.onerror = () => reject(new Error("share_image_unavailable"));
            image.src = source;
        });
    }

    function drawWrappedText(context, text, x, y, maxWidth, lineHeight, maxLines) {
        const words = String(text).split(/\s+/).filter(Boolean);
        const lines = [];
        let line = "";
        words.forEach((word) => {
            const candidate = line === "" ? word : `${line} ${word}`;
            if (context.measureText(candidate).width <= maxWidth || line === "") {
                line = candidate;
                return;
            }
            lines.push(line);
            line = word;
        });
        if (line !== "") {
            lines.push(line);
        }
        const visibleLines = lines.slice(0, maxLines);
        visibleLines.forEach((item, index) => context.fillText(item, x, y + (index * lineHeight)));
        return y + (visibleLines.length * lineHeight);
    }

    function canvasBlob(canvas) {
        return new Promise((resolve, reject) => {
            canvas.toBlob((blob) => {
                if (blob) {
                    resolve(blob);
                    return;
                }
                reject(new Error("jpeg_generation_failed"));
            }, "image/jpeg", 0.92);
        });
    }

    function setCardFont(context, size) {
        context.font = `400 ${size}px "Fredoka", sans-serif`;
    }

    /** Sets the largest font size up to maxSize that keeps the text on one line. */
    function fitCardFont(context, text, maxSize, minSize, maxWidth) {
        let size = maxSize;
        setCardFont(context, size);
        while (size > minSize && context.measureText(text).width > maxWidth) {
            size -= 2;
            setCardFont(context, size);
        }
    }

    function drawImageInto(context, image, y, height, mode) {
        const fit = mode === "cover" ? Math.max : Math.min;
        const scale = fit(CARD_WIDTH / image.naturalWidth, height / image.naturalHeight);
        const drawnWidth = image.naturalWidth * scale;
        const drawnHeight = image.naturalHeight * scale;
        context.drawImage(image, (CARD_WIDTH - drawnWidth) / 2, y + ((height - drawnHeight) / 2), drawnWidth, drawnHeight);
    }

    function drawCardScene(context, image, sceneHeight, stripeColors) {
        context.save();
        context.beginPath();
        context.moveTo(0, 0);
        context.lineTo(CARD_WIDTH, 0);
        context.lineTo(CARD_WIDTH, sceneHeight - 100);
        context.lineTo(0, sceneHeight);
        context.closePath();
        context.clip();

        if (stripeColors.length === 0) {
            drawImageInto(context, image, 0, sceneHeight, "cover");
        } else {
            const slant = 130;
            const stripeWidth = CARD_WIDTH / stripeColors.length;
            stripeColors.forEach((color, index) => {
                const left = index === 0 ? -slant : index * stripeWidth;
                context.fillStyle = color;
                context.beginPath();
                context.moveTo(left + slant, 0);
                context.lineTo(CARD_WIDTH + slant, 0);
                context.lineTo(CARD_WIDTH + slant, sceneHeight);
                context.lineTo(left - slant, sceneHeight);
                context.closePath();
                context.fill();
            });
            const top = sceneHeight * 0.12;
            drawImageInto(context, image, top, sceneHeight - top - 60, "contain");
        }
        context.restore();
    }

    function drawCardSticker(context, text, sceneHeight) {
        if (text === "") {
            return;
        }
        context.save();
        context.translate(64, sceneHeight - 14);
        context.rotate(-0.053);
        fitCardFont(context, text, 44, 26, 720);
        const width = context.measureText(text).width + 64;
        roundedRect(context, 0, -44, width, 88, 24);
        context.fillStyle = CARD_LIME;
        context.fill();
        context.lineWidth = 6;
        context.strokeStyle = CARD_INK;
        context.stroke();
        context.fillStyle = CARD_INK;
        context.fillText(text, 32, 16);
        context.restore();
    }

    function drawCardRanking(context, top) {
        const left = 64;
        const width = CARD_WIDTH - (left * 2);
        const rows = resultEntries().slice(0, 3);
        const rowHeight = 62;
        roundedRect(context, left, top, width, (rows.length * rowHeight) + 34, 32);
        context.fillStyle = CARD_INK;
        context.fill();

        rows.forEach((entry, index) => {
            const middle = top + 17 + (index * rowHeight) + (rowHeight / 2);
            const trackLeft = left + 200;
            const trackWidth = width - 200 - 170;
            const share = visualPercentage(entry?.percentage) / 100;
            fitCardFont(context, String(entry?.program ?? ""), 36, 20, 150);
            context.fillStyle = "#FFFFFF";
            context.fillText(String(entry?.program ?? ""), left + 34, middle + 13);
            roundedRect(context, trackLeft, middle - 14, trackWidth, 28, 14);
            context.fillStyle = "rgba(255, 255, 255, .18)";
            context.fill();
            if (share > 0) {
                roundedRect(context, trackLeft, middle - 14, Math.max(28, trackWidth * share), 28, 14);
                context.fillStyle = resolvedMonitorProgramColor(profileFor(entry?.program));
                context.fill();
            }
            fitCardFont(context, displayPercentage(entry?.percentage), 36, 20, 130);
            context.fillStyle = "#FFFFFF";
            context.textAlign = "right";
            context.fillText(displayPercentage(entry?.percentage), left + width - 30, middle + 13);
            context.textAlign = "left";
        });
    }

    async function createShareCardJpeg(profile, isTie, formatName) {
        const format = CARD_FORMATS[formatName];
        const profiles = isTie ? tiedProfiles() : [profile];
        const [image] = await Promise.all([
            loadShareImage(isTie ? "/assets/mascots/mascot-all.png" : shareImagePath(profile)),
            document.fonts?.load ? document.fonts.load('400 40px "Fredoka"').catch(() => []) : null,
        ]);
        const canvas = document.createElement("canvas");
        const context = canvas.getContext("2d");
        if (!context) {
            throw new Error("canvas_unavailable");
        }

        const primary = isTie ? CARD_CREAM : resolvedMonitorProgramColor(profile);
        const text = contrastTextColor(primary);
        const left = 64;
        const contentWidth = CARD_WIDTH - (left * 2);
        const scene = format.sceneHeight;
        canvas.width = CARD_WIDTH;
        canvas.height = format.height;
        context.fillStyle = primary;
        context.fillRect(0, 0, CARD_WIDTH, format.height);
        drawCardScene(context, image, scene, isTie ? profiles.map((item) => resolvedMonitorProgramColor(item)) : []);
        drawCardSticker(context, isTie ? "Kekuatanmu seimbang" : (profile.personality_title || ""), scene);

        const intro = `${participantName()} ${isTie ? "sama kuat di" : "cocok di"}`;
        fitCardFont(context, intro, 46, 26, contentWidth);
        context.fillStyle = text;
        context.fillText(intro, left, scene + 104);

        const leading = resultEntries()[0];
        const percentage = displayPercentage(leading?.percentage);
        setCardFont(context, 88);
        const percentageWidth = context.measureText(percentage).width + 64;
        roundedRect(context, CARD_WIDTH - left - percentageWidth, scene + 146, percentageWidth, 132, 34);
        context.fillStyle = CARD_INK;
        context.fill();
        context.fillStyle = "#FFFFFF";
        context.fillText(percentage, CARD_WIDTH - left - percentageWidth + 32, scene + 243);

        const code = profiles.map((item) => item.code || "").join(" + ");
        fitCardFont(context, code, 190, 60, contentWidth - percentageWidth - 40);
        context.lineJoin = "round";
        context.lineWidth = 22;
        context.strokeStyle = CARD_INK;
        context.strokeText(code, left + 8, scene + 280);
        let codeX = left + 8;
        profiles.forEach((item, index) => {
            const part = item.code || "";
            context.fillStyle = isTie ? resolvedMonitorProgramColor(item) : "#FFFFFF";
            context.fillText(part, codeX, scene + 280);
            codeX += context.measureText(part).width;
            if (index < profiles.length - 1) {
                context.fillStyle = "#FFFFFF";
                context.fillText(" + ", codeX, scene + 280);
                codeX += context.measureText(" + ").width;
            }
        });

        const programNames = profiles.map((item) => profileName(item, item.code)).join(" & ");
        setCardFont(context, isTie ? 38 : 46);
        context.fillStyle = text;
        drawWrappedText(context, programNames, left, scene + 356, contentWidth, isTie ? 46 : 54, 2);
        drawCardRanking(context, scene + 440);

        const footerTop = scene + 690;
        const url = quizUrl();
        context.fillStyle = CARD_LIME;
        context.fillRect(0, footerTop, CARD_WIDTH, format.height - footerTop);
        context.fillStyle = CARD_INK;
        fitCardFont(context, "Kamu cocok di jurusan apa?", 54, 40, contentWidth);
        context.fillText("Kamu cocok di jurusan apa?", left, footerTop + 66);
        const address = url ? url.replace(/^https?:\/\//, "") : "Temukan bersama SMK Match";
        fitCardFont(context, address, 34, 20, contentWidth);
        context.fillText(address, left, footerTop + 114);

        return canvasBlob(canvas);
    }

    function downloadBlob(blob, filename) {
        const anchor = document.createElement("a");
        const objectUrl = URL.createObjectURL(blob);
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.append(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    }

    function saveShareCard(card, feedback) {
        downloadBlob(card.blob, card.file.name);
        feedback.textContent = "Gambar disimpan. Unggah dari galeri ke media sosialmu.";
    }

    function canShareFile(file) {
        return window.isSecureContext === true
            && typeof navigator.share === "function"
            && typeof navigator.canShare === "function"
            && navigator.canShare({ files: [file] });
    }

    // The card already exists when this runs: browsers reject sharing that starts long after the tap.
    async function shareResult(card, text, feedback) {
        try {
            await navigator.share({ files: [card.file], title: "Hasil SMK Match", text });
            feedback.textContent = "Hasil sudah dibagikan.";
        } catch (error) {
            feedback.textContent = error?.name === "AbortError"
                ? "Berbagi dibatalkan."
                : "Hasil belum dapat dibagikan. Simpan gambar, lalu unggah dari galeri.";
        }
    }

    function whatsAppLink(text) {
        const link = createElement("a", "pr-button pr-button--whatsapp", "Kirim ke WhatsApp");
        link.href = `https://wa.me/?text=${encodeURIComponent(text)}`;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        return link;
    }

    function renderShare() {
        const result = resultData();
        const isTie = result?.is_tie === true;
        const profile = primaryProfile();

        if (!result || (isTie ? tiedProfiles().length === 0 : !profile)) {
            renderError();
            return;
        }

        const share = screen("pr-share");
        const formats = createElement("div", "pr-share-formats");
        const preview = createElement("div", "pr-share-preview");
        const previewImage = createElement("img", "");
        const actions = actionRow();
        const feedback = createElement("p", "pr-share-feedback");
        const text = shareText(profile, isTie);
        const cards = new Map();
        const formatButtons = new Map();
        let selected = "story";

        feedback.setAttribute("role", "status");
        feedback.setAttribute("aria-live", "polite");
        formats.setAttribute("role", "group");
        formats.setAttribute("aria-label", "Ukuran gambar");
        preview.style.setProperty("--share-color", resolvedMonitorProgramColor(isTie ? null : profile));
        previewImage.alt = `Kartu hasil ${participantName()}`;
        preview.append(previewImage);

        function cardFor(format) {
            if (!cards.has(format)) {
                cards.set(format, createShareCardJpeg(profile, isTie, format).then((blob) => ({
                    blob,
                    file: new File([blob], shareCardFilename(format), { type: "image/jpeg" }),
                    url: URL.createObjectURL(blob),
                })));
            }

            return cards.get(format);
        }

        function renderActions(card) {
            const shareable = card !== null && canShareFile(card.file);
            const buttons = [];
            if (shareable) {
                buttons.push(createButton("Bagikan ke media sosial", "pr-button--primary", () => shareResult(card, text, feedback)));
            }
            buttons.push(
                createButton("Simpan gambar", shareable ? "pr-button--outline" : "pr-button--primary", () => saveShareCard(card, feedback), card === null),
                whatsAppLink(text),
            );
            if (quizUrl()) {
                buttons.push(createButton("Salin tautan kuis", "pr-button--outline", () => copyLink(feedback)));
            }
            actions.replaceChildren(...buttons);
        }

        async function selectFormat(format) {
            selected = format;
            formatButtons.forEach((button, name) => button.setAttribute("aria-pressed", String(name === format)));
            preview.dataset.format = format;
            preview.classList.add("is-loading");
            feedback.textContent = "";
            renderActions(null);

            try {
                const card = await cardFor(format);
                if (selected !== format || !share.isConnected) {
                    return;
                }
                previewImage.src = card.url;
                preview.classList.remove("is-loading");
                renderActions(card);
            } catch (_error) {
                cards.delete(format);
                if (selected === format) {
                    feedback.textContent = "Gambar belum dapat dibuat. Periksa koneksi, lalu pilih ukuran lagi.";
                }
            }
        }

        Object.entries(CARD_FORMATS).forEach(([name, format]) => {
            const button = createElement("button", "pr-share-format", format.label);
            button.type = "button";
            button.addEventListener("click", () => selectFormat(name));
            formatButtons.set(name, button);
            formats.append(button);
        });

        share.append(
            createElement("h1", "pr-share-title", "Bagikan hasilmu"),
            formats,
            preview,
            actions,
            feedback,
            createButton("Selesai", "pr-button--lime", () => {
                cards.forEach((pending) => pending.then((card) => URL.revokeObjectURL(card.url)).catch(() => {}));
                renderFinish();
            }),
        );
        mount.replaceChildren(share);
        share.focus();
        selectFormat(selected);
    }

    function renderFinish() {
        const finish = screen("pr-finish");
        const card = createElement("div", "pr-finish-card");
        const mascot = createElement("img", "");
        const actions = actionRow();
        const result = resultData();
        const profile = primaryProfile();

        mascot.src = result?.is_tie === true ? "/assets/mascots/mascot-all.png" : resultImagePath(profile);
        mascot.alt = result?.is_tie === true ? "Maskot SMK Match" : "Maskot program";
        actions.append(
            createButton("Kenali Jurusan Lebih Dalam", "pr-button--primary", () => renderDetail()),
            createButton("Bagikan Hasil Lagi", "pr-button--outline", () => renderShare()),
        );
        card.append(
            createElement("p", "pr-badge", "100% selesai"),
            createElement("div", "pr-medal", "🏆"),
            createElement("h1", "pr-finish-title", "Mission Complete"),
            mascot,
            createElement("p", "", `Terima kasih, ${participantName()}!`),
            createElement("p", "", "Terima kasih sudah menjelajahi kecenderunganmu bersama SMK Match."),
            actions,
        );
        finish.append(card);
        mount.replaceChildren(finish);
        finish.focus();
    }

    function renderError() {
        const error = screen("pr-error");
        const card = createElement("div", "pr-error-card");
        const message = presentation.error?.message;
        const actions = actionRow();

        card.append(
            createElement("p", "pr-badge", "Hasil belum siap"),
            createElement("h1", "", "Belum bisa menampilkan hasil"),
            createElement("p", "pr-error-copy", typeof message === "string" ? message : "Silakan coba lagi nanti."),
        );
        actions.append(createButton("Kembali ke hasil", "pr-button--lime", () => renderReveal()));
        card.append(actions);
        error.append(card);
        mount.replaceChildren(error);
        error.focus();
    }

    function renderReveal() {
        const result = resultData();

        if (presentation.status !== "success" || !result) {
            renderError();
            return;
        }

        applyTheme(result.is_tie === true ? neutralTheme : primaryProfile());

        if (result.is_tie === true) {
            renderTieReveal();
            return;
        }

        renderNormalReveal();
    }

    renderReveal();
})();
