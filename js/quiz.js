'use strict';
/* quiz.js: quiz engine (buildQuiz, startQuiz, renderQuestion, all quiz types) + matching game */

/* ---------- helpers: feedback line with Mango, spoken prompt ---------- */
/* kind: 'ok' | 'no' | '' (plain text). Mango cheers on a right answer and encourages on a wrong one. */
function setFb(el, kind, text) {
  el.className = 'feedback' + (kind ? ' ' + kind : '');
  if (kind === 'ok') el.innerHTML = mangoSVG('cheer', 52) + '<span>' + esc(text) + '</span>';
  else if (kind === 'no') el.innerHTML = mangoSVG('oops', 52) + '<span>' + esc(text) + '</span>';
  else el.textContent = text || '';
}
/* big "Listen" button so a child who cannot read the word yet can still hear it */
function makeSpeakBtn(word) {
  var b = document.createElement('button');
  b.className = 'bigbtn blue promptspeak';
  b.type = 'button';
  b.textContent = '🔊 Listen';
  b.addEventListener('click', function () { playAudio(wordAudioPath(word)); });
  return b;
}
function autoSayWord(word) {
  if (window.audioW === false) return; // the child turned word sounds off in Settings
  var qi = quiz ? quiz.qi : -1;
  setTimeout(function () { if (quiz && quiz.qi === qi && !quiz.answered) playAudio(wordAudioPath(word)); }, 300);
}

/* ---------- next-question picture preload (slow mobile data) ---------- */
function preloadQuestion(q) {
  if (!q) return;
  var urls = [];
  if (q.promptImg) urls.push(q.promptImg);
  if (q.type === 'w2i' && q.opts) q.opts.forEach(function (o) { if (o.img) urls.push(o.img); });
  urls.forEach(function (u) { var im = new Image(); im.src = u; });
}

/* ---------- spelling: letter tiles (young children) or keyboard ---------- */
/* Default: tiles for Class Word KG / P1 / P2, keyboard otherwise. A child's own choice is remembered. */
function spellModePref() {
  try { var v = localStorage.getItem('ww_spell_mode'); if (v === 'tiles' || v === 'type') return v; } catch (e) {}
  return (curPack && /^cw-(kg|p1|p2)/.test(curPack.id)) ? 'tiles' : 'type';
}
function tilesPossible(word) { return /^[A-Za-z]{2,10}$/.test(word || ''); }
function renderSpellInput(q) {
  var can = tilesPossible(q.word);
  var useTiles = can && spellModePref() === 'tiles';
  $('quizSpell').hidden = useTiles;
  $('spellTilesBox').hidden = !useTiles;
  $('spellInput').value = '';
  $('spellInput').disabled = false;
  var mb = $('spellMode');
  mb.hidden = !can;
  mb.textContent = useTiles ? '⌨️ Use keyboard' : '🔤 Use letter tiles';
  if (!useTiles) {
    setTimeout(function () { if (quiz && !quiz.answered) $('spellInput').focus(); }, 100);
    return;
  }
  var ans = $('spellAns'), bank = $('spellBank');
  ans.innerHTML = ''; bank.innerHTML = '';
  var order = q.word.toLowerCase().split('').map(function (c, i) { return { c: c, i: i }; });
  var n = 0;
  do { shuffleArr(order); n++; } while (n < 8 && order.every(function (o, k) { return o.i === k; }));
  order.forEach(function (o) {
    var t = document.createElement('button');
    t.type = 'button';
    t.className = 'listentile spelltile';
    t.textContent = o.c;
    t.addEventListener('click', function () { spellTileTap(t); });
    bank.appendChild(t);
  });
  Array.prototype.forEach.call($('spellTilesBox').querySelectorAll('button'), function (b) { b.disabled = false; });
}
function spellTileTap(tile) {
  if (!quiz || quiz.answered) return;
  var ans = $('spellAns'), bank = $('spellBank');
  if (tile.parentNode === bank) ans.appendChild(tile); else bank.appendChild(tile);
}
function spellUndo() {
  if (!quiz || quiz.answered) return;
  var ans = $('spellAns');
  if (ans.lastChild) $('spellBank').appendChild(ans.lastChild);
}
function toggleSpellMode() {
  if (!quiz || quiz.answered) return;
  var nowTiles = !$('spellTilesBox').hidden;
  try { localStorage.setItem('ww_spell_mode', nowTiles ? 'type' : 'tiles'); } catch (e) {}
  renderSpellInput(quiz.qs[quiz.qi]);
}
document.addEventListener('DOMContentLoaded', function () {
  var u = $('spellUndo'); if (u) u.addEventListener('click', spellUndo);
  var c = $('spellTilesCheck'); if (c) c.addEventListener('click', answerSpell);
  var m = $('spellMode'); if (m) m.addEventListener('click', toggleSpellMode);
});

