<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Holiday Mission Arcade Leaderboard API (Hostinger MariaDB)
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");
header("Pragma: no-cache");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/_hostinger_helper.php';

function hg_out($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

$VALID_MODES = ['geosolutions', 'metocean', 'construction', 'industrial'];

try {
    $pdo = pigl_pdo();
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `holiday_game_scores` (
            `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `player_name` VARCHAR(80) NOT NULL,
            `company` VARCHAR(100) NULL,
            `game_mode` VARCHAR(32) NOT NULL,
            `score` INT UNSIGNED NOT NULL DEFAULT 0,
            `created_at` DATETIME NOT NULL,
            INDEX `idx_hg_mode_score` (`game_mode`, `score`),
            INDEX `idx_hg_score` (`score`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
} catch (Throwable $e) {
    hg_out(['success' => false, 'error' => 'Leaderboard DB init failed'], 500);
}

$method = $_SERVER['REQUEST_METHOD'];

// GET: Fetch Top Leaderboard
if ($method === 'GET') {
    $mode = strtolower(trim((string)($_GET['mode'] ?? 'all')));
    if ($mode !== 'all' && in_array($mode, $VALID_MODES, true)) {
        $stmt = $pdo->prepare("
            SELECT `id`, `player_name`, `company`, `game_mode`, `score`, `created_at`
            FROM `holiday_game_scores`
            WHERE `game_mode` = ?
            ORDER BY `score` DESC, `created_at` ASC
            LIMIT 10
        ");
        $stmt->execute([$mode]);
    } else {
        $stmt = $pdo->query("
            SELECT `id`, `player_name`, `company`, `game_mode`, `score`, `created_at`
            FROM `holiday_game_scores`
            ORDER BY `score` DESC, `created_at` ASC
            LIMIT 10
        ");
    }

    $rows = array_map(function ($r) {
        $r['id'] = (int)$r['id'];
        $r['score'] = (int)$r['score'];
        return $r;
    }, $stmt->fetchAll());

    $totalPlays = (int)$pdo->query("SELECT COUNT(*) FROM `holiday_game_scores`")->fetchColumn();

    hg_out([
        'success' => true,
        'leaderboard' => $rows,
        'totalPlays' => $totalPlays,
    ]);
}

// POST: Submit Score
if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (!is_array($body)) {
        hg_out(['success' => false, 'error' => 'Invalid JSON payload'], 400);
    }

    $name    = trim(preg_replace('/\s+/', ' ', strip_tags((string)($body['player_name'] ?? ''))));
    $company = trim(preg_replace('/\s+/', ' ', strip_tags((string)($body['company'] ?? ''))));
    $mode    = strtolower(trim((string)($body['game_mode'] ?? '')));
    $score   = (int)($body['score'] ?? 0);

    if ($name === '' || mb_strlen($name) < 2) {
        hg_out(['success' => false, 'error' => 'Please enter your name (at least 2 characters).'], 400);
    }
    if (!in_array($mode, $VALID_MODES, true)) {
        hg_out(['success' => false, 'error' => 'Invalid game mode.'], 400);
    }
    if ($score <= 0 || $score > 50000) {
        hg_out(['success' => false, 'error' => 'Score out of valid range.'], 400);
    }

    $name    = mb_substr($name, 0, 80);
    $company = $company !== '' ? mb_substr($company, 0, 100) : null;
    $now     = gmdate('Y-m-d H:i:s');

    $stmt = $pdo->prepare("
        INSERT INTO `holiday_game_scores` (`player_name`, `company`, `game_mode`, `score`, `created_at`)
        VALUES (?, ?, ?, ?, ?)
    ");
    $stmt->execute([$name, $company, $mode, $score, $now]);

    hg_out([
        'success' => true,
        'id' => (int)$pdo->lastInsertId(),
    ]);
}

hg_out(['success' => false, 'error' => 'Unsupported request'], 400);
