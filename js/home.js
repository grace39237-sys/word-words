'use strict';
/* home.js: home, Oxford levels, Class Word grades, subjects */

function subjectTile(s, onTap) {
  var b = document.createElement('button');
  b.className = 'subjectcard tone-' + (s.tone || 'sky');
  var ic = document.createElement('span');
  ic.className = 'sicon';
  ic.textContent = s.icon;
  var nm = document.createElement('span');
  nm.className = 'sname';
  nm.textContent = s.name;
  b.appendChild(ic);
  b.appendChild(nm);
  if (s.desc) {
    var d = document.createElement('span');
    d.className = 'sdesc';
    d.textContent = s.desc;
    b.appendChild(d);
  }
  b.addEventListener('click', onTap);
  return b;
}
function updateHero() {
  var st = $('heroStats');
  if (!st) return;
  var streak = getStreak(), stars = totalStars();
  st.innerHTML = '';
  if (streak > 0) st.innerHTML += '<span class="stat">🔥 ' + streak + (streak === 1 ? ' day' : ' days') + '</span>';
  if (stars > 0) st.innerHTML += '<span class="stat">⭐ ' + stars + '</span>';
  st.hidden = !st.innerHTML;
  $('heroTitle').textContent = streak > 1 ? 'Welcome back!' : "Hello! Let's learn today.";
}
function renderHome() {
  var list = $('subjectList');
  list.innerHTML = '';
  SUBJECTS.forEach(function (s) {
    list.appendChild(subjectTile(s, function () {
      if (s.id === 'plus') openOxford();
      else if (s.id === 'studybooks') { show('books'); renderBooks(); }
      else if (s.id === 'classword') openClassWord();
      else if (s.id === 'quizhub') openQuizHub();
      else if (s.id === 'stories') { show('stories'); renderStories(); }
      else if (s.id === 'bible') { location.href = (location.protocol === 'file:') ? 'bible/biblestory.html' : '/bible/biblestory.php'; }
      else renderGrades(s);
    }));
  });
  var t = $('teacherLink');
  if (t) t.onclick = function () { show('books'); renderTeacherBooks(); };
  updateHero();
}

/* ---------- quiz hub: class -> subject (same steps as Study Books), then term/topic/type ---------- */
function openQuizHub() {
  window.quizHubLevel = 'grades';
  show('quizhub');
  $('quizHubSub').textContent = 'Pick your class';
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📝 Quiz'}
  ]);
  var list = $('quizHubList');
  list.className = 'gradelist';
  list.innerHTML = '';
  GRADES.forEach(function (g) {
    if (g.id === 'kg') return; // no KG quizzes yet
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = g.name + ' →';
    b.addEventListener('click', function () { openQuizSubjects(g); });
    list.appendChild(b);
  });
}
function openQuizSubjects(g) {
  window.quizHubLevel = 'subjects';
  show('quizhub');
  $('quizHubSub').textContent = g.name + ' — pick a subject';
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📝 Quiz', fn: openQuizHub},
    {label: g.name}
  ]);
  var list = $('quizHubList');
  list.className = 'gradelist';
  list.innerHTML = '';
  var back = document.createElement('button');
  back.className = 'gradebtn';
  back.textContent = '← Classes';
  back.addEventListener('click', openQuizHub);
  list.appendChild(back);
  QUIZ_SUBJECTS.forEach(function (q) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = q.icon + ' ' + q.name;
    b.addEventListener('click', function () { sqSubject = q.id; renderSQPick(g.id, g.name); });
    list.appendChild(b);
  });
}

