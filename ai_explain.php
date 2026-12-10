<?php
/* WordWords AI word explanation proxy (NVIDIA) — server-side only.
 * The API key lives ONLY in mango_key.php on the server. It is never sent
 * to the browser and never appears in any .js file.
 *
 * === SETUP (Won: 서버에서 mango_key.php에 이 한 줄만 추가하세요) ===
 * define('NVIDIA_API_KEY', '여기에 NVIDIA 키');
 * 기존 Gemini 키 줄은 그대로 두면 됩니다 (이 파일은 NVIDIA 키만 읽습니다).
 * 다른 무료 모델로 바꾸려면 아래 NVIDIA_MODEL 줄의 모델 이름만 바꾸면 됩니다.
 * 모델 ID는 NVIDIA 공식 카탈로그(build.nvidia.com) 예제 기준 확정값입니다.
 * thinking은 chat_template_kwargs로 꺼서 직접 답변만 받습니다.
 */
// The API key lives in mango_key.php (uploaded ONCE, never re-staged).
// Mu never uploads that file, so updating this file never wipes the key.
// If the key file is missing, the key stays empty and requests fail fast
// with the "not ready" message below.
if (file_exists(__DIR__ . '/mango_key.php')) require __DIR__ . '/mango_key.php';
if (!defined('NVIDIA_API_KEY')) define('NVIDIA_API_KEY', '');
define('NVIDIA_MODEL', 'nvidia/nemotron-3.5-lightning-30b-a3b');

header('Content-Type: application/json; charset=utf-8');

function ai_fail($msg) {
  http_response_code(200); // keep the client-side handling simple; body carries the error
  echo json_encode(['error' => $msg]);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') ai_fail('POST only.');
if (NVIDIA_API_KEY === '') ai_fail('Mango is not ready yet. Try again later.');

/* ---------- rate limit ----------
 * Without a limit anyone could call this file in a loop and use up the NVIDIA key's quota.
 * Per visitor (IP, stored only as a hash): 20 questions per 10 minutes, 150 per day.
 * For the whole site: 3000 per day. Counts live in small files outside the web folder
 * when possible. If nothing can be written, requests are allowed (never block children
 * because of a server folder problem). */
define('AI_LIMIT_SHORT', 20);       // per visitor in 10 minutes
define('AI_LIMIT_DAY', 150);        // per visitor per day
define('AI_LIMIT_SITE_DAY', 3000);  // whole site per day
function ai_rate_dir() {
  foreach ([sys_get_temp_dir() . '/wordwords_mango_rate', __DIR__ . '/mango_rate'] as $d) {
    if (is_dir($d) || @mkdir($d, 0700, true)) {
      if (is_writable($d)) {
        // in the web folder: make sure the count files cannot be listed or read
        if (strpos($d, __DIR__) === 0 && !file_exists($d . '/index.php')) @file_put_contents($d . '/index.php', "<?php http_response_code(404);\n");
        return $d;
      }
    }
  }
  return '';
}
// add one hit to a counter file; returns the hits inside the window (including this one)
function ai_rate_hit($file, $window, $now) {
  $fh = @fopen($file, 'c+');
  if (!$fh) return 0;
  @flock($fh, LOCK_EX);
  $times = json_decode((string)stream_get_contents($fh), true);
  if (!is_array($times)) $times = [];
  $times = array_values(array_filter($times, function ($t) use ($now, $window) { return is_int($t) && $t > $now - $window; }));
  $times[] = $now;
  ftruncate($fh, 0); rewind($fh);
  fwrite($fh, json_encode($times));
  fflush($fh); @flock($fh, LOCK_UN); fclose($fh);
  return count($times);
}
function ai_rate_check() {
  $dir = ai_rate_dir();
  if ($dir === '') return;
  $now = time();
  $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
  $id = substr(hash('sha256', 'wordwords|' . $ip), 0, 32);
  $day = date('Ymd', $now);
  // occasionally remove old count files
  if (mt_rand(1, 200) === 1) {
    foreach ((array)glob($dir . '/*.json') as $f) { if (@filemtime($f) < $now - 2 * 86400) @unlink($f); }
  }
  if (ai_rate_hit($dir . '/site_' . $day . '.json', 86400, $now) > AI_LIMIT_SITE_DAY) {
    ai_fail('Mango is resting for today. Try again tomorrow.');
  }
  $short = ai_rate_hit($dir . '/s_' . $id . '.json', 600, $now);
  if ($short > AI_LIMIT_SHORT) ai_fail('Mango needs a short rest. Try again in a few minutes.');
  if (ai_rate_hit($dir . '/d_' . $id . '_' . $day . '.json', 86400, $now) > AI_LIMIT_DAY) {
    ai_fail('Mango is resting for today. Try again tomorrow.');
  }
}

// Models sometimes wrap JSON in ```json fences, or (reasoning models) put a
// <think> trace before the answer; strip both before decoding.
function ai_json($text) {
  $text = trim((string)$text);
  $text = preg_replace('/<think>.*?<\/think>/s', '', $text);
  $text = preg_replace('/^```(?:json)?\s*/', '', $text);
  $text = preg_replace('/\s*```$/', '', $text);
  return json_decode(trim($text), true);
}

// One OpenAI-compatible chat call. Returns the assistant text, or '' on failure.
function ai_chat($system, $user, $maxTokens) {
  $payload = [
    'model' => NVIDIA_MODEL,
    'messages' => [
      ['role' => 'system', 'content' => $system],
      ['role' => 'user', 'content' => $user],
    ],
    'temperature' => 0.3,
    'max_tokens' => $maxTokens,
    'response_format' => ['type' => 'json_object'],
    // Lightning reasons by default; ask for a direct answer instead.
    'chat_template_kwargs' => ['enable_thinking' => false],
  ];
  $ch = curl_init('https://integrate.api.nvidia.com/v1/chat/completions');
  curl_setopt_array($ch, [
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
      'Content-Type: application/json',
      'Authorization: Bearer ' . NVIDIA_API_KEY,
    ],
    CURLOPT_POSTFIELDS => json_encode($payload),
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_TIMEOUT => 60,
  ]);
  $resp = curl_exec($ch);
  $http = curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  if ($resp === false || $http !== 200) return '';
  $decoded = json_decode($resp, true);
  return $decoded['choices'][0]['message']['content'] ?? '';
}

