'use strict';
/* subject_quiz.js: Subject-specific quizzes (Science/Math/Social P1-P7, 7 question types) */

// Data: loaded from data/quiz_p1_science.json etc.
var SQ_DATA = { science: {}, math: {}, social: {}, english: {}, theme: {}, thememath: {}, themescience: {}, themesocial: {} }; // {subject: {grade: [questions]}}
var sqSubject = 'science'; // current: 'science' | 'math' | 'social'
var sqQuiz = null; // {qs:[], qi:0, score:0, type filter}

var SQ_INFO = {
  science: { name: 'Science Quiz', icon: '🔬', file: 'science' },
  math: { name: 'Math Quiz', icon: '🔢', file: 'math' },
  social: { name: 'Social Quiz', icon: '🌍', file: 'social' },
  english: { name: 'English Quiz', icon: '📝', file: 'english' },
  theme: { name: 'Theme Quiz', icon: '🎯', file: 'theme' },
  thememath: { name: 'Theme Quiz', icon: '🎯', file: 'theme_math' },
  themescience: { name: 'Theme Quiz', icon: '🎯', file: 'theme_science' },
  themesocial: { name: 'Theme Quiz', icon: '🎯', file: 'theme_social' }
};

/* Quiz files are loaded only when a class + subject is opened (they are ~19 MB in all,
   too much to download at every start on mobile data). SQ_DATA[subj][grade] stays
   undefined until its file has arrived (or failed -> []). */
var SQ_PENDING = {};
function sqLoadOne(subj, g, cb) {
  if (!SQ_DATA[subj]) SQ_DATA[subj] = {};
  if (SQ_DATA[subj][g] !== undefined) { cb(); return; }
  var key = subj + '/' + g;
  if (SQ_PENDING[key]) { SQ_PENDING[key].push(cb); return; }
  SQ_PENDING[key] = [cb];
  fetch('data/quiz_' + g + '_' + SQ_INFO[subj].file + '.json?v=2').then(function(r) {
    if (!r.ok) throw 0;
    return r.json();
  }).then(function(data) {
    SQ_DATA[subj][g] = Array.isArray(data) ? data.filter(sqValid) : [];
  }).catch(function() {
    SQ_DATA[subj][g] = [];
  }).then(function() {
    var cbs = SQ_PENDING[key] || [];
    delete SQ_PENDING[key];
    cbs.forEach(function(f) { try { f(); } catch (e) {} });
  });
}
/* a subject's own questions + its theme questions for one class */
function sqThemeKey(subj) { return subj === 'english' ? 'theme' : 'theme' + subj; }
function sqEnsure(subj, g, cb) {
  var left = 2;
  function one() { if (--left === 0) cb(); }
  sqLoadOne(subj, g, one);
  if (SQ_INFO[sqThemeKey(subj)]) sqLoadOne(sqThemeKey(subj), g, one); else one();
}
function sqLoaded(subj, g) { return !!(SQ_DATA[subj] && SQ_DATA[subj][g] !== undefined); }

/* A question whose data cannot be shown or answered is left out instead of breaking the quiz. */
function sqValid(q) {
  if (!q || typeof q.question !== 'string') return false;
  var a = q.answer, o = q.options;
  var list = function(x) { return Array.isArray(x) && x.length > 0; };
  switch (q.type) {
    case 'multiple_choice': return list(o) && o.indexOf(a) !== -1;
    case 'true_false': return typeof a === 'string' && /^(true|false|correct|wrong|yes|no)$/i.test(a.trim());
    case 'matching': return !!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).length > 0;
    case 'fill_blank': return a !== null && a !== undefined && String(a).trim() !== '';
    case 'sequencing': return list(a);
    case 'categorization': return !!a && typeof a === 'object' && !Array.isArray(a) && Object.keys(a).every(function(k) { return Array.isArray(a[k]); });
    case 'multi_select': return list(a) && list(o) && a.every(function(x) { return o.indexOf(x) !== -1; });
    case 'comprehension': return list(o) ? o.indexOf(a) !== -1 : (a !== null && a !== undefined && String(a).trim() !== '');
    default: return false;
  }
}

function loadSubjectQuizData() {
  checkBookQuizLink();
  checkBooksLink();
}

/* Book deep link: index.html#sq=english,p4,2[,Theme Name] -> random quiz for that grade + term.
   If the book's current theme matches quiz units (e.g. "Examinations" -> "Examinations: Grammar",
   "Comprehension: Examinations"), those related questions are used first; otherwise the whole
   term pool. fill_blank excluded (same rule as Mixed), up to 10 random. */
