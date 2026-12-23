<?php
declare(strict_types=1);

namespace App\Core;

use RuntimeException;

/**
 * File-backed limiter for admin login attempts.
 *
 * Every attempt is recorded before the password is checked, so parallel
 * requests cannot exceed the limit. File names are hashes; no email or IP
 * address is written to disk.
 */
final class AdminLoginThrottle
{
    public const ACCOUNT_LIMIT = 5;
    public const ADDRESS_LIMIT = 30;
    public const WINDOW_SECONDS = 900;

    /** @var \Closure(): int */
    private readonly \Closure $clock;

    /** @param (\Closure(): int)|null $clock */
    public function __construct(private readonly string $directory, ?\Closure $clock = null)
    {
        $this->clock = $clock ?? static fn (): int => time();
    }

    /** Records an attempt. Returns 0 when allowed, otherwise the seconds left to wait. */
    public function reserve(string $email, string $remoteAddress): int
    {
        return $this->locked(function () use ($email, $remoteAddress): int {
            $now = ($this->clock)();
            $this->removeStaleFiles($now);

            $states = [];
            $retryAfter = 0;
            foreach ($this->limits($email, $remoteAddress) as $path => $limit) {
                $states[$path] = $this->read($path, $now);
                $retryAfter = max($retryAfter, $states[$path]['blocked_until'] - $now);
            }
            if ($retryAfter > 0) {
                return $retryAfter;
            }

            foreach ($this->limits($email, $remoteAddress) as $path => $limit) {
                $state = $states[$path];
                $state['attempts'][] = $now;
                if (count($state['attempts']) >= $limit) {
                    $state['blocked_until'] = $now + self::WINDOW_SECONDS;
                }
                $this->write($path, $state);
            }

            return 0;
        });
    }

    /** Clears the account counter and takes back this login's own address attempt. */
    public function succeed(string $email, string $remoteAddress): void
    {
        $this->locked(function () use ($email, $remoteAddress): int {
            [$accountPath, $addressPath] = array_keys($this->limits($email, $remoteAddress));
            if (is_file($accountPath) && !unlink($accountPath)) {
                throw new RuntimeException('Admin login throttle state could not be cleared.');
            }

            $state = $this->read($addressPath, ($this->clock)());
            array_pop($state['attempts']);
            if (count($state['attempts']) < self::ADDRESS_LIMIT) {
                $state['blocked_until'] = 0;
            }
            $this->write($addressPath, $state);

            return 0;
        });
    }

    /** @return array<string, int> State file path => attempt limit; the account entry comes first. */
    private function limits(string $email, string $remoteAddress): array
    {
        $address = $this->normalizeAddress($remoteAddress);
        $account = strtolower(trim($email));

        return [
            $this->path("account\0" . $account . "\0" . $address) => self::ACCOUNT_LIMIT,
            $this->path("address\0" . $address) => self::ADDRESS_LIMIT,
        ];
    }

    /** IPv6 clients usually control a whole /64, so it counts as one address. */
    private function normalizeAddress(string $remoteAddress): string
    {
        $packed = @inet_pton($remoteAddress);
        if ($packed === false) {
            return 'unknown';
        }
        if (strlen($packed) === 16) {
            $mappedPrefix = str_repeat("\0", 10) . "\xff\xff";
            $packed = str_starts_with($packed, $mappedPrefix) ? substr($packed, 12) : substr($packed, 0, 8);
        }

        return bin2hex($packed);
    }

    private function path(string $key): string
    {
        return $this->directory . DIRECTORY_SEPARATOR . hash('sha256', $key) . '.json';
    }

    /** @return array{attempts: list<int>, blocked_until: int} */
    private function read(string $path, int $now): array
    {
        if (!is_file($path)) {
            return ['attempts' => [], 'blocked_until' => 0];
        }

        $contents = file_get_contents($path);
        $state = $contents === false ? null : json_decode($contents, true);
        if (!is_array($state) || !is_array($state['attempts'] ?? null) || !is_int($state['blocked_until'] ?? null)) {
            throw new RuntimeException('Admin login throttle state is invalid.');
        }

        return [
            'attempts' => array_values(array_filter(
                $state['attempts'],
                static fn (mixed $attempt): bool => is_int($attempt) && $attempt > $now - self::WINDOW_SECONDS,
            )),
            'blocked_until' => $state['blocked_until'],
        ];
    }

    /** @param array{attempts: list<int>, blocked_until: int} $state */
    private function write(string $path, array $state): void
    {
        // Replace atomically so an interrupted write cannot leave invalid state.
        $temporaryPath = $path . '.tmp';
        $contents = json_encode($state, JSON_THROW_ON_ERROR);
        if (file_put_contents($temporaryPath, $contents) !== strlen($contents) || !rename($temporaryPath, $path)) {
            throw new RuntimeException('Admin login throttle state could not be written.');
        }
    }

    private function removeStaleFiles(int $now): void
    {
        if (random_int(1, 50) !== 1) {
            return;
        }

        foreach (glob($this->directory . DIRECTORY_SEPARATOR . '*.json') ?: [] as $path) {
            $modifiedAt = filemtime($path);
            if ($modifiedAt !== false && $modifiedAt < $now - 2 * self::WINDOW_SECONDS) {
                @unlink($path);
            }
        }
    }

    /** @param \Closure(): int $operation */
    private function locked(\Closure $operation): int
    {
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0700, true) && !is_dir($this->directory)) {
            throw new RuntimeException('Admin login throttle directory could not be created.');
        }

        $lock = @fopen($this->directory . DIRECTORY_SEPARATOR . 'throttle.lock', 'c');
        if ($lock === false) {
            throw new RuntimeException('Admin login throttle lock could not be opened.');
        }

        try {
            if (!flock($lock, LOCK_EX)) {
                throw new RuntimeException('Admin login throttle lock could not be acquired.');
            }

            return $operation();
        } finally {
            fclose($lock);
        }
    }
}
