<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger Client Logos API Handler
 */
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

require_once __DIR__ . '/_hostinger_helper.php';
$storage_file = 'config/client_logos.json';

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $saved = pigl_read_config_json($storage_file);
    echo json_encode(['success' => true, 'clients' => is_array($saved) ? $saved : []]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid JSON payload']);
        exit();
    }
    $clients = isset($input['clients']) && is_array($input['clients']) ? $input['clients'] : $input;
    pigl_write_config_json($storage_file, $clients);
    echo json_encode(['success' => true, 'clients' => $clients]);
    exit();
}

http_response_code(405);
echo json_encode(['success' => false, 'error' => 'Method not allowed']);