function sqNorm(s) { return (s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function sqUnitMatches(unit, theme) {
  var u = sqNorm(unit), th = sqNorm(theme);
  if (!u || !th) return false;
  if (u === th || u.indexOf(th) === 0) return true;
  return th.length >= 5 && (u.indexOf(th) !== -1 || th.indexOf(u) !== -1);
}
function startBookQuiz(subject, gradeId, termNum, theme) {
  sqSubject = subject;
  var gradeNames = {p1: 'Primary 1', p2: 'Primary 2', p3: 'Primary 3', p4: 'Primary 4', p5: 'Primary 5', p6: 'Primary 6', p7: 'Primary 7'};
  var termName = 'Term ' + termNum;
  sqEnsure(subject, gradeId, function() {
    sqSubject = subject;
    var all = sqData(gradeId);
    var themeAll = (SQ_DATA[sqThemeKey(subject)] || {})[gradeId];
    var inTerm = all.filter(function(q) { return (q.term || 'Term 1') === termName && q.type !== 'fill_blank'; });
    var qs = [];
    var label = '\ud83c\udfb2 ' + termName + ' Random';
    if (theme && themeAll && themeAll.length) {
      qs = themeAll.filter(function(q) { return (q.term || 'Term 1') === termName && q.unit === theme; });
      if (qs.length >= 4) { label = '\ud83c\udfb2 ' + theme; } else { qs = []; }
    }
    if (!qs.length && theme) {
      qs = inTerm.filter(function(q) { return sqUnitMatches(q.unit, theme); });
      if (qs.length >= 4) { label = '\ud83c\udfb2 ' + theme; } else { qs = []; }
    }
    if (!qs.length) qs = inTerm;
    if (!qs.length) qs = all.filter(function(q) { return q.type !== 'fill_blank'; });
    if (!qs.length) { toast('No questions yet.'); show('home'); renderHome(); return; }
    qs = shuffleArr(qs.slice()).slice(0, 10);
    sqQuiz = {qs: qs, qi: 0, score: 0, unit: label, gradeId: gradeId, gradeName: gradeNames[gradeId] || gradeId.toUpperCase()};
    sqSel = { gradeId: gradeId, gradeName: sqQuiz.gradeName, subject: sqSubject, term: termName, unit: null };
    sqQuiz.term = termName;
    show('sq_quiz');
    renderSQQuestion();
  });
}
function checkBookQuizLink() {
  var m = /^#sq=(english|science|math|social),(p[1-7]),([123])(?:,(.*))?$/.exec(location.hash || '');
  if (m) startBookQuiz(m[1], m[2], m[3], m[4] ? decodeURIComponent(m[4]) : '');
}

// Deep link: index.html#books -> open the Books grade list (from a book's breadcrumb).
function checkBooksLink() {
  var h = location.hash || '';
  if (h === '#books') { show('books'); renderBooks(); return; }
  var m = /^#books=(kg|p[1-7])$/.exec(h);
  if (m) {
    var g = null;
    GRADES.forEach(function (x) { if (x.id === m[1]) g = x; });
    if (g) { show('books'); renderBookSubjects(g); }
  }
}
function sqInfo() { return SQ_INFO[sqSubject]; }
function sqData(gradeId) { return (SQ_DATA[sqSubject] || {})[gradeId] || []; }

// Breadcrumb helpers (setTopCrumbs is in common.js)
function sqCrumb(label, fn) {
  var b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
}
function sqSep() {
  var s = document.createElement('span');
  s.className = 'sep';
  s.textContent = '›';
  return s;
}

/* ---------- quiz selection: same steps as the Study Books ----------
   Quiz tile -> class -> subject -> term -> topic -> (scroll down) -> quiz type -> quiz.
   Choosing a term or a topic never jumps away; the page scrolls to the quiz types only after the last choice (the topic). */
var SQ_MIX = '__mix__';
var SQ_TYPES = [
  {id: 'mix', name: '🔀 Mixed', desc: 'All types mixed'},
  {id: 'multiple_choice', name: '☝️ Multiple Choice', desc: 'Pick one answer'},
  {id: 'true_false', name: '⭕ True / False', desc: 'O or X'},
  {id: 'matching', name: '🔗 Matching', desc: 'Match pairs'},
  {id: 'sequencing', name: '🔢 Sequencing', desc: 'Put in order'},
  {id: 'categorization', name: '📦 Sorting', desc: 'Sort into groups'},
  {id: 'multi_select', name: '☑️ Multi Select', desc: 'Pick all that apply'},
  {id: 'comprehension', name: '📖 Comprehension', desc: 'Read and answer'},
  {id: 'fill_blank', name: '✏️ Fill Blank', desc: 'Type the answer'}
];
var sqSel = { gradeId: null, gradeName: '', subject: null, term: null, unit: null };

// Compatibility entry (subject first): needs a class, so go to the class list
function openSubjectQuiz(subject, gradeId) {
  sqSubject = subject || 'science';
  var g = GRADES.filter(function(x) { return x.id === gradeId; })[0];
  if (g) renderSQPick(g.id, g.name); else openQuizHub();
}

function sqPool(gradeId, term, unit) {
  return sqData(gradeId).filter(function(q) {
    return (q.term || 'Term 1') === term && (unit === SQ_MIX || q.unit === unit);
  });
}

function renderSQPick(gradeId, gradeName, keep) {
  show('sq_terms');
  var info = sqInfo();
  var gradeObj = GRADES.filter(function(x) { return x.id === gradeId; })[0];
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📝 Quiz', fn: openQuizHub},
    {label: gradeName, fn: function() { if (gradeObj) openQuizSubjects(gradeObj); else openQuizHub(); }},
    {label: info.icon + ' ' + info.name.replace(' Quiz', '')}
  ]);
  $('sqTermsCrumbs').style.display = 'none';
  $('sqTermsTitle').style.display = 'none';
  var back = $('sqTermsBack'); if (back) back.parentNode.style.display = 'none';
  var c = $('sqTermList');
  c.innerHTML = '';
  if (!sqLoaded(sqSubject, gradeId)) {
    c.innerHTML = '<div class="sqhint">⏳ Loading questions…</div>';
    var wantSubj = sqSubject;
    sqLoadOne(wantSubj, gradeId, function() {
      // still on the same page? then draw it now that the questions are here
      if (!$('view-sq_terms').hidden && sqSubject === wantSubj) renderSQPick(gradeId, gradeName, keep);
    });
    return;
  }
  var qs = sqData(gradeId);
  var byTerm = {};
  qs.forEach(function(q) {
    var t = q.term || 'Term 1';
    if (!byTerm[t]) byTerm[t] = {};
    byTerm[t][q.unit] = (byTerm[t][q.unit] || 0) + 1;
  });
  var terms = ['Term 1', 'Term 2', 'Term 3'].filter(function(t) { return byTerm[t]; });
  if (!terms.length) {
    c.innerHTML = '<div class="sqempty">' + info.icon + ' ' + esc(info.name.replace(' Quiz', '')) + ' questions for ' + esc(gradeName) + ' are coming soon.</div>';
    return;
  }
  var same = keep && sqSel.gradeId === gradeId && sqSel.subject === sqSubject && byTerm[sqSel.term];
  if (!same) sqSel = { gradeId: gradeId, gradeName: gradeName, subject: sqSubject, term: terms[0], unit: null };
  sqSel.gradeName = gradeName;

  var termNav = document.createElement('div'); termNav.className = 'sqterms';
  var topicNav = document.createElement('div'); topicNav.className = 'sqtopics';
  var typeBox = document.createElement('div'); typeBox.className = 'sqtypebox';
  if (terms.length > 1) c.appendChild(termNav);
  c.appendChild(topicNav); c.appendChild(typeBox);

  function drawTerms() {
    termNav.innerHTML = '';
    terms.forEach(function(t) {
      var b = document.createElement('button');
      b.textContent = t; if (t === sqSel.term) b.className = 'on';
      b.addEventListener('click', function() { sqSel.term = t; sqSel.unit = null; drawTerms(); drawTopics(); drawTypes(false); });
      termNav.appendChild(b);
    });
  }
  function drawTopics() {
    topicNav.innerHTML = '';
    var units = Object.keys(byTerm[sqSel.term]).sort();
    var all = ['🎲 ' + sqSel.term + ' Mix'].concat(units);
    all.forEach(function(label, i) {
      var key = i === 0 ? SQ_MIX : units[i - 1];
      var n = i === 0 ? sqPool(gradeId, sqSel.term, SQ_MIX).length : byTerm[sqSel.term][key];
      var b = document.createElement('button');
      b.innerHTML = esc(label) + ' <span class="n">' + n + '</span>';
      if (sqSel.unit === key) b.className = 'on';
      b.addEventListener('click', function() { sqSel.unit = key; drawTopics(); drawTypes(true); });
      topicNav.appendChild(b);
    });
  }
  function drawTypes(scroll) {
    typeBox.innerHTML = '';
    if (!sqSel.unit) {
      typeBox.innerHTML = '<div class="sqhint">☝️ Pick a topic to see the quiz types.</div>';
      return;
    }
    var pool = sqPool(gradeId, sqSel.term, sqSel.unit);
    var title = sqSel.unit === SQ_MIX ? '🎲 ' + sqSel.term + ' Mix' : sqSel.unit;
    var h = document.createElement('h3'); h.className = 'sqtypetitle'; h.textContent = title + ' — pick a quiz type';
    typeBox.appendChild(h);
    var grid = document.createElement('div'); grid.className = 'subjectgrid';
    SQ_TYPES.forEach(function(t) {
      var n = pool.filter(function(q) { return t.id === 'mix' ? q.type !== 'fill_blank' : q.type === t.id; }).length;
      var b = document.createElement('button');
      b.className = 'subjectcard'; b.disabled = !n;
      b.innerHTML = '<div><strong>' + t.name + '</strong></div><div class="muted">' + (n ? t.desc : 'No questions') + '</div>';
      b.addEventListener('click', function() { startSubjectQuiz(gradeId, gradeName, sqSel.unit, t.id, sqSel.term); });
      grid.appendChild(b);
    });
    typeBox.appendChild(grid);
    if (scroll) typeBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  drawTerms(); drawTopics(); drawTypes(!!(same && sqSel.unit));
}

function startSubjectQuiz(gradeId, gradeName, unit, typeFilter, term) {
  term = term || sqSel.term || 'Term 1';
  var qs = sqPool(gradeId, term, unit);
  if (typeFilter === 'mix') {
    qs = qs.filter(function(q) { return q.type !== 'fill_blank'; });
  } else {
    qs = qs.filter(function(q) { return q.type === typeFilter; });
  }
  if (!qs.length) {
    toast('No questions for this selection.');
    return;
  }
  // Shuffle and take up to 10
  qs = shuffleArr(qs.slice()).slice(0, 10);
  var isMix = unit === SQ_MIX;
  sqQuiz = {qs: qs, qi: 0, score: 0, unit: isMix ? '🎲 ' + term + ' Mix' : unit, gradeId: gradeId, gradeName: gradeName, term: term};
  show('sq_quiz');
  renderSQQuestion();
}

function renderSQQuestion() {
  var q = sqQuiz.qs[sqQuiz.qi];
  // a new token per question: answer clicks and delayed "next" timers from an older
  // question (or a quiz the child already left) are ignored
  sqQuiz.tok = (sqQuiz.tok || 0) + 1;
  sqQuiz.locked = false;
  // Topbar breadcrumb
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📝 Quiz', fn: openQuizHub},
    {label: sqQuiz.gradeName, fn: function() { var g = GRADES.filter(function(x) { return x.id === sqQuiz.gradeId; })[0]; if (g) openQuizSubjects(g); else openQuizHub(); }},
    {label: sqInfo().icon + ' ' + sqInfo().name.replace(' Quiz', ''), fn: function() { renderSQPick(sqQuiz.gradeId, sqQuiz.gradeName, true); }},
    {label: sqQuiz.unit, fn: function() { renderSQPick(sqQuiz.gradeId, sqQuiz.gradeName, true); }},
    {label: '❓ Quiz'}
  ]);
  $('sqQCount').textContent = 'Q' + (sqQuiz.qi + 1) + ' of ' + sqQuiz.qs.length;
  $('sqQScore').textContent = 'Score: ' + sqQuiz.score;
  var diffEmoji = q.difficulty === 'easy' ? '🟢' : q.difficulty === 'medium' ? '🟡' : '🔴';
  $('sqQDiff').textContent = diffEmoji + ' ' + (q.difficulty || '');
  $('sqQUnit').textContent = q.unit;
  $('sqHintBtn').onclick = function() { toast(q.hint || 'No hint.'); };
  var area = $('sqQArea');
  area.innerHTML = '';

  // Show image if present (a missing picture is hidden, not shown as a broken icon)
  if (q.image) {
    var img = document.createElement('img');
    img.alt = '';
    img.style.maxWidth = '100%';
    img.style.maxHeight = '200px';
    img.style.borderRadius = '12px';
    img.style.display = 'block';
    img.style.margin = '0 auto 12px';
    img.onerror = function() { img.style.display = 'none'; };
    img.src = 'images_quiz/' + q.image;
    area.appendChild(img);
  }

  // Show passage if present (comprehension)
  if (q.passage) {
    var ps = document.createElement('div');
    ps.className = 'passage';
    ps.textContent = q.passage;
    area.appendChild(ps);
  }

  // Render by type
  var renderers = {
    multiple_choice: renderSQ_MCQ,
    true_false: renderSQ_TF,
    matching: renderSQ_Matching,
    fill_blank: renderSQ_FillBlank,
    sequencing: renderSQ_Sequencing,
    categorization: renderSQ_Categorization,
    multi_select: renderSQ_MultiSelect,
    comprehension: renderSQ_Comprehension
  };
  var fn = renderers[q.type] || renderSQ_MCQ;
  try {
    fn(q, area);
  } catch (e) {
    // never leave the child on a blank screen: skip a question that cannot be drawn
    var tok = sqQuiz.tok;
    toast('Skipping a broken question…');
    setTimeout(function() { if (sqQuiz && sqQuiz.tok === tok && !$('view-sq_quiz').hidden) sqNext(); }, 800);
  }
}

