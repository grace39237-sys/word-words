'use strict';
/* storybook.js: Aesop's fables as a living picture book.
   Cover -> 3 illustrated pages -> The End. Page-turn, slow camera moves, animals that
   breathe / nod / hop (soft-masked copies of the painting), drifting leaves and butterflies,
   and "Read to me" with the sentence and word being spoken lit up. */

var SB = null;            // current book state
var SB_MOTION = null;     // data/story_motion.json (hot spots per picture)
var SB_LEVELS = [{ id: 'starter', icon: '🌱', name: 'Starter' }, { id: 'easy', icon: '🌿', name: 'Easy' }, { id: 'middle', icon: '🌳', name: 'Intermediate' }];
var SB_POS = ['start', 'middle', 'end'];
var SB_CAMS = ['sbcam-a', 'sbcam-b', 'sbcam-c', 'sbcam-d'];

function sbLoadMotion(cb) {
  if (SB_MOTION) { cb(); return; }
  fetchJsonWithRetry('data/story_motion.json').then(function (d) { SB_MOTION = d || {}; cb(); });
}

function openStorybook(story, level) {
  stopAudio();
  var lv = level || (function () { try { return localStorage.getItem('ww_sb_level'); } catch (e) { return null; } })() || 'starter';
  SB = { story: story, level: lv, page: 0, pages: [], reading: false, seq: 0, busy: false, flipTimer: 0, raf: 0 };
  sbBuildPages();
  BACKTO.storybook = 'stories';
  show('storybook');
  // open full screen (this runs inside the tap on the shelf, which the browser needs for real fullscreen)
  sbSetFull(sbWantsFull());
  setTopCrumbs([
    { label: '🏠', fn: function () { sbStop(); show('home'); renderHome(); } },
    { label: '🦊 Stories', fn: function () { sbStop(); show('stories'); } },
    { label: story.title }
  ]);
  sbLoadMotion(function () {
    sbRenderShell();
    sbShowPage(0, 0);
  });
}

function sbLines() {
  var t = SB.story.texts[SB.level] || SB.story.texts.starter;
  return t.split('\n').filter(function (s) { return s.trim(); });
}

// cover, up to three illustrated pages (sentences spread evenly), the end
function sbBuildPages() {
  var lines = sbLines(), imgs = SB.story.images || [];
  var n = lines.length, per = Math.floor(n / 3), extra = n % 3, at = 0;
  SB.pages = [{ kind: 'cover' }];
  for (var i = 0; i < 3; i++) {
    var take = per + (i < extra ? 1 : 0);
    if (!take) continue;
    SB.pages.push({ kind: 'story', pos: SB_POS[i], img: imgs[i] || imgs[0] || '', from: at, to: at + take });
    at += take;
  }
  SB.pages.push({ kind: 'end' });
}

/* ---------- full screen ---------- */
function sbWantsFull() { try { return localStorage.getItem('ww_sb_full') !== '0'; } catch (e) { return true; } }
function sbSetFull(on, remember) {
  var v = document.getElementById('view-storybook'); if (!v) return;
  v.classList.toggle('sbfull', !!on);
  document.body.classList.toggle('sb-immersive', !!on);
  if (SB) SB.full = !!on;
  if (remember) { try { localStorage.setItem('ww_sb_full', on ? '1' : '0'); } catch (e) {} }
  try {
    if (on && v.requestFullscreen && !document.fullscreenElement) { var p = v.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(function () {}); }
    else if (!on && document.fullscreenElement && document.exitFullscreen) { document.exitFullscreen(); }
  } catch (e) {}
  var b = document.getElementById('sbFsBtn'); if (b) { b.textContent = on ? '✕' : '⛶'; b.setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); }
}

function sbRenderShell() {
  var root = $('sbRoot');
  root.innerHTML =
    '<div class="sbtopbar"><button class="sbfsbtn" id="sbLeave" aria-label="Back to stories">←</button>' +
    '<span class="sbtopttl">' + esc(SB.story.title) + '</span></div>' +
    '<button class="sbfsbtn sbfsfloat" id="sbFsBtn" aria-label="Full screen">⛶</button>' +
    '<div class="sbstage" id="sbStage"></div>' +
    '<div class="sbbar">' +
    '<button class="sbnav" id="sbPrev" aria-label="Previous page">◀</button>' +
    '<button class="sbread" id="sbReadBtn" aria-label="Read to me">🔊 <span>Read to me</span></button>' +
    '<span class="sbdots" id="sbDots"></span>' +
    '<button class="sbnav" id="sbNext" aria-label="Next page">▶</button>' +
    '</div>';
  $('sbFsBtn').addEventListener('click', function () { sbSetFull(!(SB && SB.full), true); });
  $('sbLeave').addEventListener('click', function () { sbStop(); show('stories'); });
  sbSetFull(!!SB.full);
  $('sbPrev').addEventListener('click', function () { sbTurn(-1); });
  $('sbNext').addEventListener('click', function () { sbTurn(1); });
  $('sbReadBtn').addEventListener('click', function () { if (SB.reading) sbStopReading(); else sbStartReading(); });
  var st = $('sbStage'), x0 = null, y0 = 0;
  st.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  st.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; x0 = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) sbTurn(dx < 0 ? 1 : -1);
  }, { passive: true });
}