$raw = file_get_contents('php://input', false, null, 0, 10000);
$in = json_decode((string)$raw, true);
if (!is_array($in)) ai_fail('No input given.');
ai_rate_check();

// Question mode (subject quiz): explain what the question is asking.
// NEVER the answer. Handled here and exits; word mode below is untouched.
if (isset($in['mode']) && $in['mode'] === 'question') {
  if (!isset($in['question'])) ai_fail('No question given.');
  $question = trim((string)$in['question']);
  // Chip questions come from our own quiz bank (trusted): length check only.
  // the longest question in the quiz bank is about 730 characters
  if ($question === '' || strlen($question) > 1000) {
    ai_fail('That question looks odd. Try again.');
  }
  // The quiz bank type (sent by the client) picks type-specific guidance,
  // so the explanation says what the child must DO for this kind of
  // question instead of a generic "choose the correct word".
  $qtype = isset($in['type']) ? substr(preg_replace('/[^a-z_]/', '', strtolower((string)$in['type'])), 0, 40) : '';
  $qguides = [
    'multiple_choice' => 'Guide for a multiple-choice question: say what the child must choose between (for example: which word means something, which sentence is correct) and what the right choice must do, WITHOUT saying which option is correct.',
    'multi_select' => 'Guide for a multi-select question: more than one answer can be right. Say what EACH correct choice must do, WITHOUT saying which choices are correct.',
    'fill_blank' => 'Guide for a fill-in-the-blank question: say what KIND of word must go in the blank (for example: an adverb, a describing word, a past form) and what it must describe or do in the sentence. If a word is given in brackets, say the child must change that word into the needed form. Do NOT write the missing word.',
    'true_false' => 'Guide for a true-or-false question: say what fact the child must check, and what would make the sentence true or false, WITHOUT saying whether it is true or false.',
    'categorization' => 'Guide for a sorting question: say the groups the words must be sorted into and what makes a word belong to each group, WITHOUT sorting any word for the child.',
    'matching' => 'Guide for a matching question: say what must match what (for example: words to their meanings) and how the child can tell a good match, WITHOUT giving any pair.',
    'sequencing' => 'Guide for an ordering question: say what order the child must find (for example: time order, size order, story order) and what clue shows the order, WITHOUT giving the order.',
    'comprehension' => 'Guide for a passage question: say what the child must find in the passage and what they must answer about it, WITHOUT giving the answer.',
    '' => 'Guide: say what KIND of word or form is needed and what it must do in the sentence. Do NOT just say "choose the correct word" or "fill the blank" - that explains nothing.',
  ];
  $qguide = isset($qguides[$qtype]) ? $qguides[$qtype] : $qguides[''];
  $qsystem = 'You are a kind English teacher for Ugandan primary school children (ages 7-13). '
    . 'When given a quiz question, reply with a JSON object with exactly one field: '
    . '"explanation" (in easy English, A1-A2 level, 1 to 2 short sentences, explaining what the question is asking the child to do). '
    . 'You must NEVER write the answer, the correct option, or the missing word itself. '
    . 'A small hint is allowed: you may tell the child what kind of word to look for, or what part of the sentence to look at first. No other text. '
    . $qguide;
  $qtext = ai_chat($qsystem, $question, 800);
  if ($qtext === '') ai_fail('Could not reach the AI service. Try again later.');
  $qobj = ai_json($qtext);
  if (!is_array($qobj) || empty($qobj['explanation'])) {
    ai_fail('The AI answer was unclear. Try again.');
  }
  echo json_encode(['explanation' => (string)$qobj['explanation']]);
  exit;
}

