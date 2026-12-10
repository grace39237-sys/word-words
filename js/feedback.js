'use strict';
/* feedback.js: feedback modal */

/* ---------- feedback ---------- */
function openFeedback() {
  var w = W()[cardOrder[cardIdx]];
  $('fbWord').textContent = 'Word: ' + w.w;
  ['fbSound','fbPhoto','fbDefEx','fbIpa','fbTypo','fbOther'].forEach(function (id) { $(id).checked = false; });
  $('fbNote').value = '';
  $('fbMsg').textContent = '';
  $('fbModal').hidden = false;
}
function closeFeedback() { $('fbModal').hidden = true; }
function sendFeedback() {
  var w = W()[cardOrder[cardIdx]];
  var types = [];
  if ($('fbSound').checked) types.push('no_sound');
  if ($('fbPhoto').checked) types.push('photo');
  if ($('fbDefEx').checked) types.push('def_ex');
  if ($('fbIpa').checked) types.push('ipa');
  if ($('fbTypo').checked) types.push('typo');
  if ($('fbOther').checked) types.push('other');
  if (!types.length) { $('fbMsg').textContent = 'Please choose at least one.'; return; }
  var data = {
    word: w.w,
    pack: curPack ? curPack.id : '',
    types: types,
    note: $('fbNote').value.trim(),
    ts: new Date().toISOString()
  };
  $('fbMsg').textContent = 'Sending...';
  fetch('feedback.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(function (r) { return r.json(); }).then(function (d) {
    if (d.ok) { $('fbMsg').textContent = '✓ Sent. Thank you!'; setTimeout(closeFeedback, 1200); }
    else { $('fbMsg').textContent = 'Failed. Try again.'; }
  }).catch(function () { $('fbMsg').textContent = 'Failed. Try again.'; });
}
/* ---------- quiz feedback ---------- */
function openQuizFeedback() {
  var q = sqQuiz ? sqQuiz.qs[sqQuiz.qi] : null;
  if (!q) return;
  $('qfbQ').textContent = 'Q: ' + q.id + ' - ' + q.question.substring(0, 60);
  ['qfbImage','qfbQuestion','qfbAnswer','qfbTypo','qfbOther'].forEach(function (id) { $(id).checked = false; });
  $('qfbNote').value = '';
  $('qfbMsg').textContent = '';
  $('qfbModal').hidden = false;
}
function closeQuizFeedback() { $('qfbModal').hidden = true; }
function sendQuizFeedback() {
  var q = sqQuiz ? sqQuiz.qs[sqQuiz.qi] : null;
  if (!q) return;
  var types = [];
  if ($('qfbImage').checked) types.push('image');
  if ($('qfbQuestion').checked) types.push('question');
  if ($('qfbAnswer').checked) types.push('answer');
  if ($('qfbTypo').checked) types.push('typo');
  if ($('qfbOther').checked) types.push('other');
  if (!types.length) { $('qfbMsg').textContent = 'Please choose at least one.'; return; }
  var data = {
    question_id: q.id,
    question: q.question,
    grade: q.grade,
    unit: q.unit,
    type: q.type,
    types: types,
    note: $('qfbNote').value.trim(),
    ts: new Date().toISOString()
  };
  $('qfbMsg').textContent = 'Sending...';
  fetch('feedback.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  }).then(function (r) { return r.json(); }).then(function (d) {
    if (d.ok) { $('qfbMsg').textContent = '✓ Sent. Thank you!'; setTimeout(closeQuizFeedback, 1200); }
    else { $('qfbMsg').textContent = 'Failed. Try again.'; }
  }).catch(function () { $('qfbMsg').textContent = 'Failed. Try again.'; });
}
document.addEventListener('DOMContentLoaded', function () {
  // the Windows app (file://) has no server to receive reports: hide the report buttons
  if (location.protocol === 'file:') {
    ['btnFeedback', 'sqFeedbackBtn'].forEach(function (id) { var b = $(id); if (b) b.hidden = true; });
  }
  $('btnFeedback').addEventListener('click', openFeedback);
  $('fbCancel').addEventListener('click', closeFeedback);
  $('fbSend').addEventListener('click', sendFeedback);
  $('fbModal').addEventListener('click', function (e) { if (e.target === $('fbModal')) closeFeedback(); });
  var qfbBtn = $('sqFeedbackBtn');
  if (qfbBtn) qfbBtn.addEventListener('click', openQuizFeedback);
  $('qfbCancel').addEventListener('click', closeQuizFeedback);
  $('qfbSend').addEventListener('click', sendQuizFeedback);
  $('qfbModal').addEventListener('click', function (e) { if (e.target === $('qfbModal')) closeQuizFeedback(); });
});

// Suppress automatic PWA install prompt
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
});

