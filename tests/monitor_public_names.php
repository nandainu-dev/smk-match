<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\MonitorSnapshot;

$publicName = new ReflectionMethod(MonitorSnapshot::class, 'publicName');
foreach ([
    'Anggita Pratiwi' => 'Anggita P.',
    'Anggita Putri Pratiwi' => 'Anggita P.',
    '  anggita   pratiwi ' => 'anggita P.',
    'Budi' => 'Budi',
    'M. Rizky Pratama' => 'M. Rizky P.',
    'M Rizky' => 'M Rizky',
    'Al Fatih Ramadhan' => 'Al Fatih R.',
    "Siti 'Aisyah" => 'Siti A.',
    'Élodie Ésta' => 'Élodie É.',
    'Budi 08123456789' => 'Budi',
    '   ' => 'Peserta',
    "\xff\xfe" => 'Peserta',
] as $fullName => $expected) {
    $actual = $publicName->invoke(null, (string) $fullName);
    if ($actual !== $expected) {
        throw new RuntimeException("Public monitor name is wrong: expected {$expected}, got {$actual}.");
    }
}

echo "Monitor public name tests passed.\n";