// Ask mode (free input): answer the question directly in simple English.
if (isset($in['mode']) && $in['mode'] === 'ask') {
  if (!isset($in['text'])) ai_fail('No question given.');
  $ask = trim((string)$in['text']);
  // Free questions: letters, digits, spaces, simple punctuation, math symbols, blanks. Max 300 chars.
  if ($ask === '' || strlen($ask) > 300 || !preg_match("/^[a-zA-Z0-9][a-zA-Z0-9'\\- .,?!:;()+*=\\/%×÷<>_]*$/u", $ask)) {
    ai_fail('That looks odd. Try a simple word or question.');
  }
  $asystem = 'You are a kind English teacher for Ugandan primary school children (ages 7-13). '
    . 'Answer the question in very simple English (A1-A2 level) in 3 to 5 sentences. '
    . 'Use everyday examples from Uganda when you can: school, home, farm, market, family. '
    . 'Reply with a JSON object with exactly one field: "answer". No other text.';
  $atext = ai_chat($asystem, $ask, 1500);
  if ($atext === '') ai_fail('Could not reach the AI service. Try again later.');
  $aobj = ai_json($atext);
  if (!is_array($aobj) || empty($aobj['answer'])) {
    ai_fail('The AI answer was unclear. Try again.');
  }
  echo json_encode(['answer' => (string)$aobj['answer']]);
  exit;
}

if (!isset($in['word'])) ai_fail('No word given.');
$word = strtolower(trim((string)$in['word']));
// Only plain English words: letters, apostrophe, hyphen, spaces. Max 40 chars.
if ($word === '' || strlen($word) > 40 || !preg_match("/^[a-z][a-z'\\- ]*$/", $word)) {
  ai_fail('That word looks odd. Try a simple English word.');
}
if (NVIDIA_API_KEY === '') ai_fail('AI is not set up yet.');

$system = 'You are a kind English teacher for Ugandan primary school children (ages 7-13). '
  . 'When given an English word, reply with a JSON object with exactly two fields: '
  . '"definition" (a very simple explanation in easy English, A1-A2 level, max 15 words, '
  . 'and it must NOT contain the word itself or its forms) and '
  . '"example" (one short, simple sentence, max 12 words, that uses the word, about everyday '
  . 'life in Uganda: school, home, farm, market, family). No other text.';

$text = ai_chat($system, $word, 800);
if ($text === '') ai_fail('Could not reach the AI service. Try again later.');
$obj = ai_json($text);
if (!is_array($obj) || empty($obj['definition']) || empty($obj['example'])) {
  ai_fail('The AI answer was unclear. Try again.');
}
echo json_encode([
  'definition' => (string)$obj['definition'],
  'example' => (string)$obj['example'],
]);
