<?php
declare(strict_types=1);

require dirname(__DIR__) . '/app/bootstrap.php';

use App\Core\MonitorSnapshot;
use App\Core\ParticipantNameFilter;

function nameFilterAssert(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

foreach ([
    'kontol', 'Kontol Besar', 'K0nt0l', 'k.o.n.t.o.l', 'k o n t o l', 'kon tol', 'KONTOOOL', 'qontol', 'Budi Kontol',
    'anjing', '4nj1ng', 'Anjiiing', 'a n j i n g', 'anj ing', 'si anjinggg', 'memek', 'm3m3k', 'me-mek', 'memeq', 'mèmek',
    'asu', 'Asu Kamu', 'a s u', 'b4bi', 'babi', 'mmk', 'kntl', 'ngentot', 'NGENTOD', 'bangsat', 'goblokk', 'tolol', 'jancuk',
    'babimu', 'asuasu', 'Asumu', 'kontil', 'jiancuk', 'Telaso', 'puki mai', 'Belegug', 'jncok', 'Rudi Homo', 'Bodoh', 'oon', 'boobs',
    'Budi Gila', 'Sex', 'S3xy', 'xxx', 'pocong', 'Pantat', 'bitch', 'a$$hole', 'bullsh1t', 'Lonte Cantik', 'colmek', 'B0k3p',
    'pukimak', 'tai', 'penis', 'fuck you', 'f u c k', 'Adolf Hitler', 'Peler', 'perek',
] as $name) {
    nameFilterAssert(ParticipantNameFilter::isOffensive((string) $name), "Rude name was accepted: {$name}");
    nameFilterAssert(MonitorSnapshot::publicName((string) $name) === 'Peserta', "Rude name reached the monitor: {$name}");
}

foreach ([
    'Anggita Putri Pratiwi', 'M. Rizky Pratama', 'Muhammad Al-Fatih', "Siti 'Aisyah", 'Nur’aini', 'Asuna', 'Yanus', 'Danus Saputra',
    'Babirin', 'Bancin Simbolon', 'Dicky Kurniawan', 'Taini', 'Taufik', 'Imem Eka', 'Colin', 'Sekar Seksiana', 'Assyifa', 'As Syifa',
    'Hakim Akbar', 'M.K. Rizal', 'M K Rizal', 'Setanto', 'Titin Suhartini', 'Puspita', 'Analisa', 'Iblal', 'Sutai', 'Wati',
    'Kontesa', 'Tolentino', 'Lontara', 'Pelangi', 'Penny', 'Bagas Kara', 'Cokorda Bagus', 'Dewi Anjani', 'Anjar', 'Bejo', 'Élodie Ésta',
    'Meki Nawipa', 'Tahi Bonar', 'Bujang', 'Bob Sadino', 'Bobby', 'Mek Din', 'Zakaria', 'Edi', 'Susi', 'Susanto', 'Sundari', 'Sundalangi',
    'Cuk Nyak', 'Dick Doank', 'Judi Astuti', 'Mani', 'Tete', 'Isis', 'Aseng', 'Sialagan', 'Pasaribu', 'Sinaga', 'Hutabarat', 'Simanjuntak',
    'Situmorang', 'Panjaitan', 'Nainggolan', 'Ketut Suardana', 'Wayan', 'Kadek', 'Komang', 'Ujang', 'Asep Sunandar', 'Cecep', 'Neneng', 'Euis',
    'Dadang', 'Tatang', 'Entin', 'Entis Sutisna', 'Enting', 'Kokom', 'Iis', 'Eneng', 'Slamet', 'Sutrisno', 'Paijo', 'Tukiyem', 'Ngadiman',
    'Ngatmin', 'Kunto Aji', 'Kuncoro', 'Konteng', 'Daeng Sutigna', 'Andi Mappanyukki', 'Baso', 'Besse', 'La Ode', 'Teuku Umar', 'Cut Nyak Dien',
    'Butet', 'Ucok', 'Tigor', 'Poltak', 'Sahat', 'Marpaung', 'Purba', 'Sitanggang', 'Setiawan', 'Setiadi', 'Satria', 'Gilar', 'Homaidi', 'Maulana',
    'Mahoni', 'Gayatri', 'Gayus', 'Lesti', 'Nadia', 'Nudia', 'Raperti', 'Sukma', 'Suci', 'Titis', 'Asyifa', 'Ashabul Kahfi', 'Fatkhur', 'Pipit',
    'Bijaksana', 'Anjasmara', 'Anjelina', 'Bangun', 'Bagja', 'Kirana', 'Sexton', 'Zahra Aulia', 'Nur Hidayah', 'Abdul Aziz', 'Fikri',
    'Asti Susanti', 'Perekat Bangsa', 'Itilia', 'Gilang', 'Ngatini', 'Jembar', 'I Gede', 'Putu Ayu', 'Monica', 'Sangeeta', 'Nazila',
] as $name) {
    nameFilterAssert(!ParticipantNameFilter::isOffensive($name), "Real name was blocked: {$name}");
    nameFilterAssert(ParticipantNameFilter::isWellFormed($name), "Real name was called malformed: {$name}");
}

foreach (['', '  ', 'A', 'Budi 123', 'Budi 🖕', 'www.situs.com/x', '08123456789', 'Budi <b>', 'Буди', "\xff\xfe", str_repeat('ab', 41)] as $name) {
    nameFilterAssert(!ParticipantNameFilter::isWellFormed((string) $name), "Malformed name was accepted: {$name}");
}

foreach (['SMPN 1 Depok', 'SMP Assalamah', 'MTs Al-Hidayah', 'SMPN 2 Anjir Muara', '7A1', 'IX-A', '7 A 1', 'VIII B', '9 5U'] as $text) {
    nameFilterAssert(!ParticipantNameFilter::containsRudeWord($text), "Real school or class was blocked: {$text}");
}
foreach (['SMP Kontol', 'sekolah anjiiing', 'k o n t o l', 'IX Memek'] as $text) {
    nameFilterAssert(ParticipantNameFilter::containsRudeWord($text), "Rude school or class was accepted: {$text}");
}

echo "Participant name filter tests passed.\n";