/* ---------- study books ---------- */
var BOOK_SUBJECTS = [
  { id: 'English', name: 'English', icon: '📖' },
  { id: 'Math', name: 'Mathematics', icon: '🔢' },
  { id: 'Science', name: 'Science', icon: '🔬' },
  { id: 'Social', name: 'Social Studies', icon: '🌍' }
];
function renderBooks() {
  var list = $('bookList');
  list.innerHTML = '';
  $('booksTitle').textContent = '📖 Study Books';
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📖 Books'}
  ]);
  GRADES.forEach(function (g) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = g.name + ' →';
    b.addEventListener('click', function () { renderBookSubjects(g); });
    list.appendChild(b);
  });
}
function renderBookSubjects(g) {
  var list = $('bookList');
  list.innerHTML = '';
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📖 Books', fn: renderBooks},
    {label: g.name}
  ]);
  var back = document.createElement('button');
  back.className = 'gradebtn';
  back.textContent = '← Grades';
  back.addEventListener('click', renderBooks);
  list.appendChild(back);
  BOOK_SUBJECTS.forEach(function (s) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = s.icon + ' ' + s.name;
    b.addEventListener('click', function () {
      location.href = 'books/' + g.id.toUpperCase() + '_' + s.id + '.html';
    });
    list.appendChild(b);
  });
}

/* ---------- teacher books ---------- */
function renderTeacherBooks() {
  var list = $('bookList');
  list.innerHTML = '';
  $('booksTitle').textContent = "📖 Teacher's Books";
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: "📖 Teacher's Books"}
  ]);
  GRADES.forEach(function (g) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = g.name + ' →';
    b.addEventListener('click', function () { renderTeacherBookSubjects(g); });
    list.appendChild(b);
  });
}
function renderTeacherBookSubjects(g) {
  var list = $('bookList');
  list.innerHTML = '';
  $('booksTitle').textContent = "📖 Teacher's Books";
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: "📖 Teacher's Books", fn: renderTeacherBooks},
    {label: g.name}
  ]);
  var back = document.createElement('button');
  back.className = 'gradebtn';
  back.textContent = '← Grades';
  back.addEventListener('click', renderTeacherBooks);
  list.appendChild(back);
  BOOK_SUBJECTS.forEach(function (s) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = s.icon + ' ' + s.name;
    b.addEventListener('click', function () {
      location.href = 'books/' + g.id.toUpperCase() + '_' + s.id + '_teacher.html';
    });
    list.appendChild(b);
  });
}

/* ---------- grades ---------- */
function renderGrades(subj) {
  curSubject = subj;
  $('gradesTitle').textContent = subj.icon + ' ' + subj.name;
  var list = $('gradeList');
  list.innerHTML = '';
  GRADES.forEach(function (g) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = g.name + ' →';
    b.addEventListener('click', function () { onGradeTap(subj, g); });
    list.appendChild(b);
  });
  show('grades');
}

/* ---------- curriculum units ---------- */
function getUnits(subj, grade) {
  if (!CURR || !CURR.grades) return null;
  var g = null;
  for (var i = 0; i < CURR.grades.length; i++) {
    if (CURR.grades[i].id === grade.id) { g = CURR.grades[i]; break; }
  }
  if (!g || !g.subjects) return null;
  var key = SUBJ2CURR[subj.id];
  var u = key ? g.subjects[key] : null;
  return (u && u.length) ? u : null;
}
function onGradeTap(subj, grade) {
  curSubject = subj;
  curGrade = grade;
  if (grade.id === 'kg') { renderComing(subj, grade); return; } // no KG curriculum
  var units = getUnits(subj, grade);
  if (units) renderUnits(subj, grade, units);
  else renderComing(subj, grade); // curriculum missing -> fall back
}
function renderUnits(subj, grade, units) {
  curSubject = subj;
  curGrade = grade;
  $('unitsTitle').textContent = subj.icon + ' ' + grade.short + ' ' + subj.name;
  var list = $('unitList');
  list.innerHTML = '';
  units.forEach(function (u, idx) {
    var b = document.createElement('button');
    b.className = 'gradebtn';
    b.textContent = (idx + 1) + '. ' + u + ' →';
    b.addEventListener('click', function () { renderUnitComing(subj, grade, u); });
    list.appendChild(b);
  });
  show('units');
}
function renderUnitComing(subj, grade, unit) {
  curSubject = subj;
  curGrade = grade;
  curUnit = unit;
  $('unitComingTitle').textContent = unit;
  $('unitComingText').textContent = 'Study sets for "' + unit + '" (' + grade.short + ' ' + subj.name + ') are coming soon!';
  show('unitcoming');
}

