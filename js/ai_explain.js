'use strict';
/* ai_explain.js — "Ask Mango" chat (OPTIONAL module).
 *
 * Mango is the WordWords mascot (orange, leaf sprout). A centered Mango
 * button sits at the top of the flashcard view and the subject-quiz
 * view. Tap it and a panel opens where Mango asks what the child wants
 * to know; the child types a word or a question and sends it.
 *
 * Modes (all through the same-origin ai_explain.php proxy):
 * - word: typed word (or the "this word" chip) -> meaning + example.
 * - question: the "this question" chip on a quiz -> explains what the
 *   question is ASKING. It never reveals the answer itself; a small hint is allowed.
 * - ask: typed free question -> answered directly in simple English.
 *
 * Separation rules (offline-first PWA must keep working without it):
 * - This file is fully self-contained. It does NOT edit flashcards.js,
 *   subject_quiz.js, common.js, or any other module. It only READS the
 *   current word from #fcWord and the current quiz question from the
 *   global sqQuiz object, and inserts its own bar (button + panel) as
 *   the first child of the visible view. No existing element is moved
 *   or changed.
 * - If this file fails to load, is removed, or the server endpoint is
 *   missing, flashcards and quizzes keep working exactly as before.
 * - If the device is OFFLINE, a previously answered word/question is
 *   shown from the local cache; a new one shows a short "needs
 *   internet" note.
 * - The API key is NEVER in this file, nor in ai_explain.php. The key
 *   lives in mango_key.php on the server (uploaded once, never
 *   re-staged), which ai_explain.php includes.
 * - Answers are cached in localStorage (max 300 entries, oldest first
 *   out) so repeat views cost zero API calls and work offline.
 */
