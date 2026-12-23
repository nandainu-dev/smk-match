<?php
$participantQuizCssVersion = filemtime(SMK_MATCH_ROOT . '/public/assets/css/participant-quiz.css') ?: 1;
$participantQuizJsVersion = filemtime(SMK_MATCH_ROOT . '/public/assets/js/participant-quiz.js') ?: 1;
?>
<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#2d176f">
    <title><?= $appName ?></title>
<?php if (isset($socialBaseUrl, $socialUrl)): ?>
    <meta name="description" content="Jawab kuis singkat dan temukan jurusan SMK yang cocok buat kamu.">
    <meta property="og:type" content="website">
    <meta property="og:title" content="Jurusan apa yang cocok buat kamu?">
    <meta property="og:description" content="Jawab kuis singkat dan temukan jurusan SMK yang cocok buat kamu.">
    <meta property="og:url" content="<?= htmlspecialchars($socialUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?>">
    <meta property="og:image" content="<?= htmlspecialchars($socialBaseUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') ?>/assets/social/quiz-preview.jpg">
    <meta property="og:image:width" content="1200">
    <meta property="og:image:height" content="630">
    <meta name="twitter:card" content="summary_large_image">
<?php endif; ?>
    <link rel="stylesheet" href="/assets/css/participant-quiz.css?v=<?= (int) $participantQuizCssVersion ?>">
</head>
<body class="participant-page">
<?= $content ?>
<script src="/assets/js/participant-quiz.js?v=<?= (int) $participantQuizJsVersion ?>" defer></script>
</body>
</html>
