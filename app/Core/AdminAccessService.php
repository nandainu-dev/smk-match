<?php
declare(strict_types=1);

namespace App\Core;

final class AdminAccessService
{
    /** Hash of a discarded random value, used only to equalize response time. */
    private const DUMMY_HASH = '$2y$10$tITxNLQobg/ofi8Q9t2amebV2Xl/rRi/fc6TNur8K7mpF4E1WuGii';

    public function __construct(private readonly AdminRepository $admins)
    {
    }

    /**
     * @return array{admin_id: int, school_id: int}|null
     */
    public function authenticate(string $email, string $password): ?array
    {
        if ($password === '') {
            return null;
        }

        $credentials = $this->admins->findActiveCredentialsByNormalizedEmail($email);
        if ($credentials === []) {
            password_verify($password, self::DUMMY_HASH);

            return null;
        }

        $matches = [];
        foreach ($credentials as $credential) {
            if (password_verify($password, $credential['password_hash'])) {
                $matches[] = $credential;
            }
        }

        if (count($matches) !== 1) {
            return null;
        }

        return [
            'admin_id' => $matches[0]['id'],
            'school_id' => $matches[0]['school_id'],
        ];
    }
}
