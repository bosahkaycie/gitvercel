<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger Company Profile Document API Handler
 */
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

require_once __DIR__ . '/_hostinger_helper.php';
$storage_file = 'config/company_profile.json';

$default_document = [
    'id' => 'doc-company-profile-default',
    'title' => 'PIGL Corporate Capabilities & Company Profile',
    'description' => 'Comprehensive technical profile detailing Polaris Integrated & GeoSolutions Limited (PIGL) engineering capabilities, equipment fleet, ISO 9001 & 45001 certifications, and project track record across Nigeria.',
    'file_url' => 'https://polarisigl.com/storage/documents/company-profile/PIGL_Company_Profile.pdf',
    'file_name' => 'PIGL_Company_Profile.pdf',
    'file_size' => 11495424,
    'version' => '2026.1',
    'is_active' => true,
    'download_count' => 0,
    'view_count' => 0,
    'updated_at' => gmdate('Y-m-d\TH:i:s\Z'),
];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $doc = pigl_read_config_json($storage_file) ?: $default_document;
    if (!empty($doc['file_url'])) {
        $doc['file_url'] = str_replace(
            'https://jbldpfvceacfonkzzhig.supabase.co/storage/v1/object/public/',
            'https://polarisigl.com/storage/',
            $doc['file_url']
        );
    }
    echo json_encode(['success' => true, 'document' => $doc]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid JSON payload']);
        exit();
    }
    $current = pigl_read_config_json($storage_file) ?: $default_document;
    $action = $input['action'] ?? 'save';

    if ($action === 'increment_download') {
        $current['download_count'] = ((int)($current['download_count'] ?? 0)) + 1;
        pigl_write_config_json($storage_file, $current);
        echo json_encode(['success' => true, 'document' => $current]);
        exit();
    }
    if ($action === 'increment_view') {
        $current['view_count'] = ((int)($current['view_count'] ?? 0)) + 1;
        pigl_write_config_json($storage_file, $current);
        echo json_encode(['success' => true, 'document' => $current]);
        exit();
    }

    $incoming = isset($input['document']) && is_array($input['document']) ? $input['document'] : $input;
    $updated = array_merge($current, $incoming);
    $updated['updated_at'] = gmdate('Y-m-d\TH:i:s\Z');
    pigl_write_config_json($storage_file, $updated);
    echo json_encode(['success' => true, 'document' => $updated]);
    exit();
}

http_response_code(405);
echo json_encode(['success' => false, 'error' => 'Method not allowed']);
