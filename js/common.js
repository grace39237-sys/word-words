'use strict';
/* WordWords - vocabulary web app. Vanilla JS, no dependencies. */
/* common.js: global state, helpers, storage, navigation, audio engine, init */

/* ---------- global state ---------- */
var WORDS = [];
var CLASSW = null; // class-word mode word list (null = oxford mode)
function W() { return CLASSW || WORDS; }
var PACKS = [];

var SUBJECTS = [
  { id: 'classword', name: 'Class Word', icon: '🏫', tone: 'yellow', desc: 'KG · P1–P7' },
  { id: 'plus', name: 'Oxford Plus', icon: '📚', tone: 'mint', desc: '7,088 words' },
  { id: 'studybooks', name: 'Study Books', icon: '📖', tone: 'peach', desc: 'Read and learn' },
  { id: 'quizhub', name: 'Quiz', icon: '📝', tone: 'pink', desc: 'P1–P7 · 4 subjects' },
  { id: 'stories', name: 'Stories', icon: '🦊', tone: 'sun', desc: "Aesop's fables" },
  { id: 'bible', name: 'Bible', icon: '✝️', tone: 'lilac', desc: '39 stories' },
  { id: 'library', name: 'Library', icon: '📕', tone: 'sky', desc: 'Story books' }
];
/* The four subject quizzes now live inside the Quiz tile on the home screen. */
var QUIZ_SUBJECTS = [
  { id: 'english', name: 'English', icon: '📝', tone: 'pink', desc: 'Grammar + reading' },
  { id: 'math', name: 'Math', icon: '🔢', tone: 'mint', desc: 'P1–P7' },
  { id: 'social', name: 'Social Studies', icon: '🌍', tone: 'sun', desc: 'P1–P7' },
  { id: 'science', name: 'Science', icon: '🔬', tone: 'lilac', desc: 'P1–P7' }
];
var GRADES = [
  { id: 'kg', name: 'Kindergarten', short: 'Kindergarten' },
  { id: 'p1', name: 'Primary 1', short: 'P.1' },
  { id: 'p2', name: 'Primary 2', short: 'P.2' },
  { id: 'p3', name: 'Primary 3', short: 'P.3' },
  { id: 'p4', name: 'Primary 4', short: 'P.4' },
  { id: 'p5', name: 'Primary 5', short: 'P.5' },
  { id: 'p6', name: 'Primary 6', short: 'P.6' },
  { id: 'p7', name: 'Primary 7', short: 'P.7' }
];
var DATA_OK = false;
var DATA_STATE = 'loading';       // words.json + packs.json: 'loading' | 'ok' | 'fail'
var CLASSWORDS_STATE = 'loading'; // class_words.json: 'loading' | 'ok' | 'fail'
var CURR = null; // curriculum data (grades p1-p7 x 4 subjects)
var CLASSWORDS = null; // class words: {KG:[...], P1:[...], ...}
var SUBJ2CURR = { english: 'english', math: 'mathematics', social: 'sst', science: 'science' };
var curSubject = null;
var curGrade = null;
var curUnit = null;
var curPack = null;
var cardOrder = [];
var cardIdx = 0;
var cardFlipped = false;
var quiz = null; // {qs:[], qi:0, score:0, answered:false}
var lastQType = 'picture';
var retryAction = function () { startQuiz(lastQType); }; // what the result screen's main button does

