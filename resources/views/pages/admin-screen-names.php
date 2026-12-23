<?php
declare(strict_types=1);

use App\Core\MonitorSnapshot;
use App\Core\ParticipantNameFilter;

$escape = static fn (string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

ob_start();
?>
<main class="admin-shell">
    <header class="admin-page-header">
        <div><h1>Nama di layar</h1><p>Sembunyikan nama yang tidak pantas. Di monitor, nama itu berubah menjadi "Peserta" dalam beberapa detik, dan hasilnya tetap dihitung.</p></div>
    </header>
    <section class="admin-card" id="screen-names" aria-live="polite">
        <?php if ($participants === []): ?>
            <p>Belum ada peserta di batch yang sedang berjalan.</p>
        <?php else: ?>
            <ul class="admin-screen-names">
                <?php foreach ($participants as $participant): ?>
                    <?php
                    $isFiltered = ParticipantNameFilter::isOffensive($participant['full_name']);
                    $isHidden = $participant['is_hidden'] || $isFiltered;
                    $details = array_filter([$participant['origin_school'], $participant['class_name']], static fn (?string $value): bool => $value !== null && trim($value) !== '');
                    ?>
                    <li class="<?= $isHidden ? 'is-hidden' : '' ?>">
                        <div>
                            <strong><?= $escape($participant['full_name']) ?></strong>
                            <span>Di layar: <?= $escape($isHidden ? 'Peserta' : MonitorSnapshot::publicName($participant['full_name'])) ?><?= $participant['is_completed'] ? '' : ' (masih mengerjakan)' ?></span>
                            <?php if ($details !== []): ?><span><?= $escape(implode(', ', $details)) ?></span><?php endif; ?>
                        </div>
                        <?php if ($isFiltered): ?>
                            <span class="admin-status admin-status--discarded">Disaring otomatis</span>
                        <?php else: ?>
                            <form method="post" action="/admin/screen-names/<?= (int) $participant['participant_id'] ?>">
                                <input type="hidden" name="csrf_token" value="<?= $csrfToken ?>">
                                <input type="hidden" name="hidden" value="<?= $participant['is_hidden'] ? '0' : '1' ?>">
                                <button class="admin-button <?= $participant['is_hidden'] ? 'admin-button--quiet' : 'admin-button--danger' ?>" type="submit" aria-label="<?= $participant['is_hidden'] ? 'Tampilkan' : 'Sembunyikan' ?> nama <?= $escape($participant['full_name']) ?>"><?= $participant['is_hidden'] ? 'Tampilkan' : 'Sembunyikan' ?></button>
                            </form>
                        <?php endif; ?>
                    </li>
                <?php endforeach; ?>
            </ul>
        <?php endif; ?>
    </section>
</main>
<?php
$content = (string) ob_get_clean();
$adminActiveNav = 'screen-names';
require SMK_MATCH_ROOT . '/resources/views/layouts/admin.php';
