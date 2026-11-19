'use strict';
/* reader.js: stories/bible reader, Play All button, word popup */

/* ---------- reading: stories & bible ---------- */
var STORIES = null, BIBLE = null;
var readerItem = null, readerKind = null, readerLevel = 'starter';
var readerPlaying = false;

function fetchJsonWithRetry(url) {
  var attempts = 0;
  function attempt() {
    attempts++;
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 10000);
    return fetch(url, { signal: controller.signal }).then(function (r) { clearTimeout(timer); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }).catch(function () { clearTimeout(timer); if (attempts < 3) return new Promise(function (resolve) { setTimeout(resolve, 500); }).then(attempt); return null; });
  }
  return attempt();
}

function loadReading(cb) {
  var n = 0;
  function done() { if (++n === 2 && cb) cb(); }
  if (STORIES && BIBLE) { if (cb) cb(); return; }
  if (!STORIES) fetchJsonWithRetry('data/stories.json').then(function (d) { if (d) STORIES = d; done(); });
  else done();
  if (!BIBLE) fetchJsonWithRetry('data/bible.json').then(function (d) { if (d) BIBLE = d; done(); });
  else done();
}

function renderReadLevels(kind) {
  var data = kind === 'stories' ? STORIES : BIBLE;
  if (!data) return;
  var items = kind === 'stories' ? data.stories : data.verses;
  var lvBox = $(kind === 'stories' ? 'storyLevels' : 'bibleLevels');
  var listBox = $(kind === 'stories' ? 'storyList' : 'bibleList');
  lvBox.innerHTML = ''; listBox.innerHTML = '';
  if (kind === 'stories') {
    // bookshelf: book covers, no level picker (level chosen inside reader)
    var shelf = document.createElement('div');
    shelf.className = 'bookshelf';
    items.forEach(function (it) {
      var book = document.createElement('button');
      book.className = 'book';
          book.innerHTML = (it.images && it.images[0] ? '<img class="bookcover" src="' + it.images[0].replace('-start.webp', '-thumb.webp') + '" alt="' + it.title + '" loading="lazy" style="max-width:100%;height:auto;display:block;border-radius:12px">' : '<span class="bookicon">' + it.icon + '</span>') + '<span class="booktitle">' + it.title + '</span>';
      book.addEventListener('click', function () { openReader(kind, it, 'starter'); });
      shelf.appendChild(book);
    });
    listBox.appendChild(shelf);
  } else {
    // bible: level picker then list
    data.levels.forEach(function (lv) {
      var b = document.createElement('button');
      b.className = 'levelbtn';
      b.innerHTML = '<span class="topicicon">' + lv.icon + '</span><span>' + lv.name + '<br><small>' + lv.desc + '</small></span>';
      b.addEventListener('click', function () {
        listBox.innerHTML = '';
        items.forEach(function (it) {
          var c = document.createElement('button');
          c.className = 'storycard';
          c.innerHTML = '<span>✝️ ' + it.ref + '</span>';
          c.addEventListener('click', function () { openReader(kind, it, lv.id); });
          listBox.appendChild(c);
        });
        listBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      lvBox.appendChild(b);
    });
  }
}

function renderStories() { loadReading(function () { renderReadLevels('stories'); }); }
function renderBible() { loadReading(function () { renderReadLevels('bible'); }); }

function openReader(kind, item, level) {
  readerKind = kind; readerItem = item; readerLevel = level || 'starter';
  BACKTO.reader = kind;
  var title = kind === 'stories' ? (item.icon + ' ' + item.title) : ('✝️ ' + item.ref);
  $('readerTitle').textContent = title;
  $('readerRef').textContent = kind === 'stories' ? '' : (item.theme || '');
  drawReader();
  show('reader');
}

var SKIPW = {a:1, an:1, the:1, in:1, on:1, at:1, to:1, of:1, for:1, with:1, by:1, from:1, into:1, over:1, under:1, through:1, during:1, before:1, after:1, above:1, below:1, up:1, down:1, out:1, off:1, about:1, and:1, but:1, or:1, so:1, because:1, i:1, you:1, he:1, she:1, it:1, we:1, they:1, me:1, him:1, her:1, us:1, them:1, my:1, your:1, his:1, its:1, our:1, their:1, is:1, are:1, was:1, were:1, be:1, been:1, being:1, have:1, has:1, had:1, do:1, does:1, did:1, will:1, would:1, can:1, could:1, shall:1, should:1, may:1, might:1, must:1, this:1, that:1, these:1, those:1, as:1, if:1, when:1, not:1, no:1};

function drawReader() {
  var t = readerItem.texts[readerLevel] || readerItem.texts.starter;
  var body = $('readerBody');
  body.innerHTML = ''; var storyImgs = (readerKind === 'stories' && readerItem.images && readerItem.images.length) ? readerItem.images : []; function storyImg(src, label) { var im = document.createElement('img'); im.className = 'storyimg'; im.src = src; im.alt = label; im.loading = 'lazy'; im.style.maxWidth = '100%'; im.style.height = 'auto'; im.style.display = 'block'; im.style.margin = '14px auto'; im.style.borderRadius = '12px'; return im; }
  var sentences = t.split('\n');
  var sid = readerItem.id || readerItem.ref.replace(/[^a-z0-9]/gi, '');
  sentences.forEach(function (s, idx) {
    var wrap = document.createElement('div');
    wrap.className = 'sent';
    var btn = document.createElement('button');
    btn.className = 'sentplay';
    btn.textContent = '🔊';
    var afile = 'audio/story_' + sid + '_' + readerLevel + '_' + idx + '.mp3';
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (readerPlaying) { readerPlaying = false; $('readerPlayAll').textContent = '▶ Play All'; }
      document.querySelectorAll('.sentplay.playing').forEach(function (b) { b.classList.remove('playing'); });
      btn.classList.add('playing');
      playAudioFile(afile, function () { btn.classList.remove('playing'); });
    });
    var txt = document.createElement('span');
    txt.className = 'senttext';
    // tappable words
    s.split(/(\s+)/).forEach(function (tok) {
      if (/^\s+$/.test(tok) || tok === '') { txt.appendChild(document.createTextNode(tok)); return; }
      var clean = tok.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '');
      if (clean && !SKIPW[clean] && findWordDef(clean)) {
        var sp = document.createElement('span');
        sp.className = 'wtap';
        sp.textContent = tok;
        sp.addEventListener('click', function (e) {
          e.stopPropagation();
          showWordPop(tok, findWordDef(clean));
        });
        txt.appendChild(sp);
      } else {
        txt.appendChild(document.createTextNode(tok));
      }
    });
    wrap.appendChild(btn);
    wrap.appendChild(txt);
    body.appendChild(wrap); if (storyImgs[0] && idx === 0) body.appendChild(storyImg(storyImgs[0], 'Story beginning')); if (storyImgs[1] && idx === Math.floor(sentences.length / 2)) body.appendChild(storyImg(storyImgs[1], 'Story middle'));
  });
  if (storyImgs[2]) body.appendChild(storyImg(storyImgs[2], 'Story ending')); var moral = $('readerMoral');
  if (readerKind === 'stories' && readerItem.moral) {
    moral.textContent = '💡 ' + readerItem.moral;
    moral.hidden = false;
  } else { moral.hidden = true; }
  ['readerL1', 'readerL2', 'readerL3'].forEach(function (id, i) {
    var lv = ['starter', 'easy', 'middle'][i];
    $(id).classList.toggle('chipon', lv === readerLevel);
  });
}

