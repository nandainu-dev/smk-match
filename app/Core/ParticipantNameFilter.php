<?php
declare(strict_types=1);

namespace App\Core;

/**
 * Keeps rude names off the public screen.
 *
 * Words come from resources/moderation/blocked-names.php. Spelling tricks such
 * as digits for letters, repeated letters, and spaced letters are undone before
 * matching. Names of real people that sound rude are not recognised here; staff
 * hide those from the admin page.
 */
final class ParticipantNameFilter
{
    public const MAX_LENGTH = 80;

    private const LOOKALIKES = [
        '0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '6' => 'g', '7' => 't', '8' => 'b', '9' => 'g',
        '@' => 'a', '$' => 's', '!' => 'i', '|' => 'i', '+' => 't', 'q' => 'k',
    ];

    /** @var array{anywhere: list<string>, whole: array<string, true>}|null */
    private static ?array $words = null;

    /** A name has letters only, plus the punctuation that real names use. */
    public static function isWellFormed(string $name): bool
    {
        $name = trim($name);

        return preg_match('/\A[\p{Latin}\p{Mn}\s.,\'’`\-]+\z/u', $name) === 1
            && preg_match_all('/\p{L}/u', $name) >= 2
            && mb_strlen($name, 'UTF-8') <= self::MAX_LENGTH;
    }

    public static function isOffensive(string $name): bool
    {
        $words = self::words();
        $tokens = self::tokens($name);
        if ($tokens === []) {
            return false;
        }

        foreach (preg_split('/\s+/u', mb_strtolower($name, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY) ?: [] as $part) {
            if (isset($words['whole'][self::letters($part)])) {
                return true;
            }
        }

        foreach ($tokens as $index => $token) {
            // "babimu" and "asuasu" are a blocked word with an ending or repeated.
            $base = preg_replace('/(?:mu|nya|lu|kau)\z/', '', $token);
            if (isset($words['whole'][$base]) || isset($words['whole'][preg_replace('/\A(.{3,}?)\1+\z/', '$1', $token)])) {
                return true;
            }
            if (self::matches($token, $words)) {
                return true;
            }
            // "kon tol": two parts that form exactly one blocked word.
            if (isset($tokens[$index + 1]) && in_array(self::collapse($token . $tokens[$index + 1]), $words['anywhere'], true)) {
                return true;
            }
        }

        return in_array(self::collapse(implode('', $tokens)), $words['anywhere'], true);
    }

    /**
     * For school and class. Digits stay digits, because class "7A1" would read as "tai", and
     * only words that fit no real name count, because "Anjir Muara" is a place.
     */
    public static function containsRudeWord(string $text): bool
    {
        $text = preg_replace('/[0-9]+/', ' ', $text) ?? $text;
        foreach (self::tokens($text) as $token) {
            foreach (self::words()['anywhere'] as $word) {
                if (str_contains($token, $word)) {
                    return true;
                }
            }
        }

        return false;
    }

    /** @param array{anywhere: list<string>, whole: array<string, true>} $words */
    private static function matches(string $token, array $words): bool
    {
        if (isset($words['whole'][$token])) {
            return true;
        }
        foreach ($words['anywhere'] as $word) {
            if (str_contains($token, $word)) {
                return true;
            }
        }

        return false;
    }

    /** @return list<string> */
    private static function tokens(string $name): array
    {
        $parts = preg_split('/\s+/u', mb_strtolower($name, 'UTF-8'), -1, PREG_SPLIT_NO_EMPTY);
        $tokens = [];
        $letters = '';
        foreach ($parts === false ? [] : $parts as $part) {
            $part = self::letters($part);
            if (strlen($part) === 1) {
                $letters .= $part;
                continue;
            }
            // "a n j i n g": single letters in a row form one word.
            if ($letters !== '') {
                $tokens[] = self::collapse($letters);
                $letters = '';
            }
            if ($part !== '') {
                $tokens[] = self::collapse($part);
            }
        }
        if ($letters !== '') {
            $tokens[] = self::collapse($letters);
        }

        return $tokens;
    }

    private static function letters(string $value): string
    {
        // Trailing punctuation is not a letter: "Budi!" must not become "budii".
        $value = strtr(rtrim($value, '!|+.,'), self::LOOKALIKES);
        if (class_exists(\Normalizer::class)) {
            $value = \Normalizer::normalize($value, \Normalizer::FORM_KD) ?: $value;
        }

        // Also strips accents where the intl extension is missing: "è" is "&egrave;".
        $value = preg_replace('/&([a-z])[a-z]+;/', '$1', htmlentities($value, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8')) ?? $value;

        return preg_replace('/[^a-z]/', '', $value) ?? '';
    }

    private static function collapse(string $value): string
    {
        return preg_replace('/(.)\1+/', '$1', $value) ?? $value;
    }

    /** @return array{anywhere: list<string>, whole: array<string, true>} */
    private static function words(): array
    {
        if (self::$words === null) {
            $lists = require SMK_MATCH_ROOT . '/resources/moderation/blocked-names.php';
            $prepare = static fn (string $word): string => self::collapse(self::letters($word));
            self::$words = [
                'anywhere' => array_values(array_map($prepare, $lists['anywhere'])),
                // "mmk" would become "mk" and "boob" would become "bob", which real names use.
                'whole' => array_fill_keys(array_map(
                    static fn (string $word): string => strlen($prepare($word)) < 4 ? $word : $prepare($word),
                    $lists['whole'],
                ), true),
            ];
        }

        return self::$words;
    }
}
