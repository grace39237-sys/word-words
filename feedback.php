<?php
// Feedback collector for WordWords flashcards
// Saves reports to feedback.json (one per line)
header('Content-Type: application/json');

$raw = file_get_contents('php://input');
$data = json_decode($raw, true);

if (!$data || empty($data['word']) || empty($data['types'])) {
    echo json_encode(['ok' => false, 'error' => 'invalid']);
    exit;
}

$entry = [
    'word' => substr($data['word'], 0, 100),
    'pack' => substr($data['pack'] ?? '', 0, 100),
    'types' => $data['types'],
    'note' => substr($data['note'] ?? '', 0, 500),
    'ts' => $data['ts'] ?? date('c'),
    'ip' => $_SERVER['REMOTE_ADDR'] ?? ''
];

$file = __DIR__ . '/feedback.json';
file_put_contents($file, json_encode($entry, JSON_UNESCAPED_UNICODE) . "\n", FILE_APPEND | LOCK_EX);

echo json_encode(['ok' => true]);