/* ---------- quiz ---------- */
function pickOthers(arr, gi, n) {
  var pool = arr.filter(function (x) { return x.gi !== gi; });
  shuffleArr(pool);
  return pool.slice(0, n);
}
function blankWord(ex, word) {
  var esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return ex.replace(new RegExp('(^|[^a-zA-Z])(' + esc + '(?:s|es)?)(?![a-zA-Z])', 'gi'), '$1______');
}
function buildQuiz(pack, qtype) {
  var ws = [];
  for (var i = pack.from; i < pack.to; i++) ws.push({ gi: i, w: W()[i].w, img: W()[i].img, def: W()[i].def, ex: W()[i].ex });
  var withImg = ws.filter(function (x) { return x.img; });
  var withDef = ws.filter(function (x) { return x.def; });
  // sentence questions need the word to be blanked out of its example ("I got a bag" has no "get" to hide)
  ws.forEach(function (x) { x.blank = x.ex ? blankWord(x.ex, x.w) : ''; if (x.blank.indexOf('______') === -1) x.blank = ''; });
  var withEx = ws.filter(function (x) { return x.blank; });
  var withListen = ws.filter(function (x) { return x.ex && x.ex.split(' ').length <= 12; });
  var online = canShowImg();
  var cand = shuffleArr(ws.slice());
  var qs = [];
  for (var k = 0; k < cand.length && qs.length < 10; k++) {
    var c = cand[k];
    var types = [];
    if (qtype === 'picture') {
      if (online && c.img && withImg.length >= 4) { types.push('w2i'); types.push('i2w'); }
    } else if (qtype === 'define') {
      if (c.def && withDef.length >= 4) types.push('d2w');
    } else if (qtype === 'sentence') {
      if (c.blank && withEx.length >= 4) types.push('e2w');
    } else if (qtype === 'listen') {
      if (c.ex && c.ex.split(' ').length <= 12 && withListen.length >= 4) types.push('listen');
    } else if (qtype === 'spell') {
      if (online && c.img && withImg.length >= 4) types.push('spell');
    } else if (qtype === 'mix') {
      if (online && c.img && withImg.length >= 4) { types.push('w2i'); types.push('i2w'); }
      if (c.def && withDef.length >= 4) types.push('d2w');
      if (c.blank && withEx.length >= 4) types.push('e2w');
      if (c.ex && c.ex.split(' ').length <= 12) types.push('listen');
    }
    if (!types.length) continue;
    var t = types[Math.floor(Math.random() * types.length)];
    var q = { type: t, gi: c.gi, word: c.w };
    if (t === 'w2i') {
      q.opts = shuffleArr(pickOthers(withImg, c.gi, 3).concat([c]));
      q.answer = c.gi;
    } else if (t === 'i2w' || t === 'd2w') {
      q.opts = shuffleArr(pickOthers(ws, c.gi, 3).concat([c]));
      q.answer = c.w;
      if (t === 'i2w') q.promptImg = c.img;
      q.promptDef = c.def;
    } else if (t === 'e2w') {
      q.opts = shuffleArr(pickOthers(ws, c.gi, 3).concat([c]));
      q.answer = c.w;
      q.promptEx = c.blank;
      q.ae = exampleAudioPath(c.w);
    } else if (t === 'listen') {
      q.ae = exampleAudioPath(c.w);
      var lwords = c.ex.split(' ');
      q.tiles = shuffleArr(lwords.map(function (w, i) { return { w: w, i: i }; }));
      q.answer = lwords.map(function (_, i) { return i; });
      q.words = lwords; // checked by the words themselves: two "the" tiles may be swapped
      q.word = c.w;
    } else if (t === 'spell') {
      q.promptImg = c.img;
      q.promptDef = c.def;
    }
    qs.push(q);
  }
  return qs;
}
function startQuiz(qtype) {
  try { stopAuto(); } catch (e) {}
  lastQType = qtype || lastQType;
  var qs = buildQuiz(curPack, lastQType);
  if (!qs.length) {
    var msg = 'Not enough content for this quiz.';
    if (lastQType === 'picture' || lastQType === 'spell') {
      msg = 'This quiz needs pictures. Connect to the internet and try again.';
    } else if (lastQType === 'listen') {
      msg = 'This quiz needs sentence audio. Not enough audio yet for this level.';
    }
    toast(msg);
    return;
  }
  quiz = { qs: qs, qi: 0, score: 0, answered: false, triedWrong: false, autoAdvance: (lastQType !== 'spell') };
  retryAction = function () { startQuiz(lastQType); };
  $('btnRetry').textContent = '🔁 Try again';
  show('quiz');
  renderQuestion();
}
function renderQuestion() {
  try {
  vocabCrumbs('❓ Quiz');
  var q = quiz.qs[quiz.qi];
  quiz.answered = false;
  quiz.triedWrong = false;
  quiz.tok = (quiz.tok || 0) + 1;
  $('quizCount').textContent = 'Question ' + (quiz.qi + 1) + ' of ' + quiz.qs.length;
  $('quizScore').textContent = 'Score: ' + quiz.score;
  setFb($('quizFeedback'), '', '');
  $('quizNext').hidden = true;

  var prompt = $('quizPrompt');
  prompt.innerHTML = '';
  var opts = $('quizOpts');
  opts.innerHTML = '';
  var spell = $('quizSpell');
  spell.hidden = true;
  $('spellTilesBox').hidden = true;
  $('spellMode').hidden = true;
  preloadQuestion(quiz.qs[quiz.qi + 1]);

  if (q.type === 'w2i') {
    var qw = document.createElement('span');
    qw.className = 'qword';
    qw.textContent = q.word;
    prompt.appendChild(qw);
    prompt.appendChild(makeSpeakBtn(q.word));
    autoSayWord(q.word);
    q.opts.forEach(function (o) {
      var b = document.createElement('button');
      b.className = 'opt';
      b.setAttribute('data-gi', o.gi);
      var im = document.createElement('img');
      im.src = o.img;
      im.alt = 'picture option';
      b.appendChild(im);
      b.addEventListener('click', function () { answerMCQ(String(o.gi) === String(q.answer), b); });
      opts.appendChild(b);
    });
  } else if (q.type === 'i2w') {
    var im = document.createElement('img');
    im.src = q.promptImg;
    im.alt = 'What is this?';
    prompt.appendChild(im);
    if (q.promptDef) {
      im.className = 'hintable';
      im.title = 'Tap for a hint';
      var hint = document.createElement('div');
      hint.className = 'hintbox';
      hint.hidden = true;
      hint.textContent = '💡 ' + q.promptDef;
      prompt.appendChild(hint);
      im.addEventListener('click', function () { hint.hidden = !hint.hidden; });
    }
    q.opts.forEach(function (o) { makeWordOpt(o, q, opts); });
  } else if (q.type === 'd2w' || q.type === 'e2w') {
    if (q.type === 'd2w') {
      prompt.textContent = q.promptDef;
    } else {
      var exP = document.createElement('p');
      exP.className = 'exsentence';
      exP.textContent = q.promptEx;
      prompt.appendChild(exP);
      var exHint = document.createElement('p');
      exHint.className = 'exhint';
      exHint.textContent = 'Which word fits in the blank?';
      prompt.appendChild(exHint);
    }
    q.opts.forEach(function (o) { makeWordOpt(o, q, opts); });
  } else if (q.type === 'listen') {
    var lh = document.createElement('p');
    lh.className = 'exhint';
    lh.textContent = 'Listen and tap the words in order';
    prompt.appendChild(lh);
    var lrow = document.createElement('div');
    lrow.className = 'listenplay';
    var lb1 = document.createElement('button');
    lb1.className = 'bigbtn blue listenbtn';
    lb1.textContent = '🔊 Play';
    lb1.addEventListener('click', function () { playAudio(exampleAudioPath(q.word), 1); });
    var lb2 = document.createElement('button');
    lb2.className = 'bigbtn gray listenbtn';
    lb2.textContent = '🐢 Slow';
    lb2.addEventListener('click', function () { playAudio(exampleAudioPath(q.word), 0.65); });
    lrow.appendChild(lb1); lrow.appendChild(lb2);
    prompt.appendChild(lrow);
    var lans = document.createElement('div');
    lans.className = 'listenans';
    var lbank = document.createElement('div');
    lbank.className = 'listenbank';
    q.tiles.forEach(function (t) {
      var tile = document.createElement('button');
      tile.className = 'listentile';
      tile.textContent = t.w;
      tile.setAttribute('data-i', t.i);
      tile.addEventListener('click', function () { listenTap(tile, lans, lbank); });
      lbank.appendChild(tile);
    });
    var lchk = document.createElement('button');
    lchk.className = 'bigbtn green listenchk';
    lchk.textContent = 'Check ✓';
    lchk.addEventListener('click', function () { answerListen(q, lans); });
    var lwrap = document.createElement('div');
    lwrap.className = 'listenwrap';
    lwrap.appendChild(lans); lwrap.appendChild(lbank); lwrap.appendChild(lchk);
    var lrow2 = document.createElement('div');
    lrow2.className = 'listenplay';
    var lhint = document.createElement('button');
    lhint.className = 'bigbtn orange listenbtn';
    lhint.textContent = '💡 Hint';
    lhint.addEventListener('click', function () { listenHint(q, lans, lbank); });
    var lskip = document.createElement('button');
    lskip.className = 'bigbtn gray listenbtn';
    lskip.textContent = '⏭ Skip';
    lskip.addEventListener('click', function () { if (!quiz.answered) nextQuestion(); });
    lrow2.appendChild(lhint); lrow2.appendChild(lskip);
    lwrap.appendChild(lrow2);
    opts.appendChild(lwrap);
    quizLater(function () { if (!quiz.answered) playAudio(q.ae, 1); }, 400);
  } else if (q.type === 'spell') {
    var im2 = document.createElement('img');
    im2.src = q.promptImg;
    im2.alt = 'Type the word';
    prompt.appendChild(im2);
    if (q.promptDef) {
      im2.className = 'hintable';
      im2.title = 'Tap for a hint';
      var hint2 = document.createElement('div');
      hint2.className = 'hintbox';
      hint2.hidden = true;
      hint2.textContent = '💡 ' + q.promptDef;
      prompt.appendChild(hint2);
      im2.addEventListener('click', function () { hint2.hidden = !hint2.hidden; });
    }
    prompt.appendChild(makeSpeakBtn(q.word));
    autoSayWord(q.word);
    renderSpellInput(q);
  }
  } catch (err) {
    var qp = $('quizPrompt');
    if (qp) qp.innerHTML = '<p style="color:red">Quiz Error: ' + esc(String(err && err.message || err)) + '</p>';
  }
}
/* Run fn after ms, but only if the child is still on the same question of this quiz
   (pressing ← during the wait must not bring the quiz or its result back). */