(function () {
  var CACHE_KEY = 'ww_ai_explain_v1';
  var MAX_CACHE = 300;
  var currentWord = '';
  var panelOpen = false;
  var askSeq = 0;
  var lastView = '';

  var bar, btn, panel, chatEl, chipEl, inputEl, rowEl;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function $(id) { return document.getElementById(id); }
  function isShown(el) { return !!el && el.offsetParent !== null; }

  function loadCache() {
    try { return JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; }
    catch (e) { return {}; }
  }
  function saveCache(cache) {
    try {
      var keys = Object.keys(cache);
      while (keys.length > MAX_CACHE) { delete cache[keys.shift()]; }
      localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
    } catch (e) { /* storage full or blocked: feature still works, just uncached */ }
  }

  function injectStyles() {
    var st = document.createElement('style');
    st.textContent =
      '#mangoBar{text-align:center;margin:8px 0}' +
      '#mangoBtn{font-size:17px;min-height:46px;padding:8px 18px;border-radius:20px;border:2px solid #f97316;background:#fff;color:#c2410c;cursor:pointer}' +
      '#mangoBtn:active{transform:scale(.97)}' +
      '#mangoPanel{margin:10px auto 0;max-width:520px;max-height:50vh;overflow-y:auto;text-align:left;background:#fff7ed;border:2px solid #fdba74;border-radius:16px;padding:12px 14px;font-size:18px;line-height:1.45}' +
      '#mangoPanel .mango-head{display:flex;justify-content:space-between;align-items:center;font-weight:700;color:#ea580c;margin-bottom:6px}' +
      '#mangoPanel .mango-close{border:none;background:none;font-size:22px;cursor:pointer;line-height:1;padding:0 2px;margin-left:auto}' +
      '#mangoPanel .mango-user{margin:8px 0 4px;color:#1e40af}' +
      '#mangoPanel .mango-ans{margin:0 0 8px}' +
      '#mangoPanel .mango-note{margin:8px 0;color:#6b7280;font-size:16px}' +
      '#mangoPanel .mango-chip{display:none;margin:0 0 8px;padding:6px 14px;border-radius:16px;border:2px solid #f97316;background:#fff;color:#c2410c;font-size:16px;cursor:pointer}' +
      '#mangoPanel .mango-row{display:flex;gap:8px;margin-top:8px}' +
      '#mangoPanel .mango-input{flex:1;min-width:0;font-size:17px;padding:8px 10px;border:2px solid #fdba74;border-radius:12px}' +
      '#mangoPanel .mango-send{font-size:17px;padding:8px 14px;border-radius:12px;border:none;background:#f97316;color:#fff;cursor:pointer}' +
      '#mangoPanel .mango-send:active{transform:scale(.97)}';
    document.head.appendChild(st);
  }

  function buildUI() {
    bar = document.createElement('div');
    bar.id = 'mangoBar';
    bar.style.display = 'none';
    btn = document.createElement('button');
    btn.id = 'mangoBtn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Ask Mango');
    btn.textContent = '🥭 Ask Mango';
    panel = document.createElement('div');
    panel.id = 'mangoPanel';
    panel.hidden = true;
    var head = document.createElement('div');
    head.className = 'mango-head';
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'mango-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    head.appendChild(close);
    chatEl = document.createElement('div');
    chatEl.id = 'mangoChat';
    chipEl = document.createElement('button');
    chipEl.id = 'mangoChip';
    chipEl.type = 'button';
    chipEl.className = 'mango-chip';
    var row = document.createElement('div');
    row.className = 'mango-row';
    rowEl = row;
    inputEl = document.createElement('input');
    inputEl.id = 'mangoInput';
    inputEl.className = 'mango-input';
    inputEl.setAttribute('placeholder', 'Type a word or a question');
    inputEl.setAttribute('aria-label', 'Type a word or a question');
    var send = document.createElement('button');
    send.id = 'mangoSend';
    send.type = 'button';
    send.className = 'mango-send';
    send.textContent = 'Send ➤';
    row.appendChild(inputEl);
    row.appendChild(send);
    panel.appendChild(head);
    panel.appendChild(chatEl);
    panel.appendChild(chipEl);
    panel.appendChild(row);
    bar.appendChild(btn);
    bar.appendChild(panel);
    btn.addEventListener('click', onToggle);
    close.addEventListener('click', closePanel);
    chipEl.addEventListener('click', onChip);
    send.addEventListener('click', onSend);
    inputEl.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') onSend();
    });
    return true;
  }

  function trackWord() {
    var el = $('fcWord');
    if (!el) return;
    function sync() {
      var w = (el.textContent || '').trim().toLowerCase();
      if (w && w !== currentWord) {
        currentWord = w;
        refreshChip();
      }
    }
    sync();
    try {
      new MutationObserver(sync).observe(el, { childList: true, characterData: true, subtree: true });
    } catch (e) { /* observer unavailable: handlers fall back to live text */ }
  }

  // Current card/quiz context, or null when neither view is on screen.
  function getContext() {
    if (isShown($('view-cards'))) {
      var w = currentWord || (($('fcWord') || {}).textContent || '').trim().toLowerCase();
      if (w) return { kind: 'word', key: w, label: w, chip: 'Ask about this word' };
      return null;
    }
    if (isShown($('view-sq_quiz'))) {
      try {
        var sq = window.sqQuiz;
        if (sq && sq.qs && sq.qs[sq.qi] && sq.qs[sq.qi].question) {
          var q = String(sq.qs[sq.qi].question);
          return { kind: 'question', key: 'q:' + q, label: q, chip: 'Ask about this question', type: (sq.qs[sq.qi].type || '') };
        }
      } catch (e) { /* sqQuiz unreadable: no quiz context */ }
      return null;
    }
    return null;
  }

  function visibleView() {
    if (isShown($('view-cards'))) return 'view-cards';
    if (isShown($('view-sq_quiz'))) return 'view-sq_quiz';
    return '';
  }

  function refreshChip() {
    if (!chipEl) return;
    var ctx = getContext();
    if (ctx && panelOpen) {
      chipEl.textContent = '🥭 ' + ctx.chip;
      // Quiz: the answer already appears on open, so the question chip
      // is redundant and stays hidden. The input below stays visible
      // for follow-up questions, as before. Flashcards: chip shown.
      chipEl.style.display = (ctx.kind === 'question') ? 'none' : 'inline-block';
      if (rowEl) rowEl.style.display = '';
    } else {
      chipEl.style.display = 'none';
    }
  }

  // Keep the bar at the top of whichever view is visible.
  function placeBar() {
    if (!bar) return;
    var view = visibleView();
    if (!view) {
      bar.style.display = 'none';
      if (panelOpen) closePanel();
      lastView = '';
      return;
    }
    bar.style.display = 'block';
    var target = $(view);
    if (target && bar.parentNode !== target) {
      target.insertBefore(bar, target.firstChild);
      if (panelOpen) closePanel();
    }
    if (view !== lastView) {
      lastView = view;
      refreshChip();
    }
  }

  function openPanel() {
    if (!panel) return;
    panel.hidden = false;
    if (btn) btn.style.display = 'none';
    panelOpen = true;
    refreshChip();
  }

  function closePanel() {
    if (panel) panel.hidden = true;
    if (btn) btn.style.display = '';
    panelOpen = false;
  }

  function onToggle() {
    if (panelOpen) { closePanel(); return; }
    openPanel();
    // Quiz: answer the current question right away, no extra chip tap.
    // (Flashcards keep the old behavior: panel opens, user picks.)
    var ctx = getContext();
    if (ctx && ctx.kind === 'question') askAbout(ctx.label, 'question', ctx.type);
  }

  function addUser(text) {
    var p = document.createElement('p');
    p.className = 'mango-user';
    p.textContent = '🙋 ' + text;
    chatEl.appendChild(p);
  }

  function addAnswer(html) {
    var d = document.createElement('div');
    d.className = 'mango-ans';
    d.innerHTML = html;
    chatEl.appendChild(d);
    try { panel.scrollTop = panel.scrollHeight; } catch (e) {}
  }

  function addNote(text) {
    var p = document.createElement('p');
    p.className = 'mango-note';
    p.textContent = text;
    chatEl.appendChild(p);
    return p;
  }

  function renderWordAnswer(def, ex) {
    addAnswer('💡 <b>Meaning:</b> ' + esc(def) + '<br>📝 <b>Example:</b> ' + esc(ex));
  }

  function renderTextAnswer(text) {
    addAnswer('💡 ' + esc(text));
  }

  // Ask about text. forcedMode overrides routing ('word' for the word
  // chip, 'question' for the question chip). Free input routes itself:
  // a plain word -> word mode, anything else -> ask mode.
  function askAbout(text, forcedMode, qtype) {
    var t = (text || '').trim();
    if (!t) return;
    var mySeq = ++askSeq;
    var mode = forcedMode;
    if (!mode) {
      var low = t.toLowerCase();
      mode = (/^[a-z][a-z'\- ]{0,39}$/.test(low) && low.indexOf('?') < 0) ? 'word' : 'ask';
    }
    var key;
    var payload;
    if (mode === 'word') {
      key = t.toLowerCase();
      payload = { word: key };
    } else if (mode === 'question') {
      key = 'q:' + (qtype ? qtype + ':' : '') + t;
      payload = { mode: 'question', question: t };
      if (qtype) payload.type = qtype;
    } else {
      key = 'ask:' + t.toLowerCase();
      payload = { mode: 'ask', text: t };
    }
    // One exchange on screen: a new question clears the previous one.
    // (Greeting + chips live outside chatEl, so they stay. Cache untouched.)
    if (chatEl) chatEl.innerHTML = '';
    addUser(t);
    var cache = loadCache();
    if (cache[key]) {
      var c = cache[key];
      if (mode === 'word') renderWordAnswer(c.d, c.e);
      else if (mode === 'question') renderTextAnswer(c.x);
      else renderTextAnswer(c.a);
      return;
    }
    if (!navigator.onLine) {
      addNote('Mango needs internet. This works when you are online. 📶');
      return;
    }
    // Thinking note is removed as soon as an answer, an error, or the
    // timeout arrives, so it can never stick on screen forever.
    var thinkNote = addNote('Thinking… 🤔');
    var ctrl = null;
    var timer = null;
    try {
      ctrl = new AbortController();
      timer = setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, 30000);
    } catch (e) { ctrl = null; }
    function doneThinking() {
      if (timer) { clearTimeout(timer); timer = null; }
      if (thinkNote && thinkNote.parentNode) thinkNote.parentNode.removeChild(thinkNote);
      thinkNote = null;
    }
    fetch('ai_explain.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined
    })
    .then(function (r) { return r.json(); })
    .then(function (data) {
      if (mySeq !== askSeq) return; // superseded by a newer question
      doneThinking();
      if (!data || data.error) {
        addNote((data && data.error) || 'Something went wrong. Try again.');
        return;
      }
      if (mode === 'word') {
        renderWordAnswer(data.definition, data.example);
        cache[key] = { d: data.definition, e: data.example };
      } else if (mode === 'question') {
        renderTextAnswer(data.explanation);
        cache[key] = { x: data.explanation };
      } else {
        renderTextAnswer(data.answer);
        cache[key] = { a: data.answer };
      }
      saveCache(cache);
    })
    .catch(function (err) {
      if (mySeq !== askSeq) return; // superseded by a newer question
      doneThinking();
      if (err && err.name === 'AbortError') addNote('Mango is taking too long. Try again later.');
      else addNote('Could not reach Mango. Try again later.');
    });
  }

  function onSend() {
    if (!inputEl) return;
    var t = (inputEl.value || '').trim();
    if (!t) return;
    inputEl.value = '';
    askAbout(t, null);
  }

  function onChip() {
    var ctx = getContext();
    if (!ctx) return;
    askAbout(ctx.label, ctx.kind, ctx.type);
  }

  function init() {
    // the Windows app (file://) has no server, so Mango cannot answer there: no button
    if (location.protocol === 'file:') return;
    try {
      injectStyles();
      buildUI();
      trackWord();
      setInterval(placeBar, 1000);
      placeBar();
    } catch (e) { /* never break the host app */ }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
