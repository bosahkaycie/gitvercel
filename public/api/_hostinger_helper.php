<?php
/**
 * Shared Hostinger MariaDB PDO & Local Storage Config Helper
 * Zero external Supabase dependencies.
 */

function pigl_pdo(): PDO {
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=127.0.0.1;dbname=u858426488_eMoI7;charset=utf8mb4',
            'u858426488_ZNsXM',
            'QMaZEyShdk',
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]
        );
    }
    return $pdo;
}

function pigl_config_path(string $relativePath): string {
    $base = dirname(__DIR__) . '/storage/media';
    $clean = ltrim(str_replace(['..', '\\'], ['', '/'], $relativePath), '/');
    $full = $base . '/' . $clean;
    $dir = dirname($full);
    if (!is_dir($dir)) {
        @mkdir($dir, 0755, true);
    }
    return $full;
}

function pigl_read_config_json(string $relativePath) {
    $path = pigl_config_path($relativePath);
    if (!is_file($path)) return null;
    $raw = @file_get_contents($path);
    if ($raw === false || $raw === '') return null;
    $decoded = json_decode($raw, true);
    return json_last_error() === JSON_ERROR_NONE ? $decoded : null;
}

function pigl_write_config_json(string $relativePath, $data): bool {
    $path = pigl_config_path($relativePath);
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    return @file_put_contents($path, $json, LOCK_EX) !== false;
}
