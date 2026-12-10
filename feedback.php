<?php
// Feedback collector for WordWords (flashcard word reports + subject quiz question reports).
//
// Reports are saved one JSON object per line in feedback_data.php. That file starts with a
// PHP line that stops the server from ever sending its contents to a browser, so the
// reports (which include IP addresses) cannot be downloaded from the website.
// Read it over FTP/SSH: skip the first line, every other line is one report.
// (The old public feedback.json is moved into feedback_data.php and deleted on first use.)
header('Content-Type: application/json');

function fb_fail($msg) {
    echo json_encode(['ok' => false, 'error' => $msg]);
    exit;
}
// plain text only, cut to a maximum length
function fb_str($v, $max) {
    if (!is_string($v) && !is_int($v) && !is_float($v)) return '';
    $v = trim((string)$v);
    return function_exists('mb_substr') ? mb_substr($v, 0, $max, 'UTF-8') : substr($v, 0, $max);
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') fb_fail('POST only');

$raw = file_get_contents('php://input', false, null, 0, 20000);
$data = json_decode((string)$raw, true);
if (!is_array($data)) fb_fail('invalid');

// report types: a short list of short words (e.g. "photo", "typo")
$types = [];
if (isset($data['types']) && is_array($data['types'])) {
    foreach (array_slice($data['types'], 0, 10) as $t) {
        $t = preg_replace('/[^a-z_]/', '', strtolower(fb_str($t, 30)));
        if ($t !== '') $types[] = $t;
    }
}
if (!$types) fb_fail('invalid');

$entry = null;
if (!empty($data['word'])) {
    // flashcard report
    $entry = [
        'word' => fb_str($data['word'], 100),
        'pack' => fb_str($data['pack'] ?? '', 100),
    ];
} elseif (!empty($data['question_id'])) {
    // subject quiz report (these used to be refused because they carry no "word")
    $entry = [
        'question_id' => fb_str($data['question_id'], 60),
        'question' => fb_str($data['question'] ?? '', 800),
        'grade' => fb_str($data['grade'] ?? '', 20),
        'unit' => fb_str($data['unit'] ?? '', 120),
        'type' => fb_str($data['type'] ?? '', 40),
    ];
}
if (!$entry || ($entry['word'] ?? $entry['question_id']) === '') fb_fail('invalid');

$entry['types'] = $types;
$entry['note'] = fb_str($data['note'] ?? '', 500);
$entry['ts'] = date('c');
$entry['ip'] = $_SERVER['REMOTE_ADDR'] ?? '';

$file = __DIR__ . '/feedback_data.php';
$guard = "<?php http_response_code(404); exit; ?>\n";
if (!file_exists($file)) {
    $start = $guard;
    // move the old public feedback.json (if any) into the protected file, then delete it
    $old = __DIR__ . '/feedback.json';
    if (is_file($old)) {
        $oldText = (string)file_get_contents($old);
        if ($oldText !== '' && substr($oldText, -1) !== "\n") $oldText .= "\n";
        $start .= $oldText;
    }
    if (file_put_contents($file, $start, LOCK_EX) !== false && isset($old) && is_file($old)) @unlink($old);
}
// keep the file a sensible size (about 5 MB)
if (@filesize($file) > 5000000) fb_fail('full');

if (file_put_contents($file, json_encode($entry, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX) === false) {
    fb_fail('write');
}
echo json_encode(['ok' => true]);