/* ---------- coming soon ---------- */
function renderComing(subj, grade) {
  curSubject = subj;
  curGrade = grade;
  $('comingEmoji').textContent = subj.icon;
  $('comingTitle').textContent = grade.short + ' ' + subj.name;
  $('comingText').textContent = grade.short + ' ' + subj.name + ' sets are coming soon!';
  show('coming');
}

/* gold star badge on a level bubble: best quiz result so far (1-3) */
function addStarBadge(btn, packId) {
  var n = getStars(packId);
  if (!n) return;
  var bd = document.createElement('span');
  bd.className = 'lvlbadge';
  bd.textContent = '★' + n;
  bd.setAttribute('aria-hidden', 'true');
  btn.appendChild(bd);
}

/* ---------- oxford 3000 packs ---------- */
function openOxford() {
  CLASSW = null;
  show('oxford');
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📚 Oxford Plus'}
  ]);
  renderOxford();
}
function renderOxford() {
  var list = $('packList');
  list.innerHTML = '';
  if (!DATA_OK) {
    list.innerHTML = '<p class="subtitle">⚠️ Could not load words.<br>Check your connection and reload.</p>';
    return;
  }
  var note = document.createElement('p');
  note.className = 'lvlhead';
  note.textContent = '354 words per level';
  list.appendChild(note);

  var grid = document.createElement('div');
  grid.className = 'lvlgrid';
  var svgNS = 'http://www.w3.org/2000/svg';
  var C = (2 * Math.PI * 34).toFixed(1);
  PACKS.forEach(function (p) {
    var lv = p.id.replace(/^p/, '');
    var mastered = getMastered(p.id).length;
    var pct = p.count ? mastered / p.count : 0;
    var done = pct >= 1;

    var b = document.createElement('button');
    b.className = 'lvlbtn' + (done ? ' done' : '');
    b.setAttribute('aria-label', 'Level ' + lv + ' - ' + Math.round(pct * 100) + '% mastered');

    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('class', 'lvlring');
    svg.setAttribute('aria-hidden', 'true');
    var bg = document.createElementNS(svgNS, 'circle');
    bg.setAttribute('cx', '40'); bg.setAttribute('cy', '40'); bg.setAttribute('r', '34');
    bg.setAttribute('class', 'ringbg');
    var fg = document.createElementNS(svgNS, 'circle');
    fg.setAttribute('cx', '40'); fg.setAttribute('cy', '40'); fg.setAttribute('r', '34');
    fg.setAttribute('class', 'ringfg');
    fg.style.strokeDasharray = C;
    fg.style.strokeDashoffset = (C * (1 - pct)).toFixed(1);
    svg.appendChild(bg);
    svg.appendChild(fg);
    b.appendChild(svg);

    var num = document.createElement('span');
    num.className = 'lvlnum';
    num.textContent = lv;
    b.appendChild(num);

    if (pct > 0) {
      var pc = document.createElement('span');
      pc.className = 'lvlpct';
      pc.textContent = done ? '✓' : Math.round(pct * 100) + '%';
      b.appendChild(pc);
    }

    addStarBadge(b, p.id);
    b.addEventListener('click', function () { openMode(p); });
    grid.appendChild(b);
  });
  list.appendChild(grid);
}