/* Run fn after ms, but only if the child is still on the same question of this quiz. */
function sqLater(fn, ms) {
  var quizNow = sqQuiz, tok = sqQuiz ? sqQuiz.tok : 0;
  setTimeout(function() {
    if (sqQuiz !== quizNow || sqQuiz.tok !== tok) return;
    if ($('view-sq_quiz').hidden) return;
    fn();
  }, ms);
}
/* Answer once per question: returns false when this question was already answered. */
function sqLock() {
  if (!sqQuiz || sqQuiz.locked) return false;
  sqQuiz.locked = true;
  return true;
}

function sqNext() {
  if (sqQuiz.qi < sqQuiz.qs.length - 1) {
    sqQuiz.qi++;
    renderSQQuestion();
  } else {
    // Done
    sqQuiz.tok = (sqQuiz.tok || 0) + 1;
    show('sq_result');
    $('sqResultScore').textContent = sqQuiz.score + ' / ' + sqQuiz.qs.length;
    var pct = Math.round(sqQuiz.score / sqQuiz.qs.length * 100);
    $('sqResultMsg').textContent = pct >= 80 ? 'Excellent!' : pct >= 60 ? 'Good job!' : 'Keep practising!';
    var stars = starsForScore(sqQuiz.score, sqQuiz.qs.length);
    $('sqResultMascot').innerHTML = mangoSVG(stars === 3 ? 'cheer' : 'happy', 128);
    showStars($('sqResultStars'), stars);
    if (sqQuiz.gradeId) saveBestStars('sq-' + sqSubject + '-' + sqQuiz.gradeId, stars);
    touchStreak();
    if (stars >= 2) { confetti(stars === 3 ? 70 : 35); playSfx('win'); }
  }
}

