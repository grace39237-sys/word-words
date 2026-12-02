'use strict';
/* rewards.js: Mango mascot (SVG moods), star ratings, daily streak, confetti.
   Loaded right after common.js. Everything here is self-contained: no other module has to
   change if this file is removed except the callers that use mangoSVG / stars / burst. */

/* ---------- Mango the mascot (same look as the home hero) ---------- */
var mangoSeq = 0;
/* mood: happy | cheer | oops | wave. size: pixels. */
function mangoSVG(mood, size) {
  var id = 'mg' + (++mangoSeq);
  var eyes, mouth, arms = '';
  var open = '<path d="M57 98 Q70 120 83 98 Z" fill="#7a2d1a"/><path d="M63 108 Q70 114 77 108 Q70 104 63 108Z" fill="#dd8f97"/>';
  var eyeOpen =
    '<ellipse cx="50" cy="78" rx="15" ry="17" fill="#fff"/><circle cx="53" cy="81" r="8.5" fill="#3d3a6e"/><circle cx="56" cy="77" r="3" fill="#fff"/><circle cx="50" cy="85" r="1.6" fill="#fff"/>' +
    '<ellipse cx="90" cy="78" rx="15" ry="17" fill="#fff"/><circle cx="87" cy="81" r="8.5" fill="#3d3a6e"/><circle cx="90" cy="77" r="3" fill="#fff"/><circle cx="84" cy="85" r="1.6" fill="#fff"/>';
  if (mood === 'cheer') {
    // happy closed eyes, big open mouth, both arms up
    eyes = '<path d="M36 82 Q50 66 64 82" stroke="#3d3a6e" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M76 82 Q90 66 104 82" stroke="#3d3a6e" stroke-width="6" stroke-linecap="round" fill="none"/>';
    mouth = '<path d="M52 96 Q70 128 88 96 Z" fill="#7a2d1a"/><path d="M60 110 Q70 119 80 110 Q70 104 60 110Z" fill="#dd8f97"/>';
    arms = '<circle cx="14" cy="52" r="11" fill="#e5ad6d"/><circle cx="126" cy="52" r="11" fill="#e5ad6d"/>';
  } else if (mood === 'oops') {
    // encouraging "try again" face: small mouth, one sweat drop
    eyes = eyeOpen;
    mouth = '<path d="M60 108 Q70 100 80 108" stroke="#7a2d1a" stroke-width="5" stroke-linecap="round" fill="none"/>' +
      '<path d="M112 40 Q118 52 112 58 Q106 52 112 40Z" fill="#8fd3f4"/>';
    arms = '<circle cx="20" cy="86" r="11" fill="#e5ad6d"/><circle cx="120" cy="86" r="11" fill="#e5ad6d"/>';
  } else {
    eyes = eyeOpen;
    mouth = open;
    arms = '<circle cx="120" cy="86" r="11" fill="#e5ad6d"/><circle cx="20" cy="86" r="11" fill="#e5ad6d"/>';
  }
  var s = size || 64;
  return '<svg class="mango" viewBox="0 0 140 140" width="' + s + '" height="' + s + '" aria-hidden="true" focusable="false">' +
    '<defs><radialGradient id="' + id + '" cx="35%" cy="26%" r="85%"><stop offset="0" stop-color="#ffedb3"/><stop offset=".55" stop-color="#f3c76e"/><stop offset="1" stop-color="#e5a35e"/></radialGradient></defs>' +
    '<ellipse cx="70" cy="130" rx="38" ry="7" fill="rgba(85,75,140,.18)"/>' +
    '<path d="M70 32 C70 24 70 19 71 13" stroke="#5cb87f" stroke-width="5" stroke-linecap="round" fill="none"/>' +
    '<path d="M71 15 C60 5 46 9 44 19 C56 23 66 21 71 15Z" fill="#7cc79c"/><path d="M71 15 C82 3 98 7 100 18 C88 23 77 21 71 15Z" fill="#5cb87f"/>' +
    '<path d="M70 30 C110 30 128 60 128 90 C128 115 104 127 70 127 C36 127 12 115 12 90 C12 60 30 30 70 30Z" fill="url(#' + id + ')"/>' +
    '<ellipse cx="46" cy="54" rx="16" ry="8" fill="#fff" opacity=".4" transform="rotate(-25 46 54)"/>' +
    arms + eyes +
    '<circle cx="30" cy="100" r="8" fill="#e295ad" opacity=".55"/><circle cx="110" cy="100" r="8" fill="#e295ad" opacity=".55"/>' +
    mouth + '</svg>';
}

