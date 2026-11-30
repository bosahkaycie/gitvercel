<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger Page Headers API Handler
 */
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

require_once __DIR__ . '/_hostinger_helper.php';
$storage_file = 'config/page_headers.json';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $saved = pigl_read_config_json($storage_file);
    echo json_encode(['success' => true, 'headers' => is_array($saved) ? $saved : []]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid JSON payload']);
        exit();
    }
    $headers = isset($input['headers']) && is_array($input['headers']) ? $input['headers'] : $input;
    pigl_write_config_json($storage_file, $headers);
    echo json_encode(['success' => true, 'headers' => $headers]);
    exit();
}

http_response_code(405);
echo json_encode(['success' => false, 'error' => 'Method not allowed']);
