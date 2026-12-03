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

function loadSubjectQuizData() {
  var grades = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'];
  Object.keys(SQ_INFO).forEach(function(subj) {
    var file = SQ_INFO[subj].file;
    grades.forEach(function(g) {
      fetch('data/quiz_' + g + '_' + file + '.json').then(function(r) {
        return r.json();
      }).then(function(data) {
        if (!SQ_DATA[subj]) SQ_DATA[subj] = {};
        SQ_DATA[subj][g] = data;
      }).catch(function() {
        if (!SQ_DATA[subj]) SQ_DATA[subj] = {};
        SQ_DATA[subj][g] = [];
      });
    });
  });
  checkBookQuizLink();
  checkBooksLink();
  checkTeacherBooksLink();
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
  var tries = 0;
  var iv = setInterval(function() {
    tries++;
    var all = sqData(gradeId);
    var themeKey = (sqSubject === 'english') ? 'theme' : ('theme' + sqSubject);
    var themeAll = (SQ_DATA[themeKey] || {})[gradeId];
    if ((all.length && themeAll !== undefined) || tries > 40) {
      clearInterval(iv);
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
    }
  }, 250);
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
// Deep link: index.html#teacher-books -> open the Teacher's Books grade list.
function checkTeacherBooksLink() {
  var h = location.hash || '';
  if (h === '#teacher-books') { show('books'); renderTeacherBooks(); return; }
  var mm = /^#teacher-books=(kg|p[1-7])$/.exec(h);
  if (mm) {
    var g = null;
    GRADES.forEach(function (x) { if (x.id === mm[1]) g = x; });
    if (g) { show('books'); renderTeacherBookSubjects(g); }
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
  // Topbar breadcrumb
  setTopCrumbs([
    {label: '🏠 Home', fn: function() { show('home'); renderHome(); }},
    {label: '📝 Quiz', fn: openQuizHub},
    {label: sqQuiz.gradeName, fn: function() { var g = GRADES.filter(function(x) { return x.id === sqQuiz.gradeId; })[0]; if (g) openQuizSubjects(g); else openQuizHub(); }},
    {label: sqInfo().icon + ' ' + sqInfo().name.replace(' Quiz', ''), fn: function() { renderSQPick(sqQuiz.gradeId, sqQuiz.gradeName, true); }},
    {label: esc(sqQuiz.unit), fn: function() { renderSQPick(sqQuiz.gradeId, sqQuiz.gradeName, true); }},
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

  // Show image if present
  if (q.image) {
    var img = document.createElement('img');
    img.src = 'images_quiz/' + q.image;
    img.style.maxWidth = '100%';
    img.style.maxHeight = '200px';
    img.style.borderRadius = '12px';
    img.style.display = 'block';
    img.style.margin = '0 auto 12px';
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
  fn(q, area);
}

function sqNext() {
  if (sqQuiz.qi < sqQuiz.qs.length - 1) {
    sqQuiz.qi++;
    renderSQQuestion();
  } else {
    // Done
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
  playSfx('correct');
  toastMango('ok', 'Correct!');
  setTimeout(sqNext, 1200);
}

function sqWrong(correctAnswer) {
  playSfx('wrong');
  var msg = 'Try again!';
  if (correctAnswer) msg += ' Answer: ' + correctAnswer;
  toastMango('no', msg);
}

// --- Type renderers ---

function renderSQ_MCQ(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var opts = shuffleArr(q.options.slice());
  var answered = false;
  opts.forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt;
    b.addEventListener('click', function() {
      if (answered) return;
      answered = true;
      if (opt === q.answer) {
        b.classList.add('correct');
        sqCorrect();
      } else {
        b.classList.add('wrong');
        sqWrong(q.answer);
        setTimeout(sqNext, 2000);
      }
    });
    area.appendChild(b);
  });
}

function renderSQ_TF(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var answered = false;
  ['True', 'False'].forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt === 'True' ? '⭕ True' : '❌ False';
    b.addEventListener('click', function() {
      if (answered) return;
      answered = true;
      var correct = (q.answer.toLowerCase() === 'true');
      var picked = (opt === 'True');
      if (picked === correct) {
        b.classList.add('correct');
        sqCorrect();
      } else {
        b.classList.add('wrong');
        sqWrong(q.answer);
        setTimeout(sqNext, 2000);
      }
    });
    area.appendChild(b);
  });
}

function renderSQ_Matching(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.textAlign = 'center';
  hint.textContent = '👆 Tap one from left, then its match on right';
  area.appendChild(hint);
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
      if (b.classList.contains('done')) return;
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
      if (!selLeft || b.classList.contains('done')) return;
      var k = selLeft.textContent;
      if (q.answer[k] === v) {
        selLeft.classList.add('done');
        b.classList.add('done');
        selLeft.classList.remove('sel');
        selLeft = null;
        matched++;
        playSfx('correct');
        if (matched === pairs.length) {
          sqQuiz.score++;
          toast('✅ All matched!');
          setTimeout(sqNext, 1200);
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

function renderSQ_FillBlank(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var input = document.createElement('input');
  input.type = 'text';
  input.className = 'spellinput';
  input.placeholder = 'Type your answer';
  area.appendChild(input);
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    var val = input.value.trim().toLowerCase();
    var ans = String(q.answer).trim().toLowerCase();
    var ok = (val === ans);
    if (!ok) {
      // numeric tolerance: "20" = "20.0" for math
      var vn = parseFloat(val), an = parseFloat(ans);
      if (!isNaN(vn) && !isNaN(an) && String(vn) === String(an)) ok = true;
      else if (!isNaN(vn) && !isNaN(an) && Math.abs(vn - an) < 1e-9) ok = true;
    }
    if (ok) {
      sqCorrect();
    } else {
      sqWrong(q.answer);
      setTimeout(sqNext, 2000);
    }
  });
  area.appendChild(btn);
  input.addEventListener('keydown', function(e) {
    if (e.key === 'Enter') btn.click();
  });
}

function renderSQ_Sequencing(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.textAlign = 'center';
  hint.textContent = '👆 Tap words in order';
  area.appendChild(hint);
  // q.answer is ordered array
  var items = shuffleArr(q.answer.slice());
  var selected = [];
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
      if (b.parentNode === bank) {
        bank.removeChild(b);
        ansArea.appendChild(b);
        selected.push(item);
      } else {
        ansArea.removeChild(b);
        bank.appendChild(b);
        selected = selected.filter(function(x) { return x !== item; });
      }
    });
    bank.appendChild(b);
  });
  area.appendChild(ansArea);
  area.appendChild(bank);
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    var correct = selected.length === q.answer.length &&
      selected.every(function(v, i) { return v === q.answer[i]; });
    if (correct) {
      sqCorrect();
    } else {
      sqWrong(q.answer.join(' → '));
      setTimeout(sqNext, 2500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_Categorization(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  // q.answer is {cat1: [items], cat2: [items]}, q.options is all items
  var cats = Object.keys(q.answer);
  // Guard: a categorization entry missing options used to brick the quiz
  // (null.slice() threw after the question text rendered). Fall back to the
  // flattened answer groups so it still renders.
  var catOpts = (q.options && q.options.length) ? q.options : Object.keys(q.answer).reduce(function(a, k) { return a.concat(q.answer[k]); }, []);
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
      if (selItem) selItem.classList.remove('sel');
      selItem = b;
      b.classList.add('sel');
    });
    bank.appendChild(b);
  });
  area.appendChild(bank);
  // Click category to assign selected item
  cats.forEach(function(cat) {
    catDivs[cat].parentNode.addEventListener('click', function(e) {
      if (selItem && e.target.closest('.catlist')) {
        var item = selItem.textContent;
        // Remove from previous
        Object.keys(assignments).forEach(function(k) {
          if (assignments[k] === item) delete assignments[k];
        });
        // Actually store per item
        selItem.style.display = 'none';
        var chip = document.createElement('span');
        chip.className = 'catchip';
        chip.textContent = item;
        chip.addEventListener('click', function(ev) {
          ev.stopPropagation();
          delete assignments[item];
          selItem.style.display = '';
          chip.remove();
        });
        catDivs[cat].appendChild(chip);
        assignments[item] = cat;
        selItem.classList.remove('sel');
        selItem = null;
      }
    });
  });
  var btn = document.createElement('button');
  btn.className = 'bigbtn green';
  btn.textContent = 'Check ✓';
  btn.addEventListener('click', function() {
    var correct = true;
    cats.forEach(function(cat) {
      var expected = q.answer[cat] || [];
      expected.forEach(function(item) {
        if (assignments[item] !== cat) correct = false;
      });
    });
    // Also check no extra assignments
    Object.keys(assignments).forEach(function(item) {
      var found = false;
      cats.forEach(function(cat) {
        if ((q.answer[cat] || []).indexOf(item) !== -1 && assignments[item] === cat) found = true;
      });
      if (!found) correct = false;
    });
    if (correct) {
      sqCorrect();
    } else {
      sqWrong('Check the categories');
      setTimeout(sqNext, 2500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_MultiSelect(q, area) {
  var p = document.createElement('p');
  p.className = 'quizq';
  p.textContent = q.question;
  area.appendChild(p);
  var hint = document.createElement('p');
  hint.className = 'muted';
  hint.style.textAlign = 'center';
  hint.textContent = '👆 Tap all correct answers, then Check';
  area.appendChild(hint);
  var opts = shuffleArr(q.options.slice());
  var selected = {};
  opts.forEach(function(opt) {
    var b = document.createElement('button');
    b.className = 'opt';
    b.textContent = opt;
    b.addEventListener('click', function() {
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
    var picked = Object.keys(selected).sort();
    var correct = q.answer.slice().sort();
    var isCorrect = picked.length === correct.length &&
      picked.every(function(v, i) { return v === correct[i]; });
    if (isCorrect) {
      sqCorrect();
    } else {
      sqWrong(correct.join(', '));
      setTimeout(sqNext, 2500);
    }
  });
  area.appendChild(btn);
}

function renderSQ_Comprehension(q, area) {
  // Comprehension uses MC/TF/FillBlank formats underneath; dispatch by structure
  if (q.options && q.options.length) {
    renderSQ_MCQ(q, area);
  } else if (String(q.answer).toLowerCase() === 'true' || String(q.answer).toLowerCase() === 'false') {
    renderSQ_TF(q, area);
  } else {
    renderSQ_FillBlank(q, area);
  }
}