/* ---------- stars (best result per level / quiz) ---------- */
function starsKey(id) { return 'wsp_stars_' + id; }
function getStars(id) {
  try { return parseInt(localStorage.getItem(starsKey(id)) || '0', 10) || 0; } catch (e) { return 0; }
}
/* keeps the best value; returns true when it is a new record */
function saveBestStars(id, n) {
  if (n <= getStars(id)) return false;
  try { localStorage.setItem(starsKey(id), String(n)); } catch (e) {}
  return true;
}
function totalStars() {
  var sum = 0;
  try {
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf('wsp_stars_') === 0) sum += parseInt(localStorage.getItem(k) || '0', 10) || 0;
    }
  } catch (e) {}
  return sum;
}
/* every finished quiz earns at least one star, so nobody leaves with nothing */
function starsForScore(score, total) {
  var p = total ? score / total : 0;
  return p >= 0.9 ? 3 : (p >= 0.6 ? 2 : 1);
}
function starsHTML(n) {
  var h = '';
  for (var i = 1; i <= 3; i++) h += '<span class="star' + (i <= n ? ' on' : '') + '" style="animation-delay:' + (i * 0.18) + 's">★</span>';
  return h;
}
function showStars(el, n) {
  if (!el) return;
  el.innerHTML = starsHTML(n);
  el.setAttribute('aria-label', n + ' of 3 stars');
  el.hidden = false;
}

/* ---------- daily streak ---------- */
function dateStr(d) {
  function p(x) { return (x < 10 ? '0' : '') + x; }
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}
function readStreak() {
  try { var o = JSON.parse(localStorage.getItem('wsp_streak') || 'null'); if (o && o.last) return o; } catch (e) {}
  return { last: '', n: 0 };
}
/* number of days in a row, counting only if the child studied today or yesterday */
function getStreak() {
  var o = readStreak();
  if (o.last === dateStr(new Date()) || o.last === dateStr(new Date(Date.now() - 864e5))) return o.n;
  return 0;
}
/* call whenever the child does real work (finishes a quiz, answers a card) */
function touchStreak() {
  var o = readStreak(), today = dateStr(new Date());
  if (o.last === today) return;
  o.n = (o.last === dateStr(new Date(Date.now() - 864e5))) ? o.n + 1 : 1;
  o.last = today;
  try { localStorage.setItem('wsp_streak', JSON.stringify(o)); } catch (e) {}
}

/* ---------- confetti ---------- */
var CONFETTI_COLORS = ['#e8cb7d', '#dd8aa8', '#6d9cd9', '#66b984', '#e29a60', '#8a7bd6'];
function confetti(count) {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var host = document.getElementById('fx');
    if (!host) { host = document.createElement('div'); host.id = 'fx'; host.className = 'fx'; host.setAttribute('aria-hidden', 'true'); document.body.appendChild(host); }
    for (var i = 0; i < (count || 40); i++) {
      var s = document.createElement('i');
      s.className = 'cf';
      s.style.left = (Math.random() * 100) + '%';
      s.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      s.style.animationDuration = (1.3 + Math.random() * 1.2) + 's';
      s.style.animationDelay = (Math.random() * 0.4) + 's';
      s.style.transform = 'rotate(' + Math.round(Math.random() * 360) + 'deg)';
      host.appendChild(s);
    }
    setTimeout(function () { host.innerHTML = ''; }, 3200);
  } catch (e) {}
}

/* ---------- toast with Mango (used by the subject quizzes) ---------- */
function toastMango(kind, msg) {
  var t = document.getElementById('toast');
  if (!t) return;
  t.innerHTML = mangoSVG(kind === 'ok' ? 'cheer' : 'oops', 40) + '<span>' + esc(msg) + '</span>';
  t.classList.add('mtoast');
  t.hidden = false;
  clearTimeout(t._timer);
  t._timer = setTimeout(function () { t.hidden = true; t.classList.remove('mtoast'); }, 2600);
}