function quizLater(fn, ms) {
  var quizNow = quiz, tok = quiz ? quiz.tok : 0;
  return setTimeout(function () {
    if (quiz !== quizNow || quiz.tok !== tok) return;
    if ($('view-quiz').hidden) return;
    fn();
  }, ms);
}
function makeWordOpt(o, q, opts) {
  var b = document.createElement('button');
  b.className = 'opt';
  b.setAttribute('data-w', o.w);
  var sp = document.createElement('span');
  sp.className = 'optword';
  sp.textContent = o.w;
  b.appendChild(sp);
  // Audio button: path constructed from word
  b.classList.add('hasaudio');
  var ab = document.createElement('span');
  ab.className = 'optaudio';
  ab.textContent = '🔊';
  ab.setAttribute('role', 'button');
  ab.setAttribute('aria-label', 'Hear ' + o.w);
  ab.addEventListener('click', function (ev) {
    ev.stopPropagation();
    playAudio(wordAudioPath(o.w));
  });
  b.appendChild(ab);
  b.addEventListener('click', function () { answerMCQ(o.w === q.answer, b); });
  opts.appendChild(b);
}
function answerMCQ(right, btn) {
  if (quiz.answered) return;
  if (btn.disabled) return;
  var q = quiz.qs[quiz.qi];
  var btns = $('quizOpts').querySelectorAll('.opt');
  var markCorrect = function () {
    btns.forEach(function (b) {
      var isAns = (q.type === 'w2i')
        ? b.getAttribute('data-gi') === String(q.answer)
        : b.getAttribute('data-w') === q.answer;
      if (isAns) b.classList.add('correct');
    });
  };
  var fb = $('quizFeedback');
  if (right) {
    quiz.answered = true;
    if (!quiz.triedWrong) quiz.score++;
    btns.forEach(function (b) { b.disabled = true; });
    markCorrect();
    setFb(fb, 'ok', 'Correct!');
    playSfx('correct');
    $('quizScore').textContent = 'Score: ' + quiz.score;
    if (q.type === 'e2w' && q.ae) {
      playAudio(q.ae);
      var advDone = false;
      var advNext = function () {
        if (advDone) return;
        advDone = true;
        if (audioEl) { audioEl.onended = null; audioEl.onerror = null; }
        nextQuestion();
      };
      var advTo = quizLater(advNext, 6000);
      if (audioEl) {
        var tokNow = quiz.tok;
        var onAudioEnd = function () {
          clearTimeout(advTo);
          if (quiz && quiz.tok === tokNow && !$('view-quiz').hidden) advNext();
          else if (audioEl) { audioEl.onended = null; audioEl.onerror = null; }
        };
        audioEl.onended = onAudioEnd;
        audioEl.onerror = onAudioEnd;
      }
    } else if (quiz.autoAdvance) {
      quizLater(nextQuestion, 450);
    } else {
      $('quizNext').hidden = false;
    }
  } else {
    quiz.triedWrong = true;
    btn.classList.add('wrong');
    btn.disabled = true;
    setFb(fb, 'no', 'Try again!');
    playSfx('wrong');
  }
}
function listenTap(tile, ans, bank) {
  if (quiz.answered) return;
  if (tile.parentNode === bank) ans.appendChild(tile);
  else bank.appendChild(tile);
  var fb = $('quizFeedback');
  fb.textContent = ''; fb.className = 'feedback';
}
function listenHint(q, ans, bank) {
  if (quiz.answered) return;
  var p = 0;
  while (p < q.words.length && p < ans.children.length &&
         ans.children[p].textContent === q.words[p]) {
    p++;
  }
  if (p >= q.words.length) return;
  while (ans.children.length > p) bank.appendChild(ans.children[p]);
  var need = q.words[p], tile = null;
  for (var i = 0; i < bank.children.length; i++) {
    if (bank.children[i].textContent === need) { tile = bank.children[i]; break; }
  }
  if (tile) ans.appendChild(tile);
  quiz.triedWrong = true;
  var fb = $('quizFeedback');
  fb.textContent = '💡 Hint used — no point for this one.';
  fb.className = 'feedback';
}
function answerListen(q, ans) {
  if (quiz.answered) return;
  var fb = $('quizFeedback');
  var picked = [];
  for (var i = 0; i < ans.children.length; i++) {
    picked.push(ans.children[i].textContent);
  }
  if (!picked.length) { toast('Tap the words first!'); return; }
  // compare the words, not tile numbers: a sentence with two "the" is right in either order
  var ok = picked.length === q.words.length;
  if (ok) {
    for (var j = 0; j < picked.length; j++) {
      if (picked[j] !== q.words[j]) { ok = false; break; }
    }
  }
  if (ok) {
    quiz.answered = true;
    if (!quiz.triedWrong) quiz.score++;
    for (var k = 0; k < ans.children.length; k++) ans.children[k].disabled = true;
    setFb(fb, 'ok', 'Correct!');
    playSfx('correct');
    $('quizScore').textContent = 'Score: ' + quiz.score;
    if (quiz.autoAdvance) quizLater(nextQuestion, 900);
    else $('quizNext').hidden = false;
  } else {
    quiz.triedWrong = true;
    setFb(fb, 'no', 'Try again! Listen once more.');
    playSfx('wrong');
  }
}
function answerSpell() {
  if (quiz.answered) return;
  var q = quiz.qs[quiz.qi];
  var tiles = !$('spellTilesBox').hidden;
  var got;
  if (tiles) {
    var ans = $('spellAns');
    got = Array.prototype.map.call(ans.children, function (t) { return t.textContent; }).join('').toLowerCase();
    if (!got) { toast('Tap the letters first!'); return; }
    if (got.length < q.word.length) { toast('Use all the letters!'); return; }
  } else {
    got = $('spellInput').value.trim().toLowerCase();
    if (!got) { toast('Type the word first!'); return; }
  }
  quiz.answered = true;
  $('spellInput').disabled = true;
  if (tiles) {
    Array.prototype.forEach.call($('spellTilesBox').querySelectorAll('button'), function (b) { b.disabled = true; });
    $('spellMode').hidden = true;
  }
  var fb = $('quizFeedback');
  if (got === q.word.toLowerCase()) {
    quiz.score++;
    setFb(fb, 'ok', 'Correct!');
    playSfx('correct');
  } else {
    setFb(fb, 'no', 'The answer is "' + q.word + '"');
    playSfx('wrong');
  }
  $('quizScore').textContent = 'Score: ' + quiz.score;
  $('quizNext').hidden = false;
}
function nextQuestion() {
  quiz.qi++;
  if (quiz.qi >= quiz.qs.length) showResult();
  else renderQuestion();
}
function showResult() {
  var total = quiz.qs.length;
  var s = quiz.score;
  var stars = starsForScore(s, total);
  $('resultEmoji').innerHTML = mangoSVG(stars === 3 ? 'cheer' : 'happy', 128);
  showStars($('resultStars'), stars);
  $('resultScore').textContent = 'You scored ' + s + ' / ' + total;
  $('resultMsg').textContent = stars === 3 ? 'Super!' : (stars === 2 ? 'Great job!' : 'Good try! Practise once more.');
  var prev = getBest(curPack.id);
  var newStars = saveBestStars(curPack.id, stars);
  if (s > prev) {
    setBest(curPack.id, s);
    $('resultBest').textContent = '🏆 New best score!';
  } else if (newStars) {
    $('resultBest').textContent = '⭐ New star record!';
  } else {
    $('resultBest').textContent = prev ? 'Best score: ' + prev + ' / ' + total : '';
  }
  touchStreak();
  show('result');
  if (stars >= 2) { confetti(stars === 3 ? 70 : 35); playSfx('win'); }
}