/* ---------- helpers ---------- */
function $(id) { return document.getElementById(id); }
function shuffleArr(a) {
  for (var i = a.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}
function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function toast(msg) {
  var t = $('toast');
  t.classList.remove('mtoast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(t._timer);
  t._timer = setTimeout(function () { t.hidden = true; }, 2600);
}

/* ---------- storage ---------- */
/* "I know it" progress.
   Old format (wsp_master_<id>): positions in the word list. Those break when words are added
   to or reordered in the data files, so progress is now saved as the words themselves
   (wsp_mw_<id>). getMastered/setMastered still speak in positions of the pack's list, so
   the rest of the app is unchanged; old saves are converted the first time the words are loaded. */
function masterKey(id) { return 'wsp_master_' + id; }
function masterWordsKey(id) { return 'wsp_mw_' + id; }
function bestKey(id) { return 'wsp_best_' + id; }
/* the word list a pack id counts in, and the positions that belong to it */
function packWordList(id) {
  if (/^p\d+$/.test(id)) {
    if (!DATA_OK || !WORDS.length) return null;
    var pk = null;
    for (var i = 0; i < PACKS.length; i++) if (PACKS[i].id === id) { pk = PACKS[i]; break; }
    return pk ? { list: WORDS, from: pk.from, to: Math.min(pk.to, WORDS.length) } : null;
  }
  if (!CLASSWORDS) return null;
  var m = /^cw-kg-(.+)$/.exec(id);
  if (m) {
    var tw = (CLASSWORDS.KG || []).filter(function (w) { return w.topic === m[1]; });
    return { list: tw, from: 0, to: tw.length };
  }
  m = /^cw-(kg|p[1-7])$/.exec(id);
  if (m) { var l = CLASSWORDS[m[1].toUpperCase()] || []; return { list: l, from: 0, to: l.length }; }
  return null;
}
function wordKey(w) { return String(w).toLowerCase(); }
function readMasteredWords(id, pl) {
  try {
    var v = localStorage.getItem(masterWordsKey(id));
    if (v !== null) return JSON.parse(v) || [];
  } catch (e) { return []; }
  // first time with the new format: convert the old positions while the data is here
  var old = [];
  try { old = JSON.parse(localStorage.getItem(masterKey(id)) || '[]') || []; } catch (e) { old = []; }
  if (!pl) return null; // data not loaded yet: cannot convert
  var words = [];
  old.forEach(function (i) { var w = pl.list[i]; if (w && w.w && words.indexOf(wordKey(w.w)) === -1) words.push(wordKey(w.w)); });
  try { localStorage.setItem(masterWordsKey(id), JSON.stringify(words)); } catch (e) {}
  return words;
}
function getMastered(id) {
  var pl = packWordList(id);
  var words = readMasteredWords(id, pl);
  if (!pl || words === null) {
    // data not loaded yet: old positions are the best guess
    try { return JSON.parse(localStorage.getItem(masterKey(id)) || '[]') || []; } catch (e) { return []; }
  }
  var set = {};
  words.forEach(function (w) { set[w] = 1; });
  var out = [];
  for (var i = pl.from; i < pl.to; i++) { var w = pl.list[i]; if (w && w.w && set[wordKey(w.w)]) out.push(i); }
  return out;
}
function setMastered(id, arr) {
  var pl = packWordList(id);
  if (!pl) { try { localStorage.setItem(masterKey(id), JSON.stringify(arr)); } catch (e) {} return; }
  var words = [];
  arr.forEach(function (i) { var w = pl.list[i]; if (w && w.w && words.indexOf(wordKey(w.w)) === -1) words.push(wordKey(w.w)); });
  try { localStorage.setItem(masterWordsKey(id), JSON.stringify(words)); } catch (e) {}
}
function getBest(id) { try { return parseInt(localStorage.getItem(bestKey(id)) || '0', 10) || 0; } catch (e) { return 0; } }
function setBest(id, v) { try { localStorage.setItem(bestKey(id), String(v)); } catch (e) {} }
function canShowImg() {
  // In the Windows app (file://) all images are bundled locally, so they
  // show even when offline. On the website they need the network.
  if (location.protocol === 'file:') return true;
  return navigator.onLine;
}

/* ---------- navigation ---------- */
var VIEWS = ['home', 'quizhub', 'grades', 'books', 'units', 'unitcoming', 'coming', 'oxford', 'classword', 'mode', 'cards', 'quiz', 'match', 'result', 'stories', 'storybook', 'bible', 'reader', 'sq_grades', 'sq_terms', 'sq_units', 'sq_types', 'sq_quiz', 'sq_result'];
var BACKTO = { quizhub: 'home', books: 'home', grades: 'home', units: 'grades', unitcoming: 'units', coming: 'grades', oxford: 'home', classword: 'home', mode: 'oxford', cards: 'mode', quiz: 'mode', match: 'mode', result: 'mode', stories: 'home', storybook: 'stories', bible: 'home', reader: 'home', sq_grades: 'quizhub', sq_terms: 'quizsubjects', sq_units: 'sq_terms', sq_types: 'sq_terms', sq_quiz: 'sq_terms', sq_result: 'sq_terms' };
function show(name) {
  try { stopAuto(); } catch (e) {}
  try { if (name !== 'storybook' && typeof sbStop === 'function') sbStop(); } catch (e) {}
  VIEWS.forEach(function (v) { $('view-' + v).hidden = (v !== name); });
  $('backBtn').hidden = (name === 'home');
  var titles = { storybook: '🦊 Stories', home: '📚 WordWords', quizhub: '📝 Quiz', grades: '🎒 Pick your class', books: '📖 Books', units: '📑 Units', unitcoming: '🚧 Coming soon', coming: '🚧 Coming soon', oxford: '📚 Oxford Plus', classword: '🏫 Class Word', mode: '📦 Level', cards: '🃏 Flashcards', quiz: '❓ Quiz', match: '🧩 Matching', result: '🏆 Result', stories: '📖 Stories', bible: '✝️ Bible', reader: '📖 Reading', sq_grades: '🔬 Science Quiz', sq_terms: '📅 Terms', sq_units: '📑 Units', sq_types: '❓ Question Types', sq_quiz: '❓ Quiz', sq_result: '🏆 Result' };
  // Reset to title mode (render functions can override with setTopCrumbs)
  var ac = $('appCrumbs');
  if (name === 'home') {
    // Home: centered branding
    $('appTitle').hidden = false;
    if (ac) ac.hidden = true;
    $('appTitle').textContent = '📚 WordWords';
    $('appTitle').style.textAlign = 'center';
    $('appTitle').style.width = '100%';
  } else {
    $('appTitle').hidden = false;
    $('appTitle').style.textAlign = '';
    $('appTitle').style.width = '';
    if (ac) ac.hidden = true;
    $('appTitle').textContent = titles[name] || '📚 WordWords';
  }
  window.scrollTo(0, 0);
}
function goBack() {
  try { stopAuto(); } catch (e) {}
  var cur = VIEWS.filter(function (v) { return !$('view-' + v).hidden; })[0];
  var to = BACKTO[cur] || 'home';
  if (cur === 'quizhub' && window.quizHubLevel === 'subjects') { openQuizHub(); return; }
  // in class-word mode, 'mode' goes back to the class grade list
  if (cur === 'mode' && CLASSW) { openClassWord(); return; }
  if (to === 'mode' && curPack) { openMode(curPack); }
  else if (to === 'oxford') { show('oxford'); renderOxford(); }
  else if (to === 'classword') { openClassWord(); }
  else if (to === 'units' && curSubject && curGrade) {
    var u = getUnits(curSubject, curGrade);
    if (u) renderUnits(curSubject, curGrade, u);
    else renderComing(curSubject, curGrade);
  }
  else if (to === 'grades' && curSubject) { renderGrades(curSubject); }
  else if (to === 'home') { show('home'); renderHome(); }
  else if (to === 'quizsubjects') {
    var qg = GRADES.filter(function (x) { return x.id === (typeof sqSel !== 'undefined' && sqSel.gradeId); })[0];
    if (qg) openQuizSubjects(qg); else openQuizHub();
  }
  else if (to === 'sq_terms' && typeof sqSel !== 'undefined' && sqSel.gradeId) { renderSQPick(sqSel.gradeId, sqSel.gradeName, true); }
  else if (to === 'quizhub') { openQuizHub(); }
  else show(to);
}

/* ---------- offline banner ---------- */
function updateOfflineBar() {
  // the Windows app (file://) has everything on the computer: no warning there
  $('offlinebar').hidden = navigator.onLine || location.protocol === 'file:';
  // Mango + problem reports need the server (forwarded to the live site when
  // online by the app's preload.js), so hide those buttons only while the
  // device has no network; they reappear when back online.
  var fb = $('btnFeedback'); if (fb) fb.hidden = !navigator.onLine;
  var qfb = $('sqFeedbackBtn'); if (qfb) qfb.hidden = !navigator.onLine;
  // the Library card links out to the library site, so it needs the network too
  var lt = $('libraryTile'); if (lt) lt.style.display = navigator.onLine ? '' : 'none';
}

/* ---------- audio ---------- */
var audioEl = null;
// Audio path: constructed from word, not stored in data.
// e.g. "Human Rights" -> "audio/human-rights_w.mp3"
function audioStem(word) {
  // apostrophes are dropped (o'clock -> oclock, my father's wife -> my-fathers-wife), other symbols become hyphens
  return String(word).toLowerCase().replace(/['\u2019]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function wordAudioPath(word) { return 'audio/' + audioStem(word) + '_w.mp3'; }
function exampleAudioPath(word) { return 'audio/' + audioStem(word) + '_e.mp3'; }
// the three meaning sounds of apostrophe words were recorded under the older hyphenated names
var MEANING_AUDIO_ALIAS = {
  'oclock': 'o-clock', 'my-fathers-wife': 'my-father-s-wife', 'my-mothers-husband': 'my-mother-s-husband',
  'my-parents-nephew': 'my-parents--nephew', 'my-parents-niece': 'my-parents--niece',
  'mother-mom': 'mother--mom', 'father-dad': 'father--dad', 'grandmother-grandma': 'grandmother--grandma',
  'grandfather-grandpa': 'grandfather--grandpa', 'alligator-crocodile': 'alligator--crocodile', 'caf': 'café'
};
function meaningAudioPath(word) { var s = audioStem(word); return 'audio/' + (MEANING_AUDIO_ALIAS[s] || s) + '_m.mp3'; }
// Check if audio file exists (HEAD request, cached)
var audioExistsCache = {};
function audioExists(path, callback) {
  if (path in audioExistsCache) { callback(audioExistsCache[path]); return; }
  fetch(path, {method: 'HEAD'}).then(function(r) {
    var exists = r.ok;
    audioExistsCache[path] = exists;
    callback(exists);
  }).catch(function() {
    audioExistsCache[path] = false;
    callback(false);
  });
}
/* ---------- quiz sound effects (Web Audio, no files) ---------- */
var sfxCtx = null;
function playSfx(type) {
  try {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!sfxCtx) sfxCtx = new AC();
    var ctx = sfxCtx;
    if (ctx.state === 'suspended') ctx.resume();
    var now = ctx.currentTime;
    var tone = function (freq, start, dur, wave, vol) {
      var o = ctx.createOscillator();
      var g = ctx.createGain();
      o.type = wave || 'sine';
      o.frequency.setValueAtTime(freq, now + start);
      g.gain.setValueAtTime(0.0001, now + start);
      g.gain.exponentialRampToValueAtTime(vol || 0.25, now + start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(now + start); o.stop(now + start + dur + 0.05);
    };
    if (type === 'correct') {
      tone(659.25, 0, 0.18); tone(783.99, 0.14, 0.32);
    } else if (type === 'win') {
      tone(523.25, 0, 0.16); tone(659.25, 0.14, 0.16); tone(783.99, 0.28, 0.16); tone(1046.5, 0.42, 0.5);
    } else {
      /* gentle "oops": two soft falling notes (the old buzzer was harsh for small children) */
      tone(349.23, 0, 0.2, 'triangle', 0.14); tone(293.66, 0.16, 0.3, 'triangle', 0.12);
    }
  } catch (e) {}
}

/* ---------- narration speed (story book, 5 levels) ---------- */
var NARRATION_SPEED_RATES = [0.6, 0.7, 0.8, 0.85, 1.0];
var NARRATION_SPEED_KEY = 'wordwords.narrationSpeedLevel';
var NARRATION_SPEED_DEFAULT = 4;
function getNarrationSpeedLevel() { try { var v = parseInt(localStorage.getItem(NARRATION_SPEED_KEY), 10); if (v >= 1 && v <= 5) return v; } catch (e) {} return NARRATION_SPEED_DEFAULT; }
function getNarrationSpeedRate() { return NARRATION_SPEED_RATES[getNarrationSpeedLevel() - 1]; }
function setNarrationSpeedLevel(level) { level = parseInt(level, 10); if (isNaN(level)) level = NARRATION_SPEED_DEFAULT; level = Math.max(1, Math.min(5, level)); try { localStorage.setItem(NARRATION_SPEED_KEY, String(level)); } catch (e) {} applyNarrationSpeed(); return level; }
function applyNarrationSpeed() { var rate = getNarrationSpeedRate(); try { if (audioEl) { audioEl.playbackRate = rate; audioEl.preservesPitch = true; } } catch (e) {} try { if (curAudio) { curAudio.playbackRate = rate; curAudio.preservesPitch = true; } } catch (e) {} return rate; }
function playAudio(url, rate) {
  if (!url) return;
  try {
    if (!audioEl) audioEl = new Audio();
    audioEl.src = url;
    try { audioEl.playbackRate = rate || 1; } catch (e) {}
    audioEl.play().catch(function () {});
  } catch (e) {}
}
function playWordAudio() {
  var w = W()[cardOrder[cardIdx]];
  if (w && w.w) playAudio(wordAudioPath(w.w));
}
function playExampleAudio() {
  var w = W()[cardOrder[cardIdx]];
  if (w && w.w) playAudio(exampleAudioPath(w.w));
}
function playMeaningAudio() {
  var w = W()[cardOrder[cardIdx]];
  if (w && w.w) playAudio(meaningAudioPath(w.w));
}
function isMuted() { return !window.audioW && !window.audioM && !window.audioE; }
// Audio files to play for a word. isFront=true: front side (word), false: back side (meaning+example)
// Paths are constructed from the word; files that 404 are skipped via onerror in playSeq.
function getAudioFiles(w, isFront) {
  if (!w || !w.w) return [];
  if (isFront) return window.audioW ? [wordAudioPath(w.w)] : [];
  var f = [];
  if (window.audioM) f.push(meaningAudioPath(w.w));
  if (window.audioE) f.push(exampleAudioPath(w.w));
  return f;
}
var curAudio = null;
function stopAudio() { try { if (curAudio) { curAudio.pause(); curAudio = null; } } catch (e) {} }
function playSeq(files, ondone) {
  files = files.filter(function (f) { return f; });
  if (!files.length) { curAudio = null; if (ondone) ondone(); return; }
  var next = function () { playSeq(files.slice(1), ondone); };
  stopAudio();
  var a = new Audio(files[0]);
  curAudio = a;
  try { a.playbackRate = getNarrationSpeedRate(); a.preservesPitch = true; } catch (e) {}
  a.onended = next;
  a.onerror = next;
  a.play().catch(next);
}

// Suppress automatic PWA install prompt
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
});

/* ---------- fullscreen (topbar ⛶ Full button) + wide mode ---------- */
var WIDE_MODE_KEY = 'wordwords.wideMode';
function isWideMode() { try { return localStorage.getItem(WIDE_MODE_KEY) === '1'; } catch (e) {} return false; }
function applyWideMode() { var on = isWideMode(); try { document.body.classList.toggle('wide', on); } catch (e) {} var b = $('wideBtn'); if (b) { try { b.classList.toggle('on', on); } catch (e) {} } return on; }
function setWideMode(on) { try { localStorage.setItem(WIDE_MODE_KEY, on ? '1' : '0'); } catch (e) {} return applyWideMode(); }
/* Button state follows document.fullscreenElement, so Esc exits update it too. */
function syncFullscreenButton() {
  var on = false;
  try { on = !!document.fullscreenElement; } catch (e) {}
  var b = $('wideBtn');
  if (on) {
    try { document.body.classList.add('wide'); } catch (e) {}
    if (b) { try { b.textContent = '✕ Exit'; b.setAttribute('aria-label', 'Exit full screen'); b.classList.add('on'); } catch (e) {} }
  } else {
    applyWideMode();
    if (b) { try { b.textContent = '⛶ Full'; b.setAttribute('aria-label', 'Full screen'); } catch (e) {} }
  }
  return on;
}
/* Real fullscreen; falls back to the wide toggle where the API is missing
   or the request is rejected (e.g. iPhone Safari). */
function toggleFullscreen() {
  var fs = null;
  try { fs = document.fullscreenElement; } catch (e) {}
  if (fs) {
    try { if (document.exitFullscreen) document.exitFullscreen(); } catch (e) {}
    return;
  }
  var el = null;
  try { el = document.documentElement; } catch (e) {}
  if (el && el.requestFullscreen) {
    try {
      var p = el.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.catch) p.catch(function () { setWideMode(!isWideMode()); });
      return;
    } catch (e) {}
  }
  setWideMode(!isWideMode());
}

/* ---------- init ---------- */
function init() {
  updateOfflineBar();
  window.addEventListener('online', updateOfflineBar);
  window.addEventListener('offline', updateOfflineBar);

  $('backBtn').addEventListener('click', goBack);
  var wb = $('wideBtn'); if (wb) wb.addEventListener('click', function () { toggleFullscreen(); });
  document.addEventListener('fullscreenchange', syncFullscreenButton);
  syncFullscreenButton();
  $('btnCards').addEventListener('click', function () { startCards(false); });
  $('btnCardsContinue').addEventListener('click', function () { startCards(true); });
  $('btnQuizMix').addEventListener('click', function () { startQuiz('mix'); });
  $('btnQuizPic').addEventListener('click', function () { startQuiz('picture'); });
  $('btnQuizDef').addEventListener('click', function () { startQuiz('define'); });
  $('btnQuizSen').addEventListener('click', function () { startQuiz('sentence'); });
  $('btnQuizSpell').addEventListener('click', function () { startQuiz('spell'); });
  $('btnQuizListen').addEventListener('click', function () { startQuiz('listen'); });
  $('matchModePic').addEventListener('click', function () { setMatchMode('pic'); });
  $('matchModeDef').addEventListener('click', function () { setMatchMode('def'); });
  $('btnMatch').addEventListener('click', startMatching);
  $('matchNew').addEventListener('click', newMatchRound);
  $('flashcard').addEventListener('click', function () {
    flipCard();
  });
  $('fcPlayW').addEventListener('click', function (e) { e.stopPropagation(); playWordAudio(); });
  $('fcPlayW2').addEventListener('click', function (e) { e.stopPropagation(); playWordAudio(); });
  $('fcPlayE').addEventListener('click', function (e) { e.stopPropagation(); playExampleAudio(); });
  $('fcPlayM').addEventListener('click', function (e) { e.stopPropagation(); playMeaningAudio(); });
  // Mode change toast
  var toastTimer = null;
  window.showModeToast = function (msg) {
    var t = $('modeToast');
    if (!t) return;
    t.textContent = msg;
    t.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 1500);
  };
  // Audio toggles: individual on/off for Word, Meaning, Example (default all ON)
  function getAudioToggle(key, def) {
    try { var v = localStorage.getItem('ww_audio_' + key); return v === null ? def : v === '1'; }
    catch (e) { return def; }
  }
  function setAudioToggle(key, on) {
    try { localStorage.setItem('ww_audio_' + key, on ? '1' : '0'); } catch (e) {}
  }
  window.setAudioToggle = setAudioToggle;
  window.audioW = getAudioToggle('word', true);
  window.audioM = getAudioToggle('meaning', true);
  window.audioE = getAudioToggle('example', true);
  function styleToggleBtn(btn, on, cat) {
    if (!btn) return;
    // cat: 'audio' (blue tint), 'text' (yellow tint)
    var bgOn = cat === 'audio' ? '#dbeafe' : '#fef3c7';
    var bgOff = '#f3f4f6';
    if (on) {
      btn.style.border = '2px solid #22c55e';
      btn.style.background = bgOn;
      btn.style.color = '#1f2937';
    } else {
      btn.style.border = '2px solid #d1d5db';
      btn.style.background = bgOff;
      btn.style.color = '#9ca3af';
    }
  }
  function updAudioBtns() {
    var bW = $('btnAudioW'), bM = $('btnAudioM'), bE = $('btnAudioE');
    if (bW) { bW.textContent = '🗣️'; bW.title = window.audioW ? 'Word audio on' : 'Word audio off'; styleToggleBtn(bW, window.audioW, 'audio'); }
    if (bM) { bM.textContent = '💡'; bM.title = window.audioM ? 'Meaning audio on' : 'Meaning audio off'; styleToggleBtn(bM, window.audioM, 'audio'); }
    if (bE) { bE.textContent = '📝'; bE.title = window.audioE ? 'Example audio on' : 'Example audio off'; styleToggleBtn(bE, window.audioE, 'audio'); }
  }
  updAudioBtns();
  window.updAudioBtns = updAudioBtns;
  var bW = $('btnAudioW');
  if (bW) bW.addEventListener('click', function() {
    window.audioW = !window.audioW; setAudioToggle('word', window.audioW); updAudioBtns();
    showModeToast('🗣️ Word audio ' + (window.audioW ? 'on' : 'off'));
  });
  var bM = $('btnAudioM');
  if (bM) bM.addEventListener('click', function() {
    window.audioM = !window.audioM; setAudioToggle('meaning', window.audioM); updAudioBtns();
    showModeToast('💡 Meaning audio ' + (window.audioM ? 'on' : 'off'));
  });
  var bE = $('btnAudioE');
  if (bE) bE.addEventListener('click', function() {
    window.audioE = !window.audioE; setAudioToggle('example', window.audioE); updAudioBtns();
    showModeToast('📝 Example audio ' + (window.audioE ? 'on' : 'off'));
  });
  // Text display toggles: show/hide meaning and example text (default ON)
  window.textM = getAudioToggle('textmeaning', true);
  window.textE = getAudioToggle('textexample', true);
  // Reuse getAudioToggle/setAudioToggle with different keys (they use ww_audio_ prefix, we'll use ww_text_)
  function getTextToggle(key, def) {
    try { var v = localStorage.getItem('ww_text_' + key); return v === null ? def : v === '1'; }
    catch (e) { return def; }
  }
  function setTextToggle(key, on) {
    try { localStorage.setItem('ww_text_' + key, on ? '1' : '0'); } catch (e) {}
  }
  window.setTextToggle = setTextToggle;
  window.textM = getTextToggle('meaning', true);
  window.textE = getTextToggle('example', true);
  function updTextBtns() {
    var bTM = $('btnTextM'), bTE = $('btnTextE');
    if (bTM) { bTM.textContent = 'Abc'; bTM.title = window.textM ? 'Show meaning text' : 'Hide meaning text'; styleToggleBtn(bTM, window.textM, 'text'); }
    if (bTE) { bTE.textContent = '"_"'; bTE.title = window.textE ? 'Show example text' : 'Hide example text'; styleToggleBtn(bTE, window.textE, 'text'); }
  }
  updTextBtns();
  window.updTextBtns = updTextBtns;
  var bTM = $('btnTextM');
  if (bTM) bTM.addEventListener('click', function() {
    window.textM = !window.textM; setTextToggle('meaning', window.textM); updTextBtns();
    showModeToast('Meaning text ' + (window.textM ? 'shown' : 'hidden'));
    renderCard();
  });
  var bTE = $('btnTextE');
  if (bTE) bTE.addEventListener('click', function() {
    window.textE = !window.textE; setTextToggle('example', window.textE); updTextBtns();
    showModeToast('Example text ' + (window.textE ? 'shown' : 'hidden'));
    renderCard();
  });
  $('flashcard').addEventListener('keydown', function (e) {
    if (e.target !== this) return; // keys pressed on the speaker button must not flip the card
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flipCard(); }
  });
  var bp = $('btnCardPrev'); if (bp) bp.addEventListener('click', prevCard);
  var bn = $('btnCardNext'); if (bn) bn.addEventListener('click', nextCard);
  $('btnAuto').addEventListener('click', toggleAuto);
  $('btnKnow').addEventListener('click', function () { markCard(true); });
  $('btnLearn').addEventListener('click', function () { markCard(false); });
  // Shuffle toggle button (default ON)
  window.shuffleOn = true;
  try { var so = localStorage.getItem('ww_shuffle'); if (so !== null) window.shuffleOn = (so === '1'); } catch (e) {}
  var shBtn = $('btnShuffle');
  function updShuffleBtn() { if (shBtn) { shBtn.classList.toggle('on', window.shuffleOn); shBtn.title = window.shuffleOn ? 'Shuffle on' : 'Shuffle off'; shBtn.style.opacity = window.shuffleOn ? '1' : '0.4'; } }
  updShuffleBtn();
  if (shBtn) shBtn.addEventListener('click', function () {
    window.shuffleOn = !window.shuffleOn;
    try { localStorage.setItem('ww_shuffle', window.shuffleOn ? '1' : '0'); } catch (e) {}
    updShuffleBtn();
    showModeToast('🔀 Shuffle ' + (window.shuffleOn ? 'on' : 'off'));
    reshuffle();
  });
  $('quizNext').addEventListener('click', nextQuestion);
  $('spellCheck').addEventListener('click', answerSpell);
  $('spellInput').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') answerSpell();
  });
  $('btnRetry').addEventListener('click', function () { retryAction(); });
  $('btnResultBack').addEventListener('click', function () { openMode(curPack); });
  var sqHome = $('sqResultHome');
  if (sqHome) sqHome.addEventListener('click', function() {
    if (typeof sqQuiz !== 'undefined' && sqQuiz && sqQuiz.gradeId) {
      renderSQPick(sqQuiz.gradeId, sqQuiz.gradeName, true);
    } else {
      show('home'); renderHome();
    }
  });

  renderHome(); // subjects need no data
  loadAllData();
  try { loadSubjectQuizData(); } catch (e) {}
}
/* Topbar breadcrumbs - global */
function setTopCrumbs(items) {
  var title = $('appTitle');
  var crumbs = $('appCrumbs');
  if (!items || !items.length) {
    if (title) title.hidden = false;
    if (crumbs) crumbs.hidden = true;
    return;
  }
  if (title) title.hidden = true;
  if (!crumbs) return;
  crumbs.hidden = false;
  crumbs.innerHTML = '';
  // On phones the middle steps are hidden (CSS .mid) so the trail stays on one line:
  // 🏠 › Primary 1 › Flashcards. The ← button still walks back one step at a time.
  items.forEach(function(item, idx) {
    var mid = idx >= 1 && idx <= items.length - 3;
    if (idx > 0) {
      var sep = document.createElement('span');
      sep.className = 'sep' + (mid ? ' mid' : '');
      sep.textContent = '›';
      crumbs.appendChild(sep);
    }
    if (item.fn) {
      var b = document.createElement('button');
      b.textContent = (item.label === '🏠 Home' && items.length > 2) ? '🏠' : item.label;
      b.setAttribute('aria-label', item.label);
      if (mid) b.className = 'mid';
      b.addEventListener('click', item.fn);
      crumbs.appendChild(b);
    } else {
      var s = document.createElement('span');
      s.className = 'cur';
      s.textContent = item.label;
      crumbs.appendChild(s);
    }
  });
}
/* Vocabulary breadcrumb helper */
function vocabCrumbs(current) {
  if (!curPack) return;
  var subj = SUBJECTS.find(function(s) { return s.id === curPack.src; });
  var subjLabel = subj ? subj.icon + ' ' + subj.name : curPack.src;
  var items = [
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: subjLabel, fn: function() { 
      if (curPack.src === 'plus') { openOxford(); }
      else if (curPack.src === 'classword') { openClassWord(); }
      else { show('grades'); }
    }},
    {label: curPack.title, fn: function() { openMode(curPack); }}
  ];
  if (current) items.push({label: current});
  setTopCrumbs(items);
}
document.addEventListener('DOMContentLoaded', init);