function sqCorrect() {
  sqQuiz.score++;
  $('sqQScore').textContent = 'Score: ' + sqQuiz.score;
  playSfx('correct');
  toastMango('ok', 'Correct!');
  sqLater(sqNext, 1200);
}

function sqWrong(correctAnswer, delay) {
  playSfx('wrong');
  var msg = 'Try again!';
  if (correctAnswer) msg += ' Answer: ' + correctAnswer;
  toastMango('no', msg);
  sqLater(sqNext, delay || 2000);
}

/* disable every button/input of the current question (after it is answered) */
function sqFreeze(area) {
  Array.prototype.forEach.call(area.querySelectorAll('button, input'), function(el) { el.disabled = true; });
}

// --- Type renderers ---

function sqQuestionText(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
}
function sqHintLine(text, area) {
  var hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.textAlign = 'center';
  hint.textContent = text;
  area.appendChild(hint);
}
function sqUnique(arr) {
  var out = [];
  arr.forEach(function(x) { if (out.indexOf(x) === -1) out.push(x); });
  return out;
}

function renderSQ_MCQ(q, area) {
  sqQuestionText(q, area);
  var opts = shuffleArr(sqUnique(q.options));
  opts.forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt;
    b.addEventListener('click', function() {
      if (!sqLock()) return;
      if (opt === q.answer) {
        b.classList.add('correct');
        sqCorrect();
      } else {
        b.classList.add('wrong');
        sqWrong(q.answer);
      }
    });
    area.appendChild(b);
  });
}

