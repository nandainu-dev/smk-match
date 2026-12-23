<?php
$monitorCssVersion = filemtime(SMK_MATCH_ROOT . '/public/assets/css/monitor.css') ?: 1;
$monitorJsVersion = filemtime(SMK_MATCH_ROOT . '/public/assets/js/monitor-shell.js') ?: 1;
?>
<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="theme-color" content="#25135d">
    <title><?= $appName ?> — Monitor</title>
    <link rel="stylesheet" href="/assets/css/monitor.css?v=<?= (int) $monitorCssVersion ?>">
    <script src="/assets/js/vendor/qrcode-generator.js" defer></script>
    <script src="/assets/js/monitor-shell.js?v=<?= (int) $monitorJsVersion ?>" defer></script>
</head>
<body class="monitor-page">
<?= $content ?>
</body>
</html>