function sbDots() {
  var d = $('sbDots'); if (!d) return;
  d.innerHTML = '';
  SB.pages.forEach(function (p, i) {
    var s = document.createElement('i');
    if (i === SB.page) s.className = 'on';
    d.appendChild(s);
  });
  $('sbPrev').disabled = SB.page === 0;
  $('sbNext').disabled = SB.page === SB.pages.length - 1;
}

/* ---------- a living picture ---------- */
function sbScene(src, key, camIdx, ambOverride) {
  var m = (SB_MOTION && SB_MOTION[key]) || { spots: [], amb: 'leaves' };
  var sc = document.createElement('div'); sc.className = 'sbscene';
  var cam = document.createElement('div'); cam.className = 'sbcam ' + SB_CAMS[camIdx % SB_CAMS.length];
  var img = document.createElement('img'); img.className = 'sbbase'; img.src = src; img.alt = ''; img.draggable = false;
  cam.appendChild(img);
  m.spots.forEach(function (s, i) {
    var h = document.createElement('div');
    h.className = 'sbhot sbk-' + s[4];
    h.style.backgroundImage = 'url("' + src + '")';
    h.style.setProperty('--cx', s[0] + '%'); h.style.setProperty('--cy', s[1] + '%');
    h.style.setProperty('--rx', s[2] + '%'); h.style.setProperty('--ry', s[3] + '%');
    h.style.animationDelay = (-((i * 0.83) % 3.1)).toFixed(2) + 's';
    cam.appendChild(h);
  });
  sc.appendChild(cam);
  sc.appendChild(sbAmbient(ambOverride || m.amb));
  return sc;
}

function sbAmbient(kind) {
  var box = document.createElement('div'); box.className = 'sbamb sbamb-' + kind;
  var n = kind === 'butterflies' ? 4 : (kind === 'fireflies' ? 12 : 9);
  for (var i = 0; i < n; i++) {
    var p = document.createElement('i');
    p.style.left = (Math.random() * 100).toFixed(1) + '%';
    p.style.top = (kind === 'fireflies' || kind === 'butterflies' || kind === 'sparkles' ? 8 + Math.random() * 80 : -8) + '%';
    p.style.animationDelay = (-Math.random() * 12).toFixed(2) + 's';
    p.style.animationDuration = (kind === 'butterflies' ? 9 + Math.random() * 6 : (kind === 'fireflies' || kind === 'sparkles' ? 2.5 + Math.random() * 3 : 8 + Math.random() * 7)).toFixed(1) + 's';
    p.style.setProperty('--s', (0.6 + Math.random() * 0.9).toFixed(2));
    if (kind === 'butterflies') p.textContent = '🦋';
    box.appendChild(p);
  }
  return box;
}