/* "True"/"False" (also "Correct"/"Wrong", "Yes"/"No") -> true/false */
function sqTruth(a) { return /^(true|correct|yes)$/i.test(String(a).trim()); }

function renderSQ_TF(q, area) {
  sqQuestionText(q, area);
  ['True', 'False'].forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt === 'True' ? '⭕ True' : '❌ False';
    b.addEventListener('click', function() {
      if (!sqLock()) return;
      var correct = sqTruth(q.answer);
      var picked = (opt === 'True');
      if (picked === correct) {
        b.classList.add('correct');
        sqCorrect();
      } else {
        b.classList.add('wrong');
        sqWrong(correct ? 'True' : 'False');
      }
    });
    area.appendChild(b);
  });
}

function renderSQ_Matching(q, area) {
  sqQuestionText(q, area);
  sqHintLine('👆 Tap one from left, then its match on right', area);
  // q.answer is {key: value}
  var pairs = Object.keys(q.answer).map(function(k) { return {k: k, v: q.answer[k]}; });
  var lefts = shuffleArr(pairs.map(function(x) { return x.k; }));
  var rights = shuffleArr(pairs.map(function(x) { return x.v; }));
  var matched = 0;
  var selLeft = null;
  var wrap = document.createElement('div');
  wrap.className = 'matchwrap';
  var leftDiv = document.createElement('div');
  var rightDiv = document.createElement('div');
  leftDiv.className = 'matchcol';
  rightDiv.className = 'matchcol';
  lefts.forEach(function(k) {
    var b = document.createElement('button');
    b.className = 'matchitem';
    b.textContent = k;
    b.addEventListener('click', function() {
      if (sqQuiz.locked || b.classList.contains('done')) return;
      if (selLeft) selLeft.classList.remove('sel');
      selLeft = b;
      b.classList.add('sel');
    });
    leftDiv.appendChild(b);
  });
  rights.forEach(function(v) {
    var b = document.createElement('button');
    b.className = 'matchitem';
    b.textContent = v;
    b.addEventListener('click', function() {
      if (sqQuiz.locked || !selLeft || b.classList.contains('done')) return;
      var k = selLeft.textContent;
      if (q.answer[k] === v) {
        selLeft.classList.add('done');
        b.classList.add('done');
        selLeft.classList.remove('sel');
        selLeft = null;
        matched++;
        if (matched === pairs.length) {
          if (!sqLock()) return;
          sqQuiz.score++;
          $('sqQScore').textContent = 'Score: ' + sqQuiz.score;
          playSfx('correct');
          toast('✅ All matched!');
          sqLater(sqNext, 1200);
        } else {
          playSfx('correct');
        }
      } else {
        playSfx('wrong');
        toast('❌ Try again!');
        selLeft.classList.remove('sel');
        selLeft = null;
      }
    });
    rightDiv.appendChild(b);
  });
  wrap.appendChild(leftDiv);
  wrap.appendChild(rightDiv);
  area.appendChild(wrap);
}

