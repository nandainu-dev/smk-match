<?php
declare(strict_types=1);

/*
 * Words that may not appear in a participant name. Write them in lower case,
 * without digits; ParticipantNameFilter already undoes spelling tricks.
 *
 * anywhere: blocked inside a longer word too. Use only words that no real name contains.
 * whole:    blocked only as a separate word, because real names contain them
 *           ("asu" in Asuna, "anus" in Yanus, "babi" in Babirin).
 *           Short words with a double letter ("mmk") must be typed exactly like that.
 */
return [
    'anywhere' => [
        // Alat kelamin dan tindakan seksual
        'kontol', 'kntol', 'kontl', 'kontil', 'kentol', 'lotnok', 'kanjut', 'memek', 'mmemek', 'jembut', 'jmbut',
        'jembud', 'pepek', 'henceut', 'heunceut', 'vagina', 'penismu', 'kemaluan', 'selangkangan', 'payudara',
        'ngentot', 'ngentod', 'entot', 'entod', 'ngewe', 'ngeue', 'ngecrot', 'ngaceng', 'ngaceung', 'nyepong',
        'ngocok', 'ngangkang', 'colmek', 'masturbasi', 'onani', 'orgasme', 'ejakulasi', 'pejuh', 'sodomi', 'perkosa',
        'pedofil', 'ngesex', 'ngeseks',
        // Pornografi dan pelacuran
        'pelacur', 'lonte', 'jablay', 'pecun', 'bispak', 'tobrut', 'gigolo', 'mucikari', 'bokep', 'telanjang',
        'hentai', 'porno', 'mesum', 'gangbang', 'threesome', 'onlyfans',
        // Umpatan umum dan daerah
        'anjing', 'anjink', 'bangsat', 'bangsad', 'bajingan', 'bejingan', 'bajinguk', 'jancok', 'jancuk', 'jancik',
        'dancok', 'dancuk', 'diancok', 'diancuk', 'jiancok', 'jiancuk', 'keparat', 'goblok', 'goblog', 'gblok',
        'tolol', 'brengsek', 'kampret', 'bencong', 'belegug', 'borokokok', 'pukimak', 'pukimai', 'cukimai', 'cukimay',
        'cukimak', 'pantek', 'kanciang', 'anasundala', 'telaso', 'tailaso', 'naskleng', 'bujanginam',
        // Inggris dan lainnya
        'fuck', 'phuck', 'bitch', 'biatch', 'bastard', 'asshole', 'dickhead', 'bullshit', 'cumshot', 'blowjob',
        'handjob', 'dildo', 'faggot', 'hitler', 'narkoba',
    ],
    'whole' => [
        // Alat kelamin dan tindakan seksual
        'kntl', 'ktl', 'kuntul', 'kanyut', 'mmk', 'mmek', 'ppk', 'pler', 'peler', 'pelir', 'titit', 'itil', 'tempik',
        'tempek', 'turuk', 'gawuk', 'puki', 'pentil', 'puting', 'toket', 'tetek', 'nenen', 'susu', 'biji', 'zakar',
        'penis', 'anus', 'dubur', 'jubur', 'silit', 'burit', 'pantat', 'bokong', 'jmbt', 'ngntt', 'ngntot', 'ngntd',
        'ngwe', 'ewe', 'ewean', 'ewek', 'kentu', 'kenthu', 'ngentu', 'coli', 'coly', 'crot', 'peju', 'sperma',
        'sange', 'birahi', 'syahwat', 'seks', 'sex', 'sexy', 'seksi', 'horny', 'horni', 'bugil', 'cabul', 'montok',
        'semok', 'bohay', 'sepong', 'sundal', 'sundel', 'sundala', 'lacur', 'perek', 'kimcil', 'psk', 'wts', 'germo',
        'pelakor', 'bkp',
        // Kotoran
        'tai', 'taik', 'telek', 'tokai', 'tinja', 'berak', 'boker', 'kencing', 'kentut', 'cirik',
        // Umpatan umum dan singkatan
        'asu', 'asw', 'babi', 'monyet', 'monyed', 'kunyuk', 'anj', 'anjg', 'ajg', 'ajng', 'anjng', 'njg', 'njing',
        'njeng', 'njir', 'anjay', 'anjir', 'anjrit', 'anjeng', 'anying', 'anyeng', 'bgst', 'bgsd', 'bgsat', 'bngst',
        'bngsat', 'bangke', 'bangkai', 'jnck', 'jncok', 'jncuk', 'gblk', 'gblg', 'gblog', 'tlol', 'bego', 'bodoh',
        'dungu', 'idiot', 'oon', 'bloon', 'bacot', 'sial', 'sialan', 'mampus', 'mampos', 'gila', 'orgil', 'sinting',
        'sableng', 'autis', 'cacat',
        // Umpatan daerah
        'ndasmu', 'matamu', 'matane', 'raimu', 'cocot', 'cocotmu', 'gatel', 'gateli', 'gathel', 'celeng', 'wedus',
        'wedhus', 'kirik', 'munyuk', 'ketek', 'pekok', 'gendeng', 'edan', 'dobol', 'kehed', 'koplok', 'modar',
        'beungeut', 'bodat', 'cuki', 'kimak', 'cicing', 'leklek', 'bungul', 'patek', 'pilat', 'butoh', 'pundek',
        'lancau',
        // Ejekan terhadap orang
        'banci', 'maho', 'homo', 'gay', 'lesbi', 'lesbian', 'lgbt', 'negro', 'kafir', 'kadrun', 'cebong', 'teroris',
        'pki', 'nazi',
        // Setan, narkoba, judi
        'setan', 'satan', 'iblis', 'dajjal', 'lucifer', 'pocong', 'tuyul', 'kuntilanak', 'genderuwo', 'ganja',
        'mabuk', 'mabok', 'miras', 'togel', 'judol', 'slot', 'gacor',
        // Inggris
        'pussy', 'cunt', 'cock', 'slut', 'whore', 'shit', 'fck', 'fuk', 'wtf', 'suck', 'tits', 'boob', 'boobs',
        'nude', 'nudes', 'naked', 'porn', 'milf', 'jizz', 'retard', 'rape', 'rapist', 'nigga', 'nigger', 'damn',
        'xxx', 'xnxx',
    ],
];
