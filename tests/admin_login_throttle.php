<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\AdminLoginThrottle;

function throttleAssert(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

$directory = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'smk-match-throttle-' . bin2hex(random_bytes(8));
$now = time();
$clock = static function () use (&$now): int {
    return $now;
};

try {
    $throttle = new AdminLoginThrottle($directory, $clock);

    for ($attempt = 1; $attempt <= 5; $attempt++) {
        throttleAssert($throttle->reserve('a@example.test', '192.0.2.1') === 0, 'Attempt was blocked too early.');
        $now += 60;
    }
    throttleAssert($throttle->reserve(' A@Example.Test ', '192.0.2.1') === 840, 'Sixth attempt was not blocked for the full period.');
    throttleAssert($throttle->reserve('a@example.test', '::ffff:192.0.2.1') === 840, 'IPv4-mapped address bypassed the limit.');
    throttleAssert($throttle->reserve('a@example.test', '192.0.2.2') === 0, 'Another address was blocked.');
    throttleAssert($throttle->reserve('b@example.test', '192.0.2.1') === 0, 'Another account was blocked.');
    $now += 839;
    throttleAssert($throttle->reserve('a@example.test', '192.0.2.1') === 1, 'Block ended early.');
    $now += 1;
    throttleAssert($throttle->reserve('a@example.test', '192.0.2.1') === 0, 'Block did not end.');

    for ($attempt = 1; $attempt <= 12; $attempt++) {
        throttleAssert($throttle->reserve('c@example.test', '192.0.2.3') === 0, 'Successful logins were counted as failures.');
        $throttle->succeed('c@example.test', '192.0.2.3');
    }

    for ($attempt = 1; $attempt <= 30; $attempt++) {
        throttleAssert($throttle->reserve("user{$attempt}@example.test", '192.0.2.4') === 0, 'Address limit was too strict.');
    }
    throttleAssert($throttle->reserve('new@example.test', '192.0.2.4') === 900, 'Address limit was not enforced.');

    for ($attempt = 1; $attempt <= 5; $attempt++) {
        $throttle->reserve('d@example.test', '2001:db8:1:2::' . $attempt);
    }
    throttleAssert($throttle->reserve('d@example.test', '2001:db8:1:2:ffff::1') === 900, 'IPv6 rotation inside a /64 bypassed the limit.');
    throttleAssert($throttle->reserve('d@example.test', '2001:db8:1:3::1') === 0, 'Another IPv6 network was blocked.');

    foreach (glob($directory . DIRECTORY_SEPARATOR . '*') ?: [] as $file) {
        throttleAssert(!str_contains(basename($file) . file_get_contents($file), '192.0.2') && !str_contains((string) file_get_contents($file), 'example'), 'State exposed an email or address.');
    }
} finally {
    foreach (glob($directory . DIRECTORY_SEPARATOR . '*') ?: [] as $file) {
        unlink($file);
    }
    if (is_dir($directory)) {
        rmdir($directory);
    }
}

echo "Admin login throttle tests passed.\n";