/* ---------- fill in the blank: fair checking ----------
   Small differences (capitals, full stop, extra spaces, curly apostrophes) are not
   counted as mistakes. "a / b" and "a or b" accept either part; a part in brackets may
   be left out ("(or b)" also accepts b). Long answers (sentences, "answers may vary") cannot be checked letter by
   letter, so the child sees the model answer and says if theirs was right. */
function sqNormAns(s) {
  return String(s).toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”"]/g, '')
    .replace(/[^a-z0-9'%/.\- ]+/g, ' ')
    .replace(/\s+/g, ' ').trim()
    .replace(/[.\s]+$/, '');
}
function sqAnswerVariants(ans) {
  var a = String(ans);
  var out = [a, a.replace(/\([^)]*\)/g, ' ')];
  a.split(/\s+\/\s+|\s+or\s+|;\s*/i).forEach(function(part) {
    // only short choices ("north / northern"), not parts of a long sentence
    if (part.trim() && sqNormAns(part).split(' ').length <= 3) { out.push(part); out.push(part.replace(/\([^)]*\)/g, ' ')); }
  });
  // "pupils (or learners)" -> "learners" is right too
  var m = a.match(/\(\s*or\s+[^)]*\)/gi);
  if (m) m.forEach(function(x) { out.push(x.replace(/^\(\s*or\s+/i, '').replace(/\)$/, '')); });
  return sqUnique(out.map(sqNormAns).filter(function(x) { return x; }));
}
function sqFillMatches(val, ans) {
  var v = sqNormAns(val);
  if (!v) return false;
  var vars = sqAnswerVariants(ans);
  if (vars.indexOf(v) !== -1) return true;
  // numeric tolerance: "20" = "20.0" for math
  var vn = parseFloat(v), an = parseFloat(sqNormAns(ans));
  if (/^-?[\d.]+$/.test(v) && !isNaN(vn) && !isNaN(an) && Math.abs(vn - an) < 1e-9) return true;
  // the same words without little words like "a", "the"
  var strip = function(s) { return s.replace(/\b(a|an|the)\b/g, ' ').replace(/\s+/g, ' ').trim(); };
  return vars.some(function(x) { return strip(x) && strip(x) === strip(v); });
}
/* answers a computer cannot fairly check word for word */
function sqNeedsSelfCheck(ans) {
  var a = String(ans);
  if (/vary|e\.g\.|for example|any (one|two|three)/i.test(a)) return true;
  var words = sqNormAns(a.replace(/\([^)]*\)/g, ' ')).split(' ').filter(function(x) { return x; });
  return words.length > 3;
}