/* ---------- class word ---------- */
var CW_GRADES = [
  { id: 'KG', name: 'Kindergarten' },
  { id: 'P1', name: 'Primary 1' },
  { id: 'P2', name: 'Primary 2' },
  { id: 'P3', name: 'Primary 3' },
  { id: 'P4', name: 'Primary 4' },
  { id: 'P5', name: 'Primary 5' },
  { id: 'P6', name: 'Primary 6' },
  { id: 'P7', name: 'Primary 7' }
];
var KG_TOPICS = [
  { id: 'relating', name: 'Relating with Others', icon: '👨‍👩‍👧' },
  { id: 'selfcare', name: 'Taking Care of Self', icon: '🧼' },
  { id: 'animals', name: 'Animals', icon: '🐾' },
  { id: 'naturefood', name: 'Nature & Food', icon: '🌿' },
  { id: 'daily', name: 'Daily Life', icon: '🏠' },
  { id: 'math', name: 'Math Concepts', icon: '🔢' }
];
function openClassWord() {
  CLASSW = null;
  show('classword');
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '🏫 Class Word'}
  ]);
  renderClassGrades();
}
function renderClassGrades() {
  var list = $('cwList');
  list.innerHTML = '';
  if (!CLASSWORDS) {
    list.innerHTML = '<p class="subtitle">\u26a0\ufe0f Could not load words.<br>Check your connection and reload.</p>';
    return;
  }
  var grid = document.createElement('div');
  grid.className = 'lvlgrid';
  var svgNS = 'http://www.w3.org/2000/svg';
  var C = (2 * Math.PI * 34).toFixed(1);
  CW_GRADES.forEach(function (g) {
    var words = CLASSWORDS[g.id] || [];
    var pid = 'cw-' + g.id.toLowerCase();
    var label = g.id === 'KG' ? 'KG' : g.id.replace(/^P/, '');
    var mastered = getMastered(pid).length;
    var pct = words.length ? mastered / words.length : 0;
    var done = pct >= 1;

    var b = document.createElement('button');
    b.className = 'lvlbtn' + (done ? ' done' : '');
    b.setAttribute('aria-label', g.name + ' - ' + Math.round(pct * 100) + '% mastered');

    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('class', 'lvlring');
    svg.setAttribute('aria-hidden', 'true');
    var bg = document.createElementNS(svgNS, 'circle');
    bg.setAttribute('cx', '40'); bg.setAttribute('cy', '40'); bg.setAttribute('r', '34');
    bg.setAttribute('class', 'ringbg');
    var fg = document.createElementNS(svgNS, 'circle');
    fg.setAttribute('cx', '40'); fg.setAttribute('cy', '40'); fg.setAttribute('r', '34');
    fg.setAttribute('class', 'ringfg');
    fg.style.strokeDasharray = C;
    fg.style.strokeDashoffset = (C * (1 - pct)).toFixed(1);
    svg.appendChild(bg);
    svg.appendChild(fg);
    b.appendChild(svg);

    var num = document.createElement('span');
    num.className = 'lvlnum';
    num.textContent = label;
    b.appendChild(num);

    if (pct > 0) {
      var pc = document.createElement('span');
      pc.className = 'lvlpct';
      pc.textContent = done ? '✓' : Math.round(pct * 100) + '%';
      b.appendChild(pc);
    }

    addStarBadge(b, pid);
    b.addEventListener('click', function () { openClassGrade(g); });
    grid.appendChild(b);
  });
  list.appendChild(grid);
}

