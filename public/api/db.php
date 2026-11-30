<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger MariaDB & Local Disk Storage REST API
 * Replaces Supabase completely with zero third-party database or egress limits.
 */

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Cache-Control: no-cache, no-store, must-revalidate");
header("Pragma: no-cache");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

$WEB_ROOT     = dirname(__DIR__);
$DATA_DIR     = $WEB_ROOT . '/data';
$STORAGE_ROOT = $WEB_ROOT . '/storage';
$SITE_ORIGIN  = 'https://polarisigl.com';

$ALLOWED_TABLES = [
    'vendor_applications', 'blog_categories', 'direct_followups', 'partners',
    'job_openings', 'blog_posts', 'services', 'media_assets', 'email_campaigns',
    'admin_users', 'contact_inquiries', 'videos', 'projects', 'email_subscribers',
    'sliders', 'testimonials', 'job_applications', 'service_categories',
    'site_settings', 'website_telemetry', 'team_members', 'audit_logs',
];

$ALLOWED_BUCKETS = [
    'services', 'blog', 'sliders', 'media', 'cms-images', 'resumes', 'documents', 'vendor-documents',
];

function json_out($payload, $status = 200) {
    http_response_code($status);
    header("Content-Type: application/json; charset=UTF-8");
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit();
}

function sanitize_rel_path($path) {
    $path = str_replace('\\', '/', trim((string)$path));
    $path = ltrim($path, '/');
    $parts = array_filter(explode('/', $path), fn($p) => $p !== '' && $p !== '.' && $p !== '..');
    return implode('/', $parts);
}

// =========================================================================
// STORAGE OPERATIONS (Local Hostinger Disk: /storage/<bucket>/<path>)
// =========================================================================
if (isset($_GET['storage'])) {
    $storageOp = trim((string)$_GET['storage']);
    $bucket    = trim((string)($_GET['bucket'] ?? $_POST['bucket'] ?? ''));

    if (!in_array($bucket, $ALLOWED_BUCKETS, true)) {
        json_out(['data' => null, 'error' => ['message' => 'Invalid storage bucket']], 400);
    }

    $bucketDir = $STORAGE_ROOT . '/' . $bucket;
    if (!is_dir($bucketDir)) {
        @mkdir($bucketDir, 0755, true);
    }

    if ($storageOp === 'upload') {
        $relPath = sanitize_rel_path($_GET['path'] ?? $_POST['path'] ?? '');
        if ($relPath === '') {
            json_out(['data' => null, 'error' => ['message' => 'Missing file path']], 400);
        }

        $dest = $bucketDir . '/' . $relPath;
        $destDir = dirname($dest);
        if (!is_dir($destDir)) {
            @mkdir($destDir, 0755, true);
        }

        if (!empty($_FILES['file']) && isset($_FILES['file']['tmp_name']) && is_uploaded_file($_FILES['file']['tmp_name'])) {
            if (!move_uploaded_file($_FILES['file']['tmp_name'], $dest)) {
                json_out(['data' => null, 'error' => ['message' => 'Failed to save uploaded file']], 500);
            }
        } else {
            $raw = file_get_contents('php://input');
            if ($raw === false) {
                json_out(['data' => null, 'error' => ['message' => 'Empty upload body']], 400);
            }
            if (@file_put_contents($dest, $raw, LOCK_EX) === false) {
                json_out(['data' => null, 'error' => ['message' => 'Failed to write file']], 500);
            }
        }

        $encodedPath = implode('/', array_map('rawurlencode', explode('/', $relPath)));
        json_out([
            'data' => [
                'path' => $relPath,
                'fullPath' => "$bucket/$relPath",
                'publicUrl' => "$SITE_ORIGIN/storage/$bucket/$encodedPath",
            ],
            'error' => null,
        ]);
    }

    if ($storageOp === 'download') {
        $relPath = sanitize_rel_path($_GET['path'] ?? '');
        $target = $bucketDir . '/' . $relPath;
        if ($relPath === '' || !is_file($target)) {
            json_out(['data' => null, 'error' => ['message' => 'File not found']], 404);
        }
        $ext = strtolower(pathinfo($target, PATHINFO_EXTENSION));
        $mimes = [
            'json' => 'application/json; charset=UTF-8',
            'pdf'  => 'application/pdf',
            'jpg'  => 'image/jpeg', 'jpeg' => 'image/jpeg',
            'png'  => 'image/png', 'webp' => 'image/webp',
            'svg'  => 'image/svg+xml', 'gif' => 'image/gif',
            'doc'  => 'application/msword',
            'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ];
        header('Content-Type: ' . ($mimes[$ext] ?? 'application/octet-stream'));
        header('Content-Length: ' . filesize($target));
        readfile($target);
        exit();
    }

    if ($storageOp === 'list') {
        $prefix = sanitize_rel_path($_GET['prefix'] ?? '');
        $searchDir = $prefix !== '' ? ($bucketDir . '/' . $prefix) : $bucketDir;
        $items = [];
        if (is_dir($searchDir)) {
            $entries = @scandir($searchDir);
            if (is_array($entries)) {
                foreach ($entries as $entry) {
                    if ($entry === '.' || $entry === '..') continue;
                    $full = $searchDir . '/' . $entry;
                    $isDir = is_dir($full);
                    $mtime = date('c', filemtime($full));
                    $items[] = [
                        'name' => $entry,
                        'id' => $isDir ? null : md5($full),
                        'updated_at' => $mtime,
                        'created_at' => $mtime,
                        'metadata' => $isDir ? null : [
                            'size' => filesize($full),
                            'mimetype' => function_exists('mime_content_type') ? @mime_content_type($full) : 'application/octet-stream',
                        ],
                    ];
                }
            }
        }
        json_out(['data' => $items, 'error' => null]);
    }

    if ($storageOp === 'remove') {
        $raw = json_decode(file_get_contents('php://input'), true);
        $paths = is_array($raw['paths'] ?? null) ? $raw['paths'] : [];
        $removed = [];
        foreach ($paths as $p) {
            $rel = sanitize_rel_path($p);
            if ($rel === '') continue;
            $target = $bucketDir . '/' . $rel;
            if (is_file($target)) {
                @unlink($target);
                $removed[] = ['name' => $rel];
            }
        }
        json_out(['data' => $removed, 'error' => null]);
    }

    json_out(['data' => null, 'error' => ['message' => 'Unknown storage op']], 400);
}

// =========================================================================
// DATABASE OPERATIONS (Hostinger MariaDB via PDO)
// =========================================================================
try {
    $pdo = new PDO(
        'mysql:host=127.0.0.1;dbname=u858426488_eMoI7;charset=utf8mb4',
        'u858426488_ZNsXM',
        'QMaZEyShdk',
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]
    );
} catch (Throwable $e) {
    json_out(['data' => null, 'error' => ['message' => 'Database connection failed: ' . $e->getMessage()]], 500);
}