function renderSQ_FillBlank(q, area) {
  sqQuestionText(q, area);
  var input = document.createElement('input');
  input.type = 'text';
  input.className = 'spellinput';
  input.placeholder = 'Type your answer';
  input.autocomplete = 'off';
  area.appendChild(input);
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  var selfCheck = sqNeedsSelfCheck(q.answer);
  btn.addEventListener('click', function() {
    if (sqQuiz.locked) return;
    var val = input.value.trim();
    if (!val && !selfCheck) { toast('Type your answer first!'); return; }
    if (val && sqFillMatches(val, q.answer)) {
      if (!sqLock()) return;
      sqFreeze(area);
      sqCorrect();
      return;
    }
    if (!selfCheck) {
      if (!sqLock()) return;
      sqFreeze(area);
      sqWrong(q.answer);
      return;
    }
    // long answer: show the model answer, the child decides
    if (!sqLock()) return;
    sqFreeze(area);
    var box = document.createElement('div');
    box.className = 'passage';
    box.style.textAlign = 'left';
    box.textContent = '📘 Answer: ' + q.answer;
    area.appendChild(box);
    var ask = document.createElement('p');
    ask.className = 'muted';
    ask.style.textAlign = 'center';
    ask.textContent = val ? 'Is your answer the same as this?' : 'Did you know this answer?';
    area.appendChild(ask);
    var row = document.createElement('div');
    row.style.display = 'flex'; row.style.gap = '10px'; row.style.justifyContent = 'center'; row.style.flexWrap = 'wrap';
    var yes = document.createElement('button');
    yes.className = 'bigbtn green';
    yes.textContent = '✓ Yes, I was right';
    var no = document.createElement('button');
    no.className = 'bigbtn orange';
    no.textContent = '✗ No, not yet';
    var decided = false;
    yes.addEventListener('click', function() {
      if (decided) return; decided = true; yes.disabled = no.disabled = true;
      sqCorrect();
    });
    no.addEventListener('click', function() {
      if (decided) return; decided = true; yes.disabled = no.disabled = true;
      playSfx('wrong');
      toastMango('no', 'Good try! Read the answer once more.');
      sqLater(sqNext, 1500);
    });
    row.appendChild(yes); row.appendChild(no);
    area.appendChild(row);
    try { row.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
  });
  area.appendChild(btn);
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') btn.click();
  });
}