/* ---------- pages ---------- */
function sbMakePage(idx) {
  var pg = SB.pages[idx], el = document.createElement('div');
  el.className = 'sbpage sbp-' + pg.kind;
  var story = SB.story, imgs = story.images || [];
  if (pg.kind === 'cover') {
    el.appendChild(sbScene(imgs[0], story.id + '-start', 0));
    var c = document.createElement('div'); c.className = 'sbcover';
    c.innerHTML = '<div class="sbkicker">Aesop\'s fable</div><h2 class="sbtitle">' + esc(story.title) + '</h2>';
    var lv = document.createElement('div'); lv.className = 'sblevels';
    SB_LEVELS.forEach(function (l) {
      var b = document.createElement('button'); b.className = 'sblv' + (l.id === SB.level ? ' on' : '');
      b.innerHTML = '<span>' + l.icon + '</span>' + l.name;
      b.addEventListener('click', function () {
        SB.level = l.id; try { localStorage.setItem('ww_sb_level', l.id); } catch (e) {}
        sbBuildPages(); sbShowPage(0, 0, true);
      });
      lv.appendChild(b);
    });
    c.appendChild(lv);
    var go = document.createElement('button'); go.className = 'sbopen'; go.innerHTML = '📖 Open the book';
    go.addEventListener('click', function () { sbTurn(1); });
    c.appendChild(go);
    el.appendChild(c);
  } else if (pg.kind === 'story') {
    el.appendChild(sbScene(pg.img, story.id + '-' + pg.pos, idx, null));
    var tx = document.createElement('div'); tx.className = 'sbtext';
    var lines = sbLines();
    for (var i = pg.from; i < pg.to; i++) tx.appendChild(sbSentence(lines[i], i));
    el.appendChild(tx);
  } else {
    el.appendChild(sbScene(imgs[2] || imgs[0], story.id + '-end', 1));
    var e = document.createElement('div'); e.className = 'sbcover sbend';
    e.innerHTML = '<div class="sbkicker">⭐ The End ⭐</div>' +
      (story.moral ? '<p class="sbmoral">💡 ' + esc(story.moral) + '</p>' : '');
    var again = document.createElement('button'); again.className = 'sbopen'; again.innerHTML = '↺ Read again';
    again.addEventListener('click', function () { sbStopReading(); sbShowPage(0, -1); });
    var more = document.createElement('button'); more.className = 'sblv sbmore'; more.innerHTML = '<span>🦊</span> More stories';
    more.addEventListener('click', function () { sbStop(); show('stories'); });
    e.appendChild(again); e.appendChild(more);
    el.appendChild(e);
  }
  return el;
}

function sbSentence(text, idx) {
  var wrap = document.createElement('div'); wrap.className = 'sbsent'; wrap.dataset.i = idx;
  var btn = document.createElement('button'); btn.className = 'sbplay'; btn.textContent = '🔊'; btn.setAttribute('aria-label', 'Listen');
  btn.addEventListener('click', function (e) {
    e.stopPropagation(); sbStopReading();
    sbSpeak(idx, function () { });
  });
  var sp = document.createElement('span'); sp.className = 'sbwords';
  text.split(/(\s+)/).forEach(function (tok) {
    if (tok === '') return;
    if (/^\s+$/.test(tok)) { sp.appendChild(document.createTextNode(tok)); return; }
    var w = document.createElement('span'); w.className = 'sbw'; w.textContent = tok;
    var clean = tok.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
    if (clean && !SKIPW[clean]) {
      var def = findWordDef(clean);
      if (def) { w.className += ' wtap'; w.addEventListener('click', function (e) { e.stopPropagation(); showWordPop(tok, def); }); }
    }
    sp.appendChild(w);
  });
  wrap.appendChild(btn); wrap.appendChild(sp);
  return wrap;
}

function sbShowPage(idx, dir, noFlip) {
  var stage = $('sbStage'); if (!stage) return;
  var old = stage.querySelector('.sbpage:not(.leaving)');
  SB.page = idx;
  var el = sbMakePage(idx);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (old && !noFlip && !reduce && dir !== 0) {
    stage.appendChild(el);
    if (dir > 0) { old.classList.add('leaving', 'out-next'); el.classList.add('in-next'); }
    else { el.classList.add('in-prev'); old.classList.add('leaving', 'under'); }
    clearTimeout(SB.flipTimer);
    SB.flipTimer = setTimeout(function () {
      stage.querySelectorAll('.sbpage.leaving').forEach(function (n) { n.remove(); });
      el.classList.remove('in-next', 'in-prev');
    }, 620);
  } else {
    stage.innerHTML = ''; stage.appendChild(el);
  }
  sbDots();
  // warm the next picture
  var nx = SB.pages[idx + 1];
  if (nx && nx.img) { var im = new Image(); im.src = nx.img; }
  if (SB.pages[idx].kind === 'end') {
    try { touchStreak(); } catch (e) {}
    try { localStorage.setItem('ww_sb_read_' + SB.story.id, '1'); } catch (e) {}
    setTimeout(function () { try { confetti(50); playSfx('win'); } catch (e) {} }, 350);
  }
  if (idx > 0 || dir !== 0) window.scrollTo(0, 0);
}

function sbTurn(d) {
  if (!SB) return;
  var to = SB.page + d;
  if (to < 0 || to >= SB.pages.length) return;
  var wasReading = SB.reading;
  if (wasReading) sbStopReading(true);
  stopAudio();
  sbShowPage(to, d);
  if (wasReading && SB.pages[to].kind === 'story') setTimeout(sbStartReading, 650);
}