function findWordDef(w) {
  if (!WORDS || !WORDS.length) return null;
  for (var i = 0; i < WORDS.length; i++) {
    if (WORDS[i].w.toLowerCase() === w) return WORDS[i].def;
  }
  return null;
}

function showWordPop(word, def) {
  var old = document.querySelector('.wordpop');
  if (old) old.remove();
  var pop = document.createElement('div');
  pop.className = 'wordpop';
  pop.innerHTML = '<div class="wpw">' + word + '</div><div class="wpd">' + def + '</div>';
  document.body.appendChild(pop);
  pop.addEventListener('click', function () { pop.remove(); });
  setTimeout(function () { if (pop.parentNode) pop.remove(); }, 4000);
}

function playAudioFile(file, onend) {
  stopAudio();
  var a = new Audio(file);
  curAudio = a;
  try { a.playbackRate = getNarrationSpeedRate(); a.preservesPitch = true; } catch (e) {}
  a.onended = onend;
  a.onerror = onend;
  a.play().catch(onend);
}

document.addEventListener('DOMContentLoaded', function () {
  $('readerL1').addEventListener('click', function () { readerLevel = 'starter'; drawReader(); });
  $('readerL2').addEventListener('click', function () { readerLevel = 'easy'; drawReader(); });
  $('readerL3').addEventListener('click', function () { readerLevel = 'middle'; drawReader(); });
  // Play All: play all sentences in order
  $('readerPlayAll').addEventListener('click', function () {
    if (readerPlaying) { stopAudio(); readerPlaying = false; $('readerPlayAll').textContent = '▶ Play All'; return; }
    var t = readerItem.texts[readerLevel] || readerItem.texts.starter;
    var sentences = t.split('\n').filter(function (s) { return s.trim(); });
    var sid = readerItem.id || (readerItem.ref || '').replace(/[^a-z0-9]/gi, '');
    var files = sentences.map(function (s, idx) {
      return 'audio/story_' + sid + '_' + readerLevel + '_' + idx + '.mp3';
    });
    readerPlaying = true;
    $('readerPlayAll').textContent = '⏹ Stop';
    document.querySelectorAll('.sentplay.playing').forEach(function (b) { b.classList.remove('playing'); });
    playSeq(files, function () {
      readerPlaying = false;
      $('readerPlayAll').textContent = '▶ Play All';
    });
  });
  // Narration speed pill, next to Play All
  function updSpeedPill() { var lv = getNarrationSpeedLevel(); var n = $('readerSpeedLevel'); if (n) n.textContent = lv; var mn = $('readerSpeedMinus'); if (mn) mn.disabled = (lv <= 1); var pl = $('readerSpeedPlus'); if (pl) pl.disabled = (lv >= 5); }
  var speedMinus = $('readerSpeedMinus');
  if (speedMinus) speedMinus.addEventListener('click', function () { setNarrationSpeedLevel(getNarrationSpeedLevel() - 1); updSpeedPill(); });
  var speedPlus = $('readerSpeedPlus');
  if (speedPlus) speedPlus.addEventListener('click', function () { setNarrationSpeedLevel(getNarrationSpeedLevel() + 1); updSpeedPill(); });
  updSpeedPill();
});