/* ---------- matching quiz ---------- */
var match = null;
var matchMode = 'pic';
function matchPool() {
  var pool = [];
  for (var i = curPack.from; i < curPack.to; i++) {
    var w = W()[i];
    if (matchMode === 'pic' && w.img) pool.push({ gi: i, w: w.w, img: w.img });
    else if (matchMode === 'def' && w.def) pool.push({ gi: i, w: w.w, def: w.def });
  }
  return pool;
}
function setMatchMode(m) {
  if (matchMode === m) return;
  var prev = matchMode;
  matchMode = m;
  if (matchPool().length < 5) {
    matchMode = prev;
    toast(m === 'def' ? 'Not enough definitions for this mode.' : 'Not enough pictures for this mode.');
    return;
  }
  $('matchModePic').classList.toggle('sel', m === 'pic');
  $('matchModeDef').classList.toggle('sel', m === 'def');
  match.rounds = 0; match.score = 0;
  newMatchRound();
}
function startMatching() {
  matchMode = 'pic';
  $('matchModePic').classList.add('sel');
  $('matchModeDef').classList.remove('sel');
  if (matchPool().length < 5) {
    toast('Matching needs pictures. Connect to the internet and try again.');
    return;
  }
  match = { rounds: 0, score: 0 };
  newMatchRound();
  show('match');
}
function newMatchRound() {
  var picks = shuffleArr(matchPool().slice()).slice(0, 5);
  match.round = { pics: shuffleArr(picks.slice()), words: shuffleArr(picks.slice()), selPic: -1, selWord: -1, done: 0, tries: 0, lock: false };
  match.rounds++;
  renderMatching();
}
function renderMatching() {
  try { vocabCrumbs('🧩 Matching'); } catch (e) {}
  var r = match.round;
  $('matchCount').textContent = 'Round ' + match.rounds + ' · Matched ' + r.done + ' / 5';
  $('matchScore').textContent = 'Score: ' + match.score;
  var fb = $('matchFeedback');
  fb.textContent = matchMode === 'def' ? 'Tap a definition, then tap its word! 🧩' : 'Tap a picture, then tap its word! 🧩';
  fb.className = 'feedback';
  var pc = $('matchPics'); pc.innerHTML = '';
  var wc = $('matchWords'); wc.innerHTML = '';
  r.pics.forEach(function (p, i) {
    var b = document.createElement('button');
    b.className = 'matchcard' + (matchMode === 'def' ? ' def' : '');
    if (matchMode === 'def') {
      b.textContent = p.def;
    } else {
      var im = document.createElement('img');
      im.src = p.img;
      im.alt = 'picture';
      b.appendChild(im);
    }
    var chk = document.createElement('span');
    chk.className = 'matchcheck';
    chk.textContent = '✓';
    b.appendChild(chk);
    b.addEventListener('click', function () { matchTap('pic', i); });
    pc.appendChild(b);
  });
  r.words.forEach(function (p, i) {
    var b = document.createElement('button');
    b.className = 'matchcard word';
    b.textContent = p.w;
    var chk = document.createElement('span');
    chk.className = 'matchcheck';
    chk.textContent = '✓';
    b.appendChild(chk);
    b.addEventListener('click', function () { matchTap('word', i); });
    wc.appendChild(b);
  });
}
function matchClearSel(side) {
  var col = $(side === 'pic' ? 'matchPics' : 'matchWords');
  for (var i = 0; i < col.children.length; i++) col.children[i].classList.remove('sel');
}
function matchTap(side, idx) {
  var r = match.round;
  if (r.lock) return;
  var col = $(side === 'pic' ? 'matchPics' : 'matchWords');
  var el = col.children[idx];
  if (el.classList.contains('done')) return;
  var fb = $('matchFeedback');
  if (side === 'pic') {
    if (r.selPic === idx) { r.selPic = -1; el.classList.remove('sel'); return; }
    matchClearSel('pic'); r.selPic = idx; el.classList.add('sel');
  } else {
    if (r.selWord === idx) { r.selWord = -1; el.classList.remove('sel'); return; }
    matchClearSel('word'); r.selWord = idx; el.classList.add('sel');
  }
  if (r.selPic < 0 || r.selWord < 0) return;
  r.tries++;
  var p = r.pics[r.selPic], wd = r.words[r.selWord];
  var pb = $('matchPics').children[r.selPic], wb = $('matchWords').children[r.selWord];
  if (p.gi === wd.gi) {
    pb.classList.add('done'); wb.classList.add('done');
    pb.classList.remove('sel'); wb.classList.remove('sel');
    r.done++;
    match.score += 10;
    setFb(fb, 'ok', 'Nice!');
    playSfx('correct');
    if (r.done >= 5) {
      $('matchCount').textContent = 'Round ' + match.rounds + ' complete! 🎉';
      $('matchScore').textContent = 'Score: ' + match.score;
      setFb(fb, 'ok', 'All matched in ' + r.tries + ' tries!');
      confetti(40);
      touchStreak();
      var roundNow = match.round;
      setTimeout(function () { if (match && match.round === roundNow && !$('view-match').hidden) newMatchRound(); }, 2000);
    } else {
      $('matchCount').textContent = 'Round ' + match.rounds + ' · Matched ' + r.done + ' / 5';
      $('matchScore').textContent = 'Score: ' + match.score;
    }
  } else {
    r.lock = true;
    setFb(fb, 'no', 'Try again!');
    playSfx('wrong');
    pb.classList.add('wrong'); wb.classList.add('wrong');
    setTimeout(function () {
      pb.classList.remove('wrong'); wb.classList.remove('wrong');
      pb.classList.remove('sel'); wb.classList.remove('sel');
      r.lock = false;
    }, 650);
  }
  r.selPic = -1; r.selWord = -1;
}

