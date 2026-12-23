<?php
declare(strict_types=1);

ob_start();
?>
<main
    id="monitor-shell"
    class="monitor-shell"
    data-monitor-alias="<?= $monitorAlias ?>"
    data-monitor-qr-target="<?= $smartQrTarget ?>"
>
    <section class="monitor-stage" aria-label="Slide monitor">
        <div class="monitor-slides">
            <section class="monitor-slide monitor-slide--overview is-active" data-monitor-slide="overview" aria-labelledby="monitor-overview-title">
                <header class="monitor-overview-heading">
                    <h1 id="monitor-overview-title">Jurusan apa yang cocok buat kamu?</h1>
                    <p class="monitor-participant-counter"><strong data-monitor-completed-count>—</strong> peserta sudah bermain</p>
                </header>
                <section class="monitor-live-progress" aria-labelledby="monitor-live-progress-title">
                    <h2 id="monitor-live-progress-title">Persentase jurusan terfavorit</h2>
                    <div class="monitor-program-roster" data-monitor-program-roster></div>
                </section>
            </section>

            <?php foreach ([1, 2, 3] as $number): ?>
            <section class="monitor-slide monitor-slide--program" data-monitor-slide="program-<?= $number ?>" data-monitor-program-slot="<?= $number - 1 ?>" aria-labelledby="monitor-program-<?= $number ?>-title" hidden>
                <div class="monitor-program-scene">
                    <div class="monitor-program-image-frame"><img class="monitor-hero" data-program-monitor-image alt="" hidden><span data-program-image-empty>Gambar monitor belum tersedia.</span></div>
                </div>
                <div class="monitor-program-badge">
                    <p class="monitor-program-personality" data-program-personality hidden></p>
                    <dl class="monitor-program-summary" data-program-summary>
                        <div><dt>peserta cocok di sini</dt><dd data-program-dominant-count>—</dd></div>
                        <div><dt>rata-rata kecocokan</dt><dd data-program-average-percentage>—</dd></div>
                    </dl>
                </div>
                <div class="monitor-slide__copy">
                    <div class="monitor-program-name-card">
                        <p class="monitor-program-code" data-program-title>PROGRAM</p>
                        <h2 id="monitor-program-<?= $number ?>-title" data-program-name>Program <?= $number ?></h2>
                    </div>
                    <p class="monitor-program-description" data-program-description></p>
                    <h3>Yang akan kamu kuasai</h3>
                    <ul class="monitor-chip-list" data-program-skills></ul>
                    <h3>Kamu bisa jadi</h3>
                    <ul class="monitor-chip-list monitor-chip-list--careers" data-program-careers></ul>
                    <p class="monitor-unavailable" data-program-unavailable hidden>Program ini tidak tersedia pada versi kuis aktif.</p>
                </div>
            </section>
            <?php endforeach; ?>
        </div>

        <footer class="monitor-footer" data-monitor-footer>
            <?php if ($footerLogoPath !== null): ?>
                <img src="<?= $footerLogoPath ?>" alt="Logo sekolah">
            <?php else: ?>
                <span class="monitor-footer__mark" aria-hidden="true">✦</span>
            <?php endif; ?>
            <p><?= $footerText ?? 'SMK MATCH • Student Potential Exploration' ?></p>
        </footer>
        <button class="monitor-fullscreen" type="button" data-monitor-fullscreen hidden>Layar penuh</button>
    </section>

    <aside class="monitor-sidebar" aria-label="Panel monitor">
        <section class="monitor-qr" aria-labelledby="monitor-qr-title">
            <h2 id="monitor-qr-title">Scan, lalu temukan jurusanmu!</h2>
            <div class="monitor-qr-code" data-monitor-qr-code role="img" aria-label="QR untuk membuka kuis"></div>
            <?php if (!$smartQrAvailable): ?><p>QR belum dibuat oleh admin.</p><?php endif; ?>
        </section>

        <section class="monitor-activity" aria-labelledby="monitor-activity-title">
            <header class="monitor-activity__heading">
                <h2 id="monitor-activity-title">Live result</h2>
                <p class="monitor-shell-status" role="status">Menyambungkan…</p>
            </header>
            <ol class="monitor-activity-list"></ol>
        </section>
    </aside>
</main>
<?php
$content = (string) ob_get_clean();
require SMK_MATCH_ROOT . '/resources/views/layouts/monitor.php';
