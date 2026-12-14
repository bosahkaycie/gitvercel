<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger MariaDB Blog Analytics & Content Intelligence API
 *
 * Tracks privacy-friendly blog visits, unique readers, active read time,
 * scroll depth, completion rates, traffic referrers, and device breakdown.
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

function ba_out($data, $status = 200) {
    http_response_code($status);
    echo json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

try {
    $pdo = pigl_pdo();

    // Auto-provision blog_analytics_events table if it does not exist yet
    $pdo->exec("
        CREATE TABLE IF NOT EXISTS `blog_analytics_events` (
            `id` BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            `session_id` VARCHAR(64) NOT NULL UNIQUE,
            `visitor_id` VARCHAR(64) NOT NULL,
            `post_id` VARCHAR(64) NULL,
            `post_slug` VARCHAR(255) NULL,
            `post_title` VARCHAR(255) NULL,
            `category` VARCHAR(128) NULL,
            `event_type` VARCHAR(32) NOT NULL DEFAULT 'article_view',
            `read_seconds` INT UNSIGNED NOT NULL DEFAULT 0,
            `max_scroll_pct` TINYINT UNSIGNED NOT NULL DEFAULT 0,
            `completed` TINYINT(1) NOT NULL DEFAULT 0,
            `referrer_host` VARCHAR(128) NOT NULL DEFAULT 'Direct',
            `device_type` VARCHAR(24) NOT NULL DEFAULT 'desktop',
            `created_at` DATETIME NOT NULL,
            `updated_at` DATETIME NOT NULL,
            INDEX `idx_ba_created` (`created_at`),
            INDEX `idx_ba_event_slug` (`event_type`, `post_slug`),
            INDEX `idx_ba_visitor` (`visitor_id`),
            INDEX `idx_ba_category` (`category`)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    ");
} catch (Throwable $e) {
    ba_out(['success' => false, 'error' => 'Analytics database init failed: ' . $e->getMessage()], 500);
}

$method = $_SERVER['REQUEST_METHOD'];
$action = trim((string)($_GET['action'] ?? ''));

// =========================================================================
// POST: TRACK VISIT / UPDATE ACTIVE READ TIME & SCROLL DEPTH
// =========================================================================
if ($method === 'POST') {
    $raw = file_get_contents('php://input');
    $body = json_decode($raw, true);
    if (!is_array($body)) {
        ba_out(['success' => false, 'error' => 'Invalid JSON payload'], 400);
    }

    $postAction = trim((string)($body['action'] ?? $action ?: 'track'));
    if ($postAction !== 'track') {
        ba_out(['success' => false, 'error' => 'Unsupported POST action'], 400);
    }

    $sessionId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($body['session_id'] ?? '')), 0, 64);
    $visitorId = substr(preg_replace('/[^a-zA-Z0-9_-]/', '', (string)($body['visitor_id'] ?? '')), 0, 64);
    if ($sessionId === '' || $visitorId === '') {
        ba_out(['success' => false, 'error' => 'Missing session_id or visitor_id'], 400);
    }

    $eventType = in_array($body['event_type'] ?? '', ['blog_index', 'article_view'], true)
        ? $body['event_type']
        : 'article_view';

    $postId       = isset($body['post_id']) ? substr(trim((string)$body['post_id']), 0, 64) : null;
    $postSlug     = isset($body['post_slug']) ? substr(trim((string)$body['post_slug']), 0, 255) : null;
    $postTitle    = isset($body['post_title']) ? substr(trim((string)$body['post_title']), 0, 255) : null;
    $category     = isset($body['category']) ? substr(trim((string)$body['category']), 0, 128) : null;
    $readSeconds  = max(0, min(7200, (int)($body['read_seconds'] ?? 0))); // cap at 2h per session
    $maxScrollPct = max(0, min(100, (int)($body['max_scroll_pct'] ?? 0)));
    $completed    = ($eventType === 'article_view' && ($maxScrollPct >= 75 || $readSeconds >= 90)) ? 1 : 0;

    $refHost = trim((string)($body['referrer_host'] ?? 'Direct'));
    if ($refHost === '') $refHost = 'Direct';
    $refHost = substr($refHost, 0, 128);

    $deviceType = in_array($body['device_type'] ?? '', ['desktop', 'mobile', 'tablet'], true)
        ? $body['device_type']
        : 'desktop';

    $now = gmdate('Y-m-d H:i:s');

    $stmt = $pdo->prepare("
        INSERT INTO `blog_analytics_events`
            (`session_id`, `visitor_id`, `post_id`, `post_slug`, `post_title`, `category`,
             `event_type`, `read_seconds`, `max_scroll_pct`, `completed`, `referrer_host`, `device_type`,
             `created_at`, `updated_at`)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            `post_title`     = COALESCE(NULLIF(VALUES(`post_title`), ''), `post_title`),
            `category`       = COALESCE(NULLIF(VALUES(`category`), ''), `category`),
            `read_seconds`   = GREATEST(`read_seconds`, VALUES(`read_seconds`)),
            `max_scroll_pct` = GREATEST(`max_scroll_pct`, VALUES(`max_scroll_pct`)),
            `completed`      = GREATEST(`completed`, VALUES(`completed`)),
            `updated_at`     = VALUES(`updated_at`)
    ");

    $stmt->execute([
        $sessionId, $visitorId, $postId, $postSlug, $postTitle, $category,
        $eventType, $readSeconds, $maxScrollPct, $completed, $refHost, $deviceType,
        $now, $now
    ]);

    ba_out(['success' => true]);
}

// =========================================================================
// GET: ANALYTICS SUMMARY & CONTENT INTELLIGENCE
// =========================================================================
if ($method === 'GET' && ($action === '' || $action === 'summary')) {
    $daysParam = strtolower(trim((string)($_GET['days'] ?? '30')));
    $whereDate = '';
    $params = [];

    if ($daysParam !== 'all') {
        $days = max(1, min(365, (int)$daysParam ?: 30));
        $since = gmdate('Y-m-d H:i:s', time() - ($days * 86400));
        $whereDate = " WHERE `created_at` >= ? ";
        $params[] = $since;
    }

    // 1. Overview KPIs
    $kpiStmt = $pdo->prepare("
        SELECT
            COUNT(*) AS total_visits,
            SUM(CASE WHEN `event_type` = 'blog_index' THEN 1 ELSE 0 END) AS blog_hub_visits,
            SUM(CASE WHEN `event_type` = 'article_view' THEN 1 ELSE 0 END) AS article_views,
            COUNT(DISTINCT `visitor_id`) AS unique_visitors,
            COUNT(DISTINCT CASE WHEN `event_type` = 'article_view' THEN `visitor_id` END) AS unique_readers,
            AVG(CASE WHEN `event_type` = 'article_view' AND `read_seconds` > 0 THEN `read_seconds` END) AS avg_read_seconds,
            AVG(CASE WHEN `event_type` = 'article_view' THEN `max_scroll_pct` END) AS avg_scroll_pct,
            SUM(CASE WHEN `event_type` = 'article_view' AND `completed` = 1 THEN 1 ELSE 0 END) AS completed_reads
        FROM `blog_analytics_events`
        $whereDate
    ");
    $kpiStmt->execute($params);
    $kpi = $kpiStmt->fetch() ?: [];

    $articleViews = (int)($kpi['article_views'] ?? 0);
    $completedReads = (int)($kpi['completed_reads'] ?? 0);
    $completionRate = $articleViews > 0 ? round(($completedReads / $articleViews) * 100, 1) : 0;

    // 2. Per-article metrics
    $artWhere = $whereDate !== '' ? ($whereDate . " AND `event_type` = 'article_view' ") : " WHERE `event_type` = 'article_view' ";
    $artStmt = $pdo->prepare("
        SELECT
            `post_slug`,
            MAX(`post_id`) AS post_id,
            MAX(`post_title`) AS post_title,
            MAX(`category`) AS category,
            COUNT(*) AS views,
            COUNT(DISTINCT `visitor_id`) AS unique_readers,
            ROUND(AVG(CASE WHEN `read_seconds` > 0 THEN `read_seconds` ELSE NULL END)) AS avg_read_seconds,
            ROUND(AVG(`max_scroll_pct`)) AS avg_scroll_pct,
            SUM(`completed`) AS completed_reads,
            MAX(`created_at`) AS last_viewed_at
        FROM `blog_analytics_events`
        $artWhere
        GROUP BY `post_slug`
        ORDER BY views DESC
    ");
    $artStmt->execute($params);
    $perArticle = [];
    foreach ($artStmt->fetchAll() as $row) {
        $v = (int)$row['views'];
        $c = (int)$row['completed_reads'];
        $perArticle[] = [
            'post_slug' => $row['post_slug'],
            'post_id' => $row['post_id'],
            'post_title' => $row['post_title'] ?: $row['post_slug'],
            'category' => $row['category'] ?: 'Uncategorized',
            'views' => $v,
            'unique_readers' => (int)$row['unique_readers'],
            'avg_read_seconds' => (int)($row['avg_read_seconds'] ?? 0),
            'avg_scroll_pct' => (int)($row['avg_scroll_pct'] ?? 0),
            'completion_rate' => $v > 0 ? round(($c / $v) * 100, 1) : 0,
            'last_viewed_at' => $row['last_viewed_at'],
        ];
    }

    // 3. Category performance (for content strategy tailoring)
    $catStmt = $pdo->prepare("
        SELECT
            COALESCE(NULLIF(`category`, ''), 'Uncategorized') AS category,
            COUNT(*) AS views,
            COUNT(DISTINCT `visitor_id`) AS unique_readers,
            COUNT(DISTINCT `post_slug`) AS article_count,
            ROUND(AVG(CASE WHEN `read_seconds` > 0 THEN `read_seconds` ELSE NULL END)) AS avg_read_seconds,
            ROUND(AVG(`max_scroll_pct`)) AS avg_scroll_pct,
            SUM(`completed`) AS completed_reads
        FROM `blog_analytics_events`
        $artWhere
        GROUP BY category
        ORDER BY views DESC
    ");
    $catStmt->execute($params);
    $byCategory = [];
    foreach ($catStmt->fetchAll() as $row) {
        $v = (int)$row['views'];
        $c = (int)$row['completed_reads'];
        $byCategory[] = [
            'category' => $row['category'],
            'views' => $v,
            'unique_readers' => (int)$row['unique_readers'],
            'article_count' => (int)$row['article_count'],
            'avg_read_seconds' => (int)($row['avg_read_seconds'] ?? 0),
            'avg_scroll_pct' => (int)($row['avg_scroll_pct'] ?? 0),
            'completion_rate' => $v > 0 ? round(($c / $v) * 100, 1) : 0,
        ];
    }

    // 4. Daily trend (last N days)
    $trendStmt = $pdo->prepare("
        SELECT
            DATE(`created_at`) AS day,
            COUNT(*) AS total_visits,
            SUM(CASE WHEN `event_type` = 'article_view' THEN 1 ELSE 0 END) AS article_views,
            COUNT(DISTINCT `visitor_id`) AS unique_visitors
        FROM `blog_analytics_events`
        $whereDate
        GROUP BY DATE(`created_at`)
        ORDER BY day ASC
        LIMIT 60
    ");
    $trendStmt->execute($params);
    $dailyTrend = array_map(function ($r) {
        return [
            'date' => $r['day'],
            'total_visits' => (int)$r['total_visits'],
            'article_views' => (int)$r['article_views'],
            'unique_visitors' => (int)$r['unique_visitors'],
        ];
    }, $trendStmt->fetchAll());

    // 5. Referrer / Traffic Source breakdown
    $refStmt = $pdo->prepare("
        SELECT `referrer_host` AS source, COUNT(*) AS visits, COUNT(DISTINCT `visitor_id`) AS unique_visitors
        FROM `blog_analytics_events`
        $whereDate
        GROUP BY `referrer_host`
        ORDER BY visits DESC
        LIMIT 8
    ");
    $refStmt->execute($params);
    $byReferrer = array_map(function ($r) {
        return [
            'source' => $r['source'] ?: 'Direct',
            'visits' => (int)$r['visits'],
            'unique_visitors' => (int)$r['unique_visitors'],
        ];
    }, $refStmt->fetchAll());

    // 6. Device breakdown
    $devStmt = $pdo->prepare("
        SELECT `device_type` AS device, COUNT(*) AS visits
        FROM `blog_analytics_events`
        $whereDate
        GROUP BY `device_type`
        ORDER BY visits DESC
    ");
    $devStmt->execute($params);
    $byDevice = array_map(function ($r) {
        return [
            'device' => $r['device'] ?: 'desktop',
            'visits' => (int)$r['visits'],
        ];
    }, $devStmt->fetchAll());

    ba_out([
        'success' => true,
        'overview' => [
            'total_visits' => (int)($kpi['total_visits'] ?? 0),
            'blog_hub_visits' => (int)($kpi['blog_hub_visits'] ?? 0),
            'article_views' => $articleViews,
            'unique_visitors' => (int)($kpi['unique_visitors'] ?? 0),
            'unique_readers' => (int)($kpi['unique_readers'] ?? 0),
            'avg_read_seconds' => (int)round((float)($kpi['avg_read_seconds'] ?? 0)),
            'avg_scroll_pct' => (int)round((float)($kpi['avg_scroll_pct'] ?? 0)),
            'completion_rate' => $completionRate,
        ],
        'perArticle' => $perArticle,
        'byCategory' => $byCategory,
        'dailyTrend' => $dailyTrend,
        'byReferrer' => $byReferrer,
        'byDevice' => $byDevice,
    ]);
}

ba_out(['success' => false, 'error' => 'Unsupported request'], 400);