/* ---------- read to me ---------- */
function sbSetReadBtn() {
  var b = $('sbReadBtn'); if (!b) return;
  b.classList.toggle('on', !!(SB && SB.reading));
  b.innerHTML = (SB && SB.reading) ? '⏸ <span>Pause</span>' : '🔊 <span>Read to me</span>';
}

function sbClearLit() {
  document.querySelectorAll('.sbsent.on').forEach(function (n) { n.classList.remove('on'); });
  document.querySelectorAll('.sbw.say').forEach(function (n) { n.classList.remove('say'); });
  document.querySelectorAll('.sbplay.playing').forEach(function (n) { n.classList.remove('playing'); });
}

function sbSpeak(idx, onend) {
  var wrap = document.querySelector('.sbsent[data-i="' + idx + '"]');
  sbClearLit();
  cancelAnimationFrame(SB.raf);
  var file = 'audio/story_' + SB.story.id + '_' + SB.level + '_' + idx + '.mp3';
  var token = ++SB.seq;
  if (wrap) { wrap.classList.add('on'); wrap.querySelector('.sbplay').classList.add('playing'); }
  var words = wrap ? Array.prototype.slice.call(wrap.querySelectorAll('.sbw')) : [];
  var total = words.reduce(function (a, w) { return a + w.textContent.length + 1; }, 0), cum = [], run = 0;
  words.forEach(function (w) { run += w.textContent.length + 1; cum.push(run / total); });
  var finished = false;
  function done() {
    if (finished || token !== SB.seq) return;
    finished = true; cancelAnimationFrame(SB.raf);
    sbClearLit(); onend();
  }
  playAudioFile(file, done);
  var a = curAudio, last = -1;
  (function tick() {
    if (token !== SB.seq || finished) return;
    if (a && a.duration && isFinite(a.duration)) {
      var f = Math.min(0.999, a.currentTime / a.duration), k = 0;
      while (k < cum.length - 1 && cum[k] < f) k++;
      if (k !== last) { if (words[last]) words[last].classList.remove('say'); if (words[k]) words[k].classList.add('say'); last = k; }
    }
    SB.raf = requestAnimationFrame(tick);
  })();
}

function sbStartReading() {
  if (!SB) return;
  var pg = SB.pages[SB.page];
  if (pg.kind === 'cover') { sbTurn(1); SB.reading = true; sbSetReadBtn(); setTimeout(function () { if (SB && SB.reading) sbReadFrom(SB.pages[SB.page].from); }, 700); return; }
  if (pg.kind !== 'story') { sbShowPage(0, -1); return; }
  SB.reading = true; sbSetReadBtn();
  sbReadFrom(pg.from);
}

function sbReadFrom(i) {
  if (!SB || !SB.reading) return;
  var pg = SB.pages[SB.page];
  if (i >= pg.to) {
    // page finished: turn to the next one and keep going
    setTimeout(function () {
      if (!SB || !SB.reading) return;
      var nx = SB.page + 1;
      SB.reading = false; sbShowPage(nx, 1);
      if (SB.pages[nx].kind === 'story') { SB.reading = true; sbSetReadBtn(); setTimeout(function () { sbReadFrom(SB.pages[nx].from); }, 700); }
      else sbSetReadBtn();
    }, 500);
    return;
  }
  sbSpeak(i, function () { setTimeout(function () { sbReadFrom(i + 1); }, 260); });
}

function sbStopReading(keepAudio) {
  if (!SB) return;
  SB.reading = false; SB.seq++;
  cancelAnimationFrame(SB.raf);
  if (!keepAudio) stopAudio();
  sbClearLit(); sbSetReadBtn();
}

function sbStop() {
  var v = document.getElementById('view-storybook');
  if (v) v.classList.remove('sbfull');
  document.body.classList.remove('sb-immersive');
  // leave full screen only if the story book itself is full screen; the topbar ⛶ Full
  // (whole page) must stay on while the child moves between pages
  try {
    var fs = document.fullscreenElement;
    if (fs && v && (fs === v || v.contains(fs)) && document.exitFullscreen) document.exitFullscreen();
  } catch (e) {}
  if (!SB) return;
  SB.reading = false; SB.seq++;
  cancelAnimationFrame(SB.raf); clearTimeout(SB.flipTimer);
  stopAudio();
}

document.addEventListener('keydown', function (e) {
  var v = document.getElementById('view-storybook');
  if (!v || v.hidden || !SB) return;
  if (e.key === 'ArrowRight') sbTurn(1);
  else if (e.key === 'ArrowLeft') sbTurn(-1);
});
