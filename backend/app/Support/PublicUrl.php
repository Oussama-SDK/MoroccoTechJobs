<?php

namespace App\Support;

/**
 * Refuses links that point inside a private network (SSRF, blueprint §17). Mirrors checkPublicUrl()
 * in the front end, which anyone can bypass. The future collector must check again, after resolving
 * the host name and just before connecting: a public name can point to a private address.
 */
final class PublicUrl
{
    /** @return string|null what is wrong with the link, or null if it is acceptable */
    public static function problem(?string $value): ?string
    {
        $value = trim((string) $value);
        $url = preg_match('/[\s\\\\\x00-\x1f]/', $value) ? false : parse_url($value);
        if (! $url || ! isset($url['scheme'], $url['host'])) {
            return __('Enter a full web address, starting with https://.');
        }
        if (! in_array(strtolower($url['scheme']), ['http', 'https'], true)) {
            return __('Only http and https addresses are allowed.');
        }
        if (isset($url['user']) || isset($url['pass'])) {
            return __('Remove the username or password from the address.');
        }

        return self::isPublicHost($url['host']) ? null : __('This address points to a private network. Use a public website.');
    }

    /** "https://www.Rekrute.com/offres" -> "rekrute.com", to recognise the same site twice. */
    public static function host(?string $url): string
    {
        return preg_replace('/^www\./', '', strtolower((string) parse_url(trim((string) $url), PHP_URL_HOST)));
    }

    private static function isPublicHost(string $host): bool
    {
        $host = rtrim(strtolower(trim($host, '[]')), '.');

        if (filter_var($host, FILTER_VALIDATE_IP)) {
            // global_range also covers link-local (169.254.x.x) and carrier-grade NAT addresses.
            return filter_var($host, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE) !== false;
        }

        // No dot = a machine on the local network. A numeric last part = an IP address in disguise (127.1, 0x7f.0.0.1).
        return str_contains($host, '.')
            && ! preg_match('/\.(localhost|local|internal)$/', $host)
            && ! preg_match('/(^|\.)(\d+|0x[0-9a-f]*)$/', $host);
    }
}