function renderSQ_Sequencing(q, area) {
  sqQuestionText(q, area);
  sqHintLine('👆 Tap words in order', area);
  // q.answer is ordered array. Tiles are tracked as elements (not by text),
  // so a word that appears twice can still be moved back correctly.
  var items = shuffleArr(q.answer.slice());
  var bank = document.createElement('div');
  bank.className = 'listenbank';
  var ansArea = document.createElement('div');
  ansArea.className = 'listenans';
  ansArea.style.minHeight = '50px';
  ansArea.style.border = '2px dashed #ccc';
  ansArea.style.borderRadius = '8px';
  ansArea.style.margin = '8px 0';
  items.forEach(function(item) {
    var b = document.createElement('button');
    b.className = 'listentile';
    b.textContent = item;
    b.addEventListener('click', function() {
      if (sqQuiz.locked) return;
      if (b.parentNode === bank) ansArea.appendChild(b);
      else bank.appendChild(b);
    });
    bank.appendChild(b);
  });
  area.appendChild(ansArea);
  area.appendChild(bank);
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    if (sqQuiz.locked) return;
    var selected = Array.prototype.map.call(ansArea.children, function(t) { return t.textContent; });
    if (!selected.length) { toast('Tap the words first!'); return; }
    if (!sqLock()) return;
    sqFreeze(area);
    var correct = selected.length === q.answer.length &&
      selected.every(function(v, i) { return v === String(q.answer[i]); });
    if (correct) {
      sqCorrect();
    } else {
      sqWrong(q.answer.join(' → '), 2500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_Categorization(q, area) {
  sqQuestionText(q, area);
  // q.answer is {cat1: [items], cat2: [items]}, q.options is all items (may add distractors).
  // Every answer item is always offered, even when q.options forgot some of them.
  var cats = Object.keys(q.answer);
  var answerItems = cats.reduce(function(a, k) { return a.concat(q.answer[k]); }, []);
  var catOpts = sqUnique(((Array.isArray(q.options) && q.options.length) ? q.options : []).concat(answerItems));
  var items = shuffleArr(catOpts.slice());
  var assignments = {}; // item -> category
  var catDivs = {};
  cats.forEach(function(cat) {
    var box = document.createElement('div');
    box.style.border = '2px solid #5b5bd6';
    box.style.borderRadius = '12px';
    box.style.padding = '10px';
    box.style.margin = '8px 0';
    var title = document.createElement('strong');
    title.textContent = cat;
    box.appendChild(title);
    var list = document.createElement('div');
    list.className = 'catlist';
    box.appendChild(list);
    catDivs[cat] = list;
    area.appendChild(box);
  });
  var bank = document.createElement('div');
  bank.className = 'listenbank';
  var selItem = null;
  items.forEach(function(item) {
    var b = document.createElement('button');
    b.className = 'listentile';
    b.textContent = item;
    b.addEventListener('click', function() {
      if (sqQuiz.locked) return;
      if (selItem) selItem.classList.remove('sel');
      selItem = b;
      b.classList.add('sel');
    });
    bank.appendChild(b);
  });
  area.appendChild(bank);
  // Tap a group box to put the selected item in it (the whole box is the target)
  cats.forEach(function(cat) {
    catDivs[cat].parentNode.addEventListener('click', function() {
      if (sqQuiz.locked || !selItem) return;
      var tile = selItem;          // keep this tile for the chip's "take back"
      var item = tile.textContent;
      tile.style.display = 'none';
      tile.classList.remove('sel');
      selItem = null;
      var chip = document.createElement('span');
      chip.className = 'catchip';
      chip.textContent = item;
      chip.addEventListener('click', function(ev) {
        ev.stopPropagation();
        if (sqQuiz.locked) return;
        delete assignments[item];
        tile.style.display = '';   // the item goes back to the word bank
        chip.remove();
      });
      catDivs[cat].appendChild(chip);
      assignments[item] = cat;
    });
  });
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    if (sqQuiz.locked) return;
    if (!Object.keys(assignments).length) { toast('Sort the words first!'); return; }
    if (!sqLock()) return;
    sqFreeze(area);
    var correct = true;
    cats.forEach(function(cat) {
      (q.answer[cat] || []).forEach(function(item) {
        if (assignments[item] !== cat) correct = false;
      });
    });
    // no distractor may be put in a group
    Object.keys(assignments).forEach(function(item) {
      if ((q.answer[assignments[item]] || []).indexOf(item) === -1) correct = false;
    });
    if (correct) {
      sqCorrect();
    } else {
      sqWrong(cats.map(function(c) { return c + ': ' + q.answer[c].join(', '); }).join(' | '), 3500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_MultiSelect(q, area) {
  sqQuestionText(q, area);
  sqHintLine('👆 Tap all correct answers, then Check', area);
  var opts = shuffleArr(sqUnique(q.options));
  var selected = {};
  opts.forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt;
    b.addEventListener('click', function() {
      if (sqQuiz.locked) return;
      if (selected[opt]) {
        delete selected[opt];
        b.classList.remove('sel');
      } else {
        selected[opt] = true;
        b.classList.add('sel');
      }
    });
    area.appendChild(b);
  });
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    if (sqQuiz.locked) return;
    var picked = Object.keys(selected).sort();
    if (!picked.length) { toast('Tap your answers first!'); return; }
    if (!sqLock()) return;
    sqFreeze(area);
    var correct = sqUnique(q.answer).sort();
    var isCorrect = picked.length === correct.length &&
      picked.every(function(v, i) { return v === correct[i]; });
    if (isCorrect) {
      sqCorrect();
    } else {
      sqWrong(correct.join(', '), 2500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_Comprehension(q, area) {
  // Comprehension uses MC/TF/FillBlank formats underneath; dispatch by structure
  if (q.options && q.options.length) {
    renderSQ_MCQ(q, area);
  } else if (/^(true|false)$/i.test(String(q.answer).trim())) {
    renderSQ_TF(q, area);
  } else {
    renderSQ_FillBlank(q, area);
  }
}
