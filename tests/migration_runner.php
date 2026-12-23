<?php
declare(strict_types=1);

const MIGRATION_RUNNER_TEST_DATABASE = 'smk_match_migration_runner_test';

function migrationRunnerAssert(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

/** @return array{status: int, output: list<string>} */
function runMigrations(): array
{
    $output = [];
    $status = 1;
    exec(escapeshellarg(PHP_BINARY) . ' ' . escapeshellarg(dirname(__DIR__) . '/database/migrate.php') . ' 2>&1', $output, $status);

    return ['status' => $status, 'output' => $output];
}

$host = getenv('DB_HOST');
$port = getenv('DB_PORT');
$databaseName = getenv('DB_DATABASE');
$username = getenv('DB_USERNAME');
$password = getenv('DB_PASSWORD');
migrationRunnerAssert($host === '127.0.0.1' && $port === '3306' && $databaseName === MIGRATION_RUNNER_TEST_DATABASE, 'Unsafe test database configuration.');
migrationRunnerAssert(is_string($username) && $username !== '' && is_string($password), 'Local database credentials are required.');

$admin = null;
try {
    $admin = new PDO('mysql:host=127.0.0.1;port=3306;charset=utf8mb4', $username, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $admin->exec('DROP DATABASE IF EXISTS ' . MIGRATION_RUNNER_TEST_DATABASE);
    $admin->exec('CREATE DATABASE ' . MIGRATION_RUNNER_TEST_DATABASE . ' CHARACTER SET utf8mb4');

    $expected = array_map('basename', glob(dirname(__DIR__) . '/database/migrations/*.sql') ?: []);
    $first = runMigrations();
    migrationRunnerAssert($first['status'] === 0, 'Migration runner failed: ' . implode(' ', $first['output']));
    $applied = $admin->query('SELECT migration FROM ' . MIGRATION_RUNNER_TEST_DATABASE . '.migrations ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    migrationRunnerAssert($expected !== [] && $applied === $expected, 'Migration runner did not record every migration in order.');

    $second = runMigrations();
    migrationRunnerAssert($second['status'] === 0 && $second['output'] === [], 'Migration runner repeated applied migrations.');

    // The last migration is already in the schema, so running it again must fail and stay unrecorded.
    $last = $expected[count($expected) - 1];
    $admin->prepare('DELETE FROM ' . MIGRATION_RUNNER_TEST_DATABASE . '.migrations WHERE migration = :migration')->execute(['migration' => $last]);
    $failed = runMigrations();
    $recorded = (int) $admin->query('SELECT COUNT(*) FROM ' . MIGRATION_RUNNER_TEST_DATABASE . '.migrations')->fetchColumn();
    migrationRunnerAssert(
        $failed['status'] !== 0
            && str_contains(implode("\n", $failed['output']), 'Migration ' . $last . ' failed')
            && $recorded === count($expected) - 1,
        'Failed migration was recorded or not reported.',
    );

    echo "Migration runner tests passed.\n";
} finally {
    if ($admin instanceof PDO) {
        $admin->exec('DROP DATABASE IF EXISTS ' . MIGRATION_RUNNER_TEST_DATABASE);
    }
}