function openClassGrade(g) {
  if (g.id === 'KG') { renderKgTopics(); return; }
  CLASSW = CLASSWORDS[g.id] || [];
  var p = { id: 'cw-' + g.id.toLowerCase(), title: g.name, from: 0, to: CLASSW.length, count: CLASSW.length, src: 'classword' };
  openMode(p);
}
function renderKgTopics() {
  var list = $('cwList');
  list.innerHTML = '';
  var words = CLASSWORDS['KG'] || [];
  var note = document.createElement('p');
  note.className = 'lvlhead';
  note.textContent = 'Pick a topic';
  list.appendChild(note);
  var grid = document.createElement('div');
  grid.className = 'lvlgrid';
  var svgNS = 'http://www.w3.org/2000/svg';
  var C = (2 * Math.PI * 34).toFixed(1);
  KG_TOPICS.forEach(function (t) {
    var tw = words.filter(function (w) { return w.topic === t.id; });
    var pid = 'cw-kg-' + t.id;
    var mastered = getMastered(pid).length;
    var pct = tw.length ? mastered / tw.length : 0;
    var done = pct >= 1;
    var b = document.createElement('button');
    b.className = 'lvlbtn topicbtn' + (done ? ' done' : '');
    b.setAttribute('aria-label', t.name + ' - ' + tw.length + ' words');
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 80 80');
    svg.setAttribute('class', 'lvlring');
    svg.setAttribute('aria-hidden', 'true');
    var bg = document.createElementNS(svgNS, 'circle');
    bg.setAttribute('cx', '40'); bg.setAttribute('cy', '40'); bg.setAttribute('r', '34');
    bg.setAttribute('class', 'ringbg');
    var fg = document.createElementNS(svgNS, 'circle');
    fg.setAttribute('cx', '40'); fg.setAttribute('cy', '40'); fg.setAttribute('r', '34');
    fg.setAttribute('class', 'ringfg');
    fg.style.strokeDasharray = C;
    fg.style.strokeDashoffset = (C * (1 - pct)).toFixed(1);
    svg.appendChild(bg); svg.appendChild(fg);
    b.appendChild(svg);
    var ic = document.createElement('span');
    ic.className = 'topicicon';
    ic.textContent = t.icon;
    b.appendChild(ic);
    var nm = document.createElement('span');
    nm.className = 'topicname';
    nm.textContent = t.name;
    b.appendChild(nm);
    addStarBadge(b, pid);
    b.addEventListener('click', function () {
      CLASSW = tw;
      var p = { id: pid, title: 'Kindergarten · ' + t.name, from: 0, to: tw.length, count: tw.length, src: 'classword' };
      openMode(p);
    });
    grid.appendChild(b);
  });
  list.appendChild(grid);
}

/* ---------- level : choose study mode ---------- */
function openMode(p) {
  curPack = p;
  $('modeTitle').textContent = p.title;
  $('modeMascot').innerHTML = mangoSVG('happy', 72);
  var mastered = getMastered(p.id).length;
  var left = Math.max(0, p.count - mastered);
  $('modeInfo').textContent = p.count + ' words' + (p.src === 'classword' ? '' : ' · Level ' + p.title.replace('Level ', '') + ' of 20');
  $('modeProgFill').style.width = Math.round(mastered / p.count * 100) + '%';
  $('modeProgText').textContent = mastered + ' of ' + p.count + ' words known';
  // Continue = only the words not marked "I know it" yet
  var cont = $('btnCardsContinue');
  cont.hidden = !(mastered > 0 && left > 0);
  $('continueLeft').textContent = left + (left === 1 ? ' word left' : ' words left');
  var stars = getStars(p.id);
  var bs = $('modeBestStars');
  if (stars) showStars(bs, stars); else bs.hidden = true;
  var best = getBest(p.id);
  $('modeBestText').textContent = best ? '🏆 Best quiz score: ' + best + '/10' : '';
  var hint = $('modeDlHint');
  if (!navigator.onLine && location.protocol !== 'file:') {
    hint.textContent = '📴 You are offline — connect to the internet to load pictures and audio.';
  } else {
    hint.textContent = '';
  }
  show('mode');
  // Breadcrumb
  var subj = SUBJECTS.find(function(s) { return s.id === p.src; });
  var subjLabel = subj ? subj.icon + ' ' + subj.name : p.src;
  var backFn = p.src === 'classword' ? openClassWord : function() { openOxford(); };
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: subjLabel, fn: backFn},
    {label: '📦 ' + p.title}
  ]);
}
