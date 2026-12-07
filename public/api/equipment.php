<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger MariaDB Equipment Catalog & Expiring Share Links API
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");
header("Pragma: no-cache");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

require_once __DIR__ . '/_hostinger_helper.php';

function eq_out($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

function eq_uuid(): string {
    $d = random_bytes(16);
    $d[6] = chr((ord($d[6]) & 0x0f) | 0x40);
    $d[8] = chr((ord($d[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($d), 4));
}

function eq_generate_serial(PDO $pdo, string $name): string {
    // Derive a crisp 4-char uppercase code from the equipment name
    $words = preg_split('/[^A-Za-z0-9]+/', strtoupper(trim($name)), -1, PREG_SPLIT_NO_EMPTY);
    $code = '';
    if (count($words) >= 2) {
        foreach ($words as $w) {
            $code .= substr($w, 0, 2);
            if (strlen($code) >= 4) break;
        }
        $code = substr($code, 0, 4);
    } elseif (count($words) === 1) {
        $code = substr($words[0], 0, 4);
    }
    $code = str_pad(preg_replace('/[^A-Z0-9]/', '', $code), 4, 'X');

    $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    for ($attempt = 0; $attempt < 15; $attempt++) {
        $suffix = '';
        for ($i = 0; $i < 4; $i++) {
            $suffix .= $chars[random_int(0, strlen($chars) - 1)];
        }
        $serial = "PIGL-{$code}-{$suffix}";
        $chk = $pdo->prepare("SELECT `id` FROM `equipment_items` WHERE `serial_number` = ? LIMIT 1");
        $chk->execute([$serial]);
        if (!$chk->fetch()) {
            return $serial;
        }
    }
    return "PIGL-{$code}-" . strtoupper(substr(bin2hex(random_bytes(3)), 0, 5));
}

try {
    $pdo = pigl_pdo();

    // Auto-provision tables cleanly on Hostinger MariaDB
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `equipment_items` (
            `id` VARCHAR(191) NOT NULL PRIMARY KEY,
            `serial_number` VARCHAR(64) NOT NULL UNIQUE,
            `name` VARCHAR(255) NOT NULL,
            `category` VARCHAR(120) NULL,
            `description` LONGTEXT NULL,
            `image_url` LONGTEXT NULL,
            `image_size_kb` INT NULL,
            `status` VARCHAR(32) NOT NULL DEFAULT 'published',
            `created_by` VARCHAR(191) NULL,
            `created_at` VARCHAR(64) NOT NULL,
            `updated_at` VARCHAR(64) NOT NULL,
            INDEX `idx_eq_status` (`status`),
            INDEX `idx_eq_created` (`created_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");

    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `equipment_share_links` (
            `id` VARCHAR(191) NOT NULL PRIMARY KEY,
            `token` VARCHAR(128) NOT NULL UNIQUE,
            `label` VARCHAR(255) NULL,
            `expires_at` VARCHAR(64) NOT NULL,
            `is_revoked` TINYINT(1) NOT NULL DEFAULT 0,
            `view_count` INT NOT NULL DEFAULT 0,
            `created_by` VARCHAR(191) NULL,
            `created_at` VARCHAR(64) NOT NULL,
            INDEX `idx_eq_share_expires` (`expires_at`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
} catch (Throwable $e) {
    eq_out(['success' => false, 'error' => 'Database initialization failed: ' . $e->getMessage()], 500);
}

$method = $_SERVER['REQUEST_METHOD'];
$action = trim((string)($_GET['action'] ?? ''));
$body   = null;
if ($method === 'POST') {
    $body = json_decode(file_get_contents('php://input'), true);
    if (is_array($body) && !empty($body['action'])) {
        $action = trim((string)$body['action']);
    }
}

// =========================================================================
// GET: ADMIN LIST (All Equipment + All Share Links)
// =========================================================================
if ($method === 'GET' && ($action === '' || $action === 'list')) {
    $items = $pdo->query("SELECT * FROM `equipment_items` ORDER BY `created_at` DESC")->fetchAll();
    $links = $pdo->query("SELECT * FROM `equipment_share_links` ORDER BY `created_at` DESC")->fetchAll();
    foreach ($links as &$l) {
        $l['is_revoked'] = (bool)((int)($l['is_revoked'] ?? 0));
        $l['view_count'] = (int)($l['view_count'] ?? 0);
        $l['is_expired'] = strtotime($l['expires_at']) < time();
    }
    unset($l);
    eq_out(['success' => true, 'items' => $items, 'shareLinks' => $links]);
}

// =========================================================================
// GET: PUBLIC SHARED CATALOG (Validates Temporary Token)
// =========================================================================
if ($method === 'GET' && $action === 'public_catalog') {
    $token = trim((string)($_GET['token'] ?? ''));
    if ($token === '') {
        eq_out(['success' => false, 'reason' => 'missing_token', 'error' => 'A valid temporary access link is required to view the equipment catalog.'], 403);
    }

    $stmt = $pdo->prepare("SELECT * FROM `equipment_share_links` WHERE `token` = ? LIMIT 1");
    $stmt->execute([$token]);
    $link = $stmt->fetch();

    if (!$link) {
        eq_out(['success' => false, 'reason' => 'invalid_token', 'error' => 'This equipment catalog link is invalid or does not exist.'], 404);
    }
    if ((int)$link['is_revoked'] === 1) {
        eq_out(['success' => false, 'reason' => 'revoked', 'error' => 'This temporary equipment catalog link has been revoked by the administrator.'], 403);
    }
    if (strtotime($link['expires_at']) < time()) {
        eq_out(['success' => false, 'reason' => 'expired', 'expiresAt' => $link['expires_at'], 'error' => 'This temporary equipment catalog link has expired. Please request a new link from PIGL.'], 410);
    }

    // Increment view count
    $pdo->prepare("UPDATE `equipment_share_links` SET `view_count` = `view_count` + 1 WHERE `id` = ?")->execute([$link['id']]);

    $items = $pdo->query("SELECT * FROM `equipment_items` WHERE `status` = 'published' ORDER BY `created_at` DESC")->fetchAll();
    eq_out([
        'success' => true,
        'link' => [
            'label' => $link['label'],
            'expires_at' => $link['expires_at'],
            'view_count' => ((int)$link['view_count']) + 1,
        ],
        'items' => $items,
    ]);
}

// =========================================================================
// GET: PUBLIC SINGLE ITEM LOOKUP BY QR SERIAL NUMBER
// =========================================================================
if ($method === 'GET' && $action === 'get_item') {
    $serial = strtoupper(trim((string)($_GET['serial'] ?? '')));
    if ($serial === '') {
        eq_out(['success' => false, 'error' => 'Missing equipment serial number.'], 400);
    }
    $stmt = $pdo->prepare("SELECT * FROM `equipment_items` WHERE UPPER(`serial_number`) = ? AND `status` = 'published' LIMIT 1");
    $stmt->execute([$serial]);
    $item = $stmt->fetch();
    if (!$item) {
        eq_out(['success' => false, 'error' => 'Equipment record not found or not published.'], 404);
    }
    eq_out(['success' => true, 'item' => $item]);
}

// =========================================================================
// POST: SAVE (CREATE OR UPDATE) EQUIPMENT ITEM
// =========================================================================
if ($method === 'POST' && $action === 'save_item') {
    $item = is_array($body['item'] ?? null) ? $body['item'] : [];
    $id          = trim((string)($item['id'] ?? ''));
    $name        = trim((string)($item['name'] ?? ''));
    $category    = trim((string)($item['category'] ?? 'Geosolutions & Survey'));
    $description = trim((string)($item['description'] ?? ''));
    $imageUrl    = trim((string)($item['image_url'] ?? ''));
    $imageSizeKb = isset($item['image_size_kb']) ? (int)$item['image_size_kb'] : null;
    $status      = in_array($item['status'] ?? 'published', ['published', 'draft'], true) ? $item['status'] : 'published';
    $createdBy   = trim((string)($item['created_by'] ?? 'admin@polarisigl.com'));

    if ($name === '') {
        eq_out(['success' => false, 'error' => 'Equipment name is required.'], 400);
    }

    $now = gmdate('Y-m-d\TH:i:s\Z');

    if ($id !== '') {
        $existingStmt = $pdo->prepare("SELECT * FROM `equipment_items` WHERE `id` = ? LIMIT 1");
        $existingStmt->execute([$id]);
        $existing = $existingStmt->fetch();
        if ($existing) {
            $stmt = $pdo->prepare(
                "UPDATE `equipment_items`
                 SET `name` = ?, `category` = ?, `description` = ?, `image_url` = ?, `image_size_kb` = ?, `status` = ?, `updated_at` = ?
                 WHERE `id` = ?"
            );
            $stmt->execute([$name, $category, $description, $imageUrl, $imageSizeKb, $status, $now, $id]);
            $updated = $pdo->prepare("SELECT * FROM `equipment_items` WHERE `id` = ? LIMIT 1");
            $updated->execute([$id]);
            eq_out(['success' => true, 'item' => $updated->fetch()]);
        }
    }

    $newId  = eq_uuid();
    $serial = eq_generate_serial($pdo, $name);

    $stmt = $pdo->prepare(
        "INSERT INTO `equipment_items` (`id`, `serial_number`, `name`, `category`, `description`, `image_url`, `image_size_kb`, `status`, `created_by`, `created_at`, `updated_at`)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    );
    $stmt->execute([$newId, $serial, $name, $category, $description, $imageUrl, $imageSizeKb, $status, $createdBy, $now, $now]);

    $created = $pdo->prepare("SELECT * FROM `equipment_items` WHERE `id` = ? LIMIT 1");
    $created->execute([$newId]);
    eq_out(['success' => true, 'item' => $created->fetch()]);
}

// =========================================================================
// POST: DELETE EQUIPMENT ITEM
// =========================================================================
if ($method === 'POST' && $action === 'delete_item') {
    $id = trim((string)($body['id'] ?? ''));
    if ($id === '') {
        eq_out(['success' => false, 'error' => 'Missing item id.'], 400);
    }
    $pdo->prepare("DELETE FROM `equipment_items` WHERE `id` = ?")->execute([$id]);
    eq_out(['success' => true, 'deletedId' => $id]);
}

// =========================================================================
// POST: CREATE TEMPORARY EXPIRING SHARE LINK
// =========================================================================
if ($method === 'POST' && $action === 'create_share_link') {
    $label          = trim((string)($body['label'] ?? 'Equipment Catalog Preview'));
    $expiresInHours = isset($body['expiresInHours']) ? (float)$body['expiresInHours'] : 72;
    $customExpiry   = trim((string)($body['expiresAt'] ?? ''));
    $createdBy      = trim((string)($body['createdBy'] ?? 'admin@polarisigl.com'));

    if ($customExpiry !== '' && strtotime($customExpiry) !== false) {
        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', strtotime($customExpiry));
    } else {
        $hours = max(1, min(2160, $expiresInHours)); // 1 hour to 90 days
        $expiresAt = gmdate('Y-m-d\TH:i:s\Z', time() + (int)round($hours * 3600));
    }

    $id    = eq_uuid();
    $token = bin2hex(random_bytes(16));
    $now   = gmdate('Y-m-d\TH:i:s\Z');

    $stmt = $pdo->prepare(
        "INSERT INTO `equipment_share_links` (`id`, `token`, `label`, `expires_at`, `is_revoked`, `view_count`, `created_by`, `created_at`)
         VALUES (?, ?, ?, ?, 0, 0, ?, ?)"
    );
    $stmt->execute([$id, $token, $label, $expiresAt, $createdBy, $now]);

    eq_out([
        'success' => true,
        'shareLink' => [
            'id' => $id,
            'token' => $token,
            'label' => $label,
            'expires_at' => $expiresAt,
            'is_revoked' => false,
            'is_expired' => false,
            'view_count' => 0,
            'created_by' => $createdBy,
            'created_at' => $now,
            'url' => "https://polarisigl.com/equipment-catalog?token={$token}",
        ],
    ]);
}

// =========================================================================
// POST: REVOKE TEMPORARY SHARE LINK
// =========================================================================
if ($method === 'POST' && $action === 'revoke_share_link') {
    $id = trim((string)($body['id'] ?? ''));
    if ($id === '') {
        eq_out(['success' => false, 'error' => 'Missing share link id.'], 400);
    }
    $pdo->prepare("UPDATE `equipment_share_links` SET `is_revoked` = 1 WHERE `id` = ?")->execute([$id]);
    eq_out(['success' => true, 'revokedId' => $id]);
}

eq_out(['success' => false, 'error' => "Unknown action: $action"], 400);
