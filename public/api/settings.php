<?php
/**
 * Polaris Integrated & GeoSolutions (PIGL)
 * Native Hostinger Site Settings API Handler
 */
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With");
header("Content-Type: application/json; charset=UTF-8");
header("Cache-Control: no-cache, no-store, must-revalidate");

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit(); }

require_once __DIR__ . '/_hostinger_helper.php';
$storage_file = 'config/site_settings.json';

$default_settings = [
    'phone' => '+234 809 708 1333',
    'phone_raw' => '+2348097081333',
    'emergency_line' => '+234 803 708 1333',
    'whatsapp_number' => '+234 809 708 1333',
    'whatsapp_url' => 'https://wa.me/2348097081333',
    'email_info' => 'hello@polarisigl.com',
    'email_support' => 'support@polarisigl.com',
    'email_inquiries' => 'inquiries@polarisigl.com',
    'email_procurement' => 'procurement@polarisigl.com',
    'email_careers' => 'careers@polarisigl.com',
    'address_hq' => '#3, Diamond Close, Castle & Green Estate, Off Eneka Link Road, Port Harcourt, Rivers State, Nigeria',
    'address_short' => '#3, Diamond Close, Port Harcourt, Rivers State, Nigeria',
    'linkedin_url' => 'https://www.linkedin.com/company/polarisigl/',
    'youtube_url' => 'https://www.youtube.com/@polarisigl',
    'stat_years_experience' => '15+',
    'stat_safe_hours' => '500k+',
    'stat_completed_projects' => '120+',
    'general_application_enabled' => false,
];

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
    $saved = pigl_read_config_json($storage_file);
    $settings = is_array($saved) ? array_merge($default_settings, $saved) : $default_settings;
    echo json_encode(['success' => true, 'settings' => $settings]);
    exit();
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'error' => 'Invalid JSON payload']);
        exit();
    }
    $saved = pigl_read_config_json($storage_file);
    $current = is_array($saved) ? array_merge($default_settings, $saved) : $default_settings;
    $incoming = isset($input['settings']) && is_array($input['settings']) ? $input['settings'] : $input;
    $updated = array_merge($current, $incoming);
    $updated['updated_at'] = gmdate('Y-m-d\TH:i:s\Z');
    pigl_write_config_json($storage_file, $updated);
    echo json_encode(['success' => true, 'settings' => $updated]);
    exit();
}

http_response_code(405);
echo json_encode(['success' => false, 'error' => 'Method not allowed']);