$schemaMeta = [];
$metaFile = $DATA_DIR . '/db_schema_meta.json';
if (is_file($metaFile)) {
    $decodedMeta = json_decode(@file_get_contents($metaFile), true);
    if (is_array($decodedMeta)) $schemaMeta = $decodedMeta;
}

function get_table_columns(PDO $pdo, $table) {
    static $cache = [];
    if (isset($cache[$table])) return $cache[$table];
    $cols = $pdo->query("SHOW COLUMNS FROM `$table`")->fetchAll(PDO::FETCH_COLUMN);
    $cache[$table] = $cols;
    return $cols;
}

function uuidv4() {
    $data = random_bytes(16);
    $data[6] = chr((ord($data[6]) & 0x0f) | 0x40);
    $data[8] = chr((ord($data[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function hydrate_row($row, $meta) {
    if (!is_array($row)) return $row;
    // Never expose bcrypt password hashes in generic DB selects
    unset($row['password_hash']);
    $jsonCols = $meta['jsonCols'] ?? [];
    $boolCols = $meta['boolCols'] ?? [];
    $intCols  = $meta['intCols'] ?? [];

    foreach ($row as $k => $v) {
        if ($v === null) continue;
        if (in_array($k, $boolCols, true)) {
            $row[$k] = (bool)((int)$v);
        } elseif (in_array($k, $intCols, true)) {
            $row[$k] = (int)$v;
        } elseif (in_array($k, $jsonCols, true) && is_string($v)) {
            $trim = trim($v);
            if ($trim !== '' && ($trim[0] === '[' || $trim[0] === '{')) {
                $decoded = json_decode($v, true);
                if (json_last_error() === JSON_ERROR_NONE) {
                    $row[$k] = $decoded;
                }
            }
        }
    }
    return $row;
}

function dehydrate_value($val, $col, $meta) {
    if ($val === null) return null;
    if (in_array($col, $meta['boolCols'] ?? [], true)) {
        return $val ? 1 : 0;
    }
    if (is_array($val) || is_object($val)) {
        return json_encode($val, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    }
    if (is_bool($val)) {
        return $val ? 1 : 0;
    }
    return $val;
}

function build_where($filters, $validCols, &$params) {
    if (!is_array($filters) || count($filters) === 0) return '';
    $clauses = [];
    foreach ($filters as $f) {
        $col = (string)($f['col'] ?? '');
        $op  = (string)($f['op'] ?? 'eq');
        $val = $f['val'] ?? null;
        if (!in_array($col, $validCols, true)) continue;

        if ($op === 'eq') {
            if ($val === null) {
                $clauses[] = "`$col` IS NULL";
            } else {
                $clauses[] = "`$col` = ?";
                $params[] = is_bool($val) ? ($val ? 1 : 0) : $val;
            }
        } elseif ($op === 'neq') {
            if ($val === null) {
                $clauses[] = "`$col` IS NOT NULL";
            } else {
                $clauses[] = "`$col` != ?";
                $params[] = is_bool($val) ? ($val ? 1 : 0) : $val;
            }
        } elseif ($op === 'in' && is_array($val)) {
            if (count($val) === 0) {
                $clauses[] = '1 = 0';
            } else {
                $ph = implode(', ', array_fill(0, count($val), '?'));
                $clauses[] = "`$col` IN ($ph)";
                foreach ($val as $item) $params[] = $item;
            }
        } elseif ($op === 'ilike') {
            $clauses[] = "LOWER(`$col`) LIKE LOWER(?)";
            $params[] = (string)$val;
        } elseif ($op === 'gte') {
            $clauses[] = "`$col` >= ?";
            $params[] = $val;
        } elseif ($op === 'lte') {
            $clauses[] = "`$col` <= ?";
            $params[] = $val;
        }
    }
    return count($clauses) > 0 ? (' WHERE ' . implode(' AND ', $clauses)) : '';
}

// Health check
if ($_SERVER['REQUEST_METHOD'] === 'GET' && isset($_GET['health'])) {
    json_out(['ok' => true, 'engine' => 'Hostinger MariaDB', 'database' => 'u858426488_eMoI7']);
}

$body = json_decode(file_get_contents('php://input'), true);
if (!is_array($body)) {
    json_out(['data' => null, 'error' => ['message' => 'Invalid JSON request body']], 400);
}

$op    = (string)($body['op'] ?? 'select');
$table = (string)($body['table'] ?? '');

if (!in_array($table, $ALLOWED_TABLES, true)) {
    json_out(['data' => null, 'error' => ['message' => "Table not allowed: $table"]], 400);
}

$validCols = get_table_columns($pdo, $table);
$meta      = $schemaMeta[$table] ?? ['jsonCols' => [], 'boolCols' => [], 'intCols' => []];

try {
    // SELECT
    if ($op === 'select') {
        $params = [];
        $where = build_where($body['filters'] ?? [], $validCols, $params);

        $orderSql = '';
        if (!empty($body['order']) && is_array($body['order'])) {
            $orderParts = [];
            foreach ($body['order'] as $ord) {
                $ocol = (string)($ord['col'] ?? '');
                if (in_array($ocol, $validCols, true)) {
                    $dir = !empty($ord['ascending']) ? 'ASC' : 'DESC';
                    $orderParts[] = "`$ocol` $dir";
                }
            }
            if (count($orderParts) > 0) {
                $orderSql = ' ORDER BY ' . implode(', ', $orderParts);
            }
        }

        $limitSql = '';
        if (isset($body['range']) && is_array($body['range']) && count($body['range']) === 2) {
            $from = max(0, (int)$body['range'][0]);
            $to   = max($from, (int)$body['range'][1]);
            $cnt  = $to - $from + 1;
            $limitSql = " LIMIT $cnt OFFSET $from";
        } elseif (isset($body['limit']) && is_numeric($body['limit'])) {
            $limitSql = ' LIMIT ' . max(1, (int)$body['limit']);
        }

        $sql = "SELECT * FROM `$table`$where$orderSql$limitSql";
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $rows = array_map(fn($r) => hydrate_row($r, $meta), $stmt->fetchAll());

        $count = null;
        if (!empty($body['count'])) {
            $cStmt = $pdo->prepare("SELECT COUNT(*) FROM `$table`$where");
            $cStmt->execute($params);
            $count = (int)$cStmt->fetchColumn();
        }

        if (!empty($body['single'])) {
            if (count($rows) === 0) {
                json_out(['data' => null, 'error' => ['message' => 'Row not found', 'code' => 'PGRST116']]);
            }
            json_out(['data' => $rows[0], 'count' => $count, 'error' => null]);
        }
        if (!empty($body['maybeSingle'])) {
            json_out(['data' => $rows[0] ?? null, 'count' => $count, 'error' => null]);
        }

        json_out(['data' => $rows, 'count' => $count, 'error' => null]);
    }

    // INSERT or UPSERT
    if ($op === 'insert' || $op === 'upsert') {
        $rows = $body['rows'] ?? [];
        if (!is_array($rows)) $rows = [$rows];
        if (isset($rows['id']) || !isset($rows[0])) {
            $rows = [$rows];
        }

        $savedRows = [];
        $pdo->beginTransaction();
        foreach ($rows as $row) {
            if (!is_array($row)) continue;
            if (in_array('id', $validCols, true) && empty($row['id'])) {
                $row['id'] = uuidv4();
            }
            if (in_array('created_at', $validCols, true) && empty($row['created_at'])) {
                $row['created_at'] = gmdate('Y-m-d\TH:i:s\Z');
            }
            if (in_array('updated_at', $validCols, true) && empty($row['updated_at'])) {
                $row['updated_at'] = gmdate('Y-m-d\TH:i:s\Z');
            }

            $cols = [];
            $vals = [];
            foreach ($row as $k => $v) {
                if (in_array($k, $validCols, true)) {
                    $cols[] = $k;
                    $vals[] = dehydrate_value($v, $k, $meta);
                }
            }
            if (count($cols) === 0) continue;

            $colList = implode(', ', array_map(fn($c) => "`$c`", $cols));
            $phList  = implode(', ', array_fill(0, count($cols), '?'));

            if ($op === 'upsert') {
                $updates = implode(', ', array_map(fn($c) => "`$c` = VALUES(`$c`)", $cols));
                $sql = "INSERT INTO `$table` ($colList) VALUES ($phList) ON DUPLICATE KEY UPDATE $updates";
            } else {
                $sql = "INSERT INTO `$table` ($colList) VALUES ($phList)";
            }

            $stmt = $pdo->prepare($sql);
            $stmt->execute($vals);

            if (!empty($row['id'])) {
                $fStmt = $pdo->prepare("SELECT * FROM `$table` WHERE `id` = ? LIMIT 1");
                $fStmt->execute([$row['id']]);
                $fetched = $fStmt->fetch();
                if ($fetched) $savedRows[] = hydrate_row($fetched, $meta);
            }
        }
        $pdo->commit();

        if (!empty($body['single'])) {
            json_out(['data' => $savedRows[0] ?? null, 'error' => null]);
        }
        json_out(['data' => $savedRows, 'error' => null]);
    }

    // UPDATE
    if ($op === 'update') {
        $values = $body['values'] ?? [];
        if (!is_array($values) || count($values) === 0) {
            json_out(['data' => [], 'error' => null]);
        }
        if (in_array('updated_at', $validCols, true) && !isset($values['updated_at'])) {
            $values['updated_at'] = gmdate('Y-m-d\TH:i:s\Z');
        }

        $setParts = [];
        $params = [];
        foreach ($values as $k => $v) {
            if (in_array($k, $validCols, true)) {
                $setParts[] = "`$k` = ?";
                $params[] = dehydrate_value($v, $k, $meta);
            }
        }
        if (count($setParts) === 0) {
            json_out(['data' => [], 'error' => null]);
        }

        $whereParams = [];
        $where = build_where($body['filters'] ?? [], $validCols, $whereParams);
        if ($where === '') {
            json_out(['data' => null, 'error' => ['message' => 'Refusing unrestricted UPDATE without filter']], 400);
        }

        $sql = "UPDATE `$table` SET " . implode(', ', $setParts) . $where;
        $stmt = $pdo->prepare($sql);
        $stmt->execute(array_merge($params, $whereParams));

        $fStmt = $pdo->prepare("SELECT * FROM `$table`$where");
        $fStmt->execute($whereParams);
        $rows = array_map(fn($r) => hydrate_row($r, $meta), $fStmt->fetchAll());

        if (!empty($body['single'])) {
            json_out(['data' => $rows[0] ?? null, 'error' => null]);
        }
        json_out(['data' => $rows, 'error' => null]);
    }

    // DELETE
    if ($op === 'delete') {
        $params = [];
        $where = build_where($body['filters'] ?? [], $validCols, $params);
        if ($where === '') {
            json_out(['data' => null, 'error' => ['message' => 'Refusing unrestricted DELETE without filter']], 400);
        }
        $stmt = $pdo->prepare("DELETE FROM `$table`$where");
        $stmt->execute($params);
        json_out(['data' => [], 'error' => null]);
    }

    json_out(['data' => null, 'error' => ['message' => "Unsupported op: $op"]], 400);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    json_out(['data' => null, 'error' => ['message' => $e->getMessage()]], 500);
}
