'use strict';
/* flashcards.js: flashcard view, auto mode, shuffle, sound mode buttons */

var cardsOnlyNew = false;   // "Continue" = only words not marked "I know it" yet
var wordAudioOk = false;    // does the current word have a sound file (controls the corner speaker)

/* Which words does a card round contain, and in what order?
   Words WITH a picture come first, picture-less words ("the", "to", "and", "next week"...)
   come last: they are the hardest for a young child to picture. The saved progress is keyed by the
   word's position in data/words.json, so the data itself is never reordered. */
function buildCardOrder(pack, onlyNew) {
  var known = onlyNew ? getMastered(pack.id) : [];
  var easy = [], hard = [];
  for (var i = pack.from; i < pack.to; i++) {
    if (onlyNew && known.indexOf(i) >= 0) continue;
    (W()[i].img ? easy : hard).push(i);
  }
  if (window.shuffleOn) { shuffleArr(easy); shuffleArr(hard); }
  return easy.concat(hard);
}
function startCards(onlyNew) {
  cardsOnlyNew = (onlyNew === true);
  cardOrder = buildCardOrder(curPack, cardsOnlyNew);
  if (!cardOrder.length) { cardsOnlyNew = false; cardOrder = buildCardOrder(curPack, false); }
  cardIdx = 0;
  cardFlipped = false;
  show('cards');
  renderCard();
  // First-run tutorial
  try {
    if (!localStorage.getItem('ww_cards_help')) {
      $('cardsHelp').hidden = false;
    }
  } catch (e) {}
}
/* shrink a long word so it always fits inside the card */
function fitCardWord() {
  var el = $('fcWord');
  el.style.fontSize = '';
  if (!el.clientWidth) return;
  var size = parseFloat(getComputedStyle(el).fontSize), guard = 0;
  while (el.scrollWidth > el.clientWidth + 1 && size > 24 && guard++ < 25) { size -= 3; el.style.fontSize = size + 'px'; }
}
function dismissCardsHelp() {
  $('cardsHelp').hidden = true;
  try { localStorage.setItem('ww_cards_help', '1'); } catch (e) {}
}
function renderCard() {
  try { vocabCrumbs('🃏 Flashcards'); } catch (e) {}
  var w = W()[cardOrder[cardIdx]];
  cardFlipped = false;
  $('fcWord').textContent = w.w;
  var ipaEl = $('fcIpa');
  if (w.ipa) { ipaEl.textContent = w.ipa; ipaEl.style.display = ''; }
  else { ipaEl.textContent = ''; ipaEl.style.display = 'none'; }
  $('view-cards').querySelector('.fc-front').hidden = false;
  var back = $('view-cards').querySelector('.fc-back');
  back.hidden = true;
  $('cardCount').textContent = 'Card ' + (cardIdx + 1) + ' of ' + cardOrder.length;
  $('btnCardPrev').disabled = (cardIdx === 0);
  $('btnCardNext').disabled = (cardIdx >= cardOrder.length - 1);
  fitCardWord();

  var img = $('fcImg');
  if (w.img && canShowImg()) {
    img.src = w.img;
    img.alt = w.w;
    img.style.display = '';
  } else {
    img.removeAttribute('src');
    img.style.display = 'none';
  }
  var def = $('fcDef');
  if (w.def && window.textM) { def.textContent = w.def; def.style.display = ''; }
  else { def.textContent = ''; def.style.display = 'none'; }
  var fcex = $('fcEx');
  if (w.ex && window.textE) { fcex.textContent = '"' + w.ex + '"'; fcex.style.display = ''; }
  else { fcex.textContent = ''; fcex.style.display = 'none'; }
  $('fcWordBack').textContent = w.w;
  // show/hide audio buttons: check if files exist (paths constructed from word)
  var btnW = $('fcPlayW'), btnW2 = $('fcPlayW2'), btnE = $('fcPlayE'), btnM = $('fcPlayM');
  wordAudioOk = false;
  btnW.hidden = true; btnW2.style.display = 'none';
  btnE.style.display = 'none'; btnM.style.display = 'none';
  if (w.w) {
    var shownWord = w.w;
    var stale = function () { var c = W()[cardOrder[cardIdx]]; return !c || c.w !== shownWord; };
    audioExists(wordAudioPath(w.w), function(exists) {
      if (stale()) return;
      wordAudioOk = exists;
      btnW.hidden = !exists || cardFlipped;
      btnW2.style.display = exists ? '' : 'none';
    });
    audioExists(exampleAudioPath(w.w), function(exists) { if (!stale()) btnE.style.display = exists ? '' : 'none'; });
    audioExists(meaningAudioPath(w.w), function(exists) { if (!stale()) btnM.style.display = exists ? '' : 'none'; });
  }
  // autoplay word audio on card front (manual mode only; auto mode handles its own timing)
  if (!autoStudy && window.audioW) {
    stopAudio();
    playSeq(getAudioFiles(w, true));
  }
}
function flipCard() {
  stopAudio();
  cardFlipped = !cardFlipped;
  $('view-cards').querySelector('.fc-front').hidden = cardFlipped;
  $('view-cards').querySelector('.fc-back').hidden = !cardFlipped;
  $('fcPlayW').hidden = cardFlipped || !wordAudioOk;
  // on flip to back: autoplay back audio (def+example per sound mode) in order
  if (cardFlipped && (autoStudy || !isMuted())) {
    var w = W()[cardOrder[cardIdx]];
    playSeq(getAudioFiles(w, false));
  }
}
function markCard(know) {
  var gi = cardOrder[cardIdx];
  var m = getMastered(curPack.id);
  var at = m.indexOf(gi);
  if (know && at < 0) m.push(gi);
  if (!know && at >= 0) m.splice(at, 1);
  setMastered(curPack.id, m);
  touchStreak();
  if (cardIdx < cardOrder.length - 1) { cardIdx++; renderCard(); }
  else showCardsDone();
}
/* end of a flashcard round: Mango reacts, the main button continues with what is left */
function showCardsDone() {
  stopAuto();
  var total = curPack.count, known = getMastered(curPack.id).length, left = Math.max(0, total - known);
  $('resultEmoji').innerHTML = mangoSVG(left === 0 ? 'cheer' : 'happy', 128);
  $('resultStars').hidden = true;
  $('resultScore').textContent = left === 0 ? 'You know every word!' : 'Round finished!';
  $('resultMsg').textContent = known + ' of ' + total + ' words known';
  $('resultBest').textContent = left > 0 ? 'Keep going: ' + left + (left === 1 ? ' word' : ' words') + ' to learn.' : '';
  $('btnRetry').textContent = left > 0 ? '▶ Continue' : '🔁 Again';
  retryAction = function () { startCards(left > 0); };
  show('result');
  if (left === 0) { confetti(70); playSfx('win'); }
}
function prevCard() {
  stopAuto();
  if (cardIdx > 0) { cardIdx--; renderCard(); }
}
function nextCard() {
  stopAuto();
  if (cardIdx < cardOrder.length - 1) { cardIdx++; renderCard(); }
}
/* ---------- auto study ---------- */
var autoStudy = false;
var autoTimer = null;
var autoDelay = 1000; // 1s fast, 3000 slow
function stopAuto() {
  autoStudy = false;
  if (autoTimer) { clearTimeout(autoTimer); autoTimer = null; }
  stopAudio();
  var b = $('btnAuto');
  if (b) { b.textContent = '▶ Auto'; b.classList.remove('red'); b.classList.add('green'); }
}
function toggleAuto() {
  var b = $('btnAuto');
  if (!autoStudy) {
    // start fast (1s)
    autoStudy = true; autoDelay = 1000;
    b.textContent = '▶ 1s';
    b.classList.remove('green'); b.classList.add('red');
    autoStep();
  } else if (autoDelay === 1000) {
    // switch to slow (3s)
    autoDelay = 3000;
    b.textContent = '▶ 3s';
  } else {
    // stop
    stopAuto();
  }
}
function autoStep() {
  if (!autoStudy) return;
  if (cardFlipped) flipCard();
  var w = W()[cardOrder[cardIdx]];
  var delay = autoDelay; // 1s or 3s

  function goFlip() {
    if (!autoStudy) return;
    autoTimer = setTimeout(function () {
      if (!autoStudy) return;
      if (!cardFlipped) flipCard();
      goNext();
    }, delay);
  }
  function goNext() {
    if (!autoStudy) return;
    // wait for back audio, or 5s if none/missing (user: 5s for picture/back)
    var backFiles = getAudioFiles(w, false);
    if (backFiles.length) {
      // Check if audio actually exists (not just path constructed)
      audioExists(backFiles[0], function(exists) {
        if (!autoStudy) return;
        if (exists) {
          var chk = setInterval(function () {
            if (!autoStudy) { clearInterval(chk); return; }
            if (!curAudio) {
              clearInterval(chk);
              autoTimer = setTimeout(function () { nextAutoCard(); }, delay);
            }
          }, 500);
        } else {
          // No audio file: wait 5s then next (user requirement)
          autoTimer = setTimeout(function () { nextAutoCard(); }, 5000);
        }
      });
    } else {
      autoTimer = setTimeout(function () { nextAutoCard(); }, 5000);
    }
  }
  function nextAutoCard() {
    if (!autoStudy) return;
    if (cardIdx < cardOrder.length - 1) {
      cardIdx++;
      renderCard();
      autoStep();
    } else {
      stopAuto();
    }
  }

  // front: play word audio, else wait 3s (user: 3s for word/front when no audio)
  var frontFiles = getAudioFiles(w, true);
  if (frontFiles.length) {
    audioExists(frontFiles[0], function(exists) {
      if (!autoStudy) return;
      if (exists) {
        playSeq(frontFiles, goFlip);
      } else {
        // No audio file: wait 3s then flip (user requirement)
        autoTimer = setTimeout(goFlip, 3000);
      }
    });
  } else {
    autoTimer = setTimeout(goFlip, 3000);
  }
}
/* ---------- flashcard swipe gestures ---------- */
/* NOTE (2026-10-24): swipe gestures were removed on purpose. On some phones
 * the card's touch handlers blocked page scrolling and cut off the bottom
 * buttons. Navigation is now buttons only: side arrows + I know / Learning.
 * No gesture code should be re-added without re-testing small phones. */
function reshuffle() {
  cardOrder = buildCardOrder(curPack, cardsOnlyNew);
  cardIdx = 0;
  renderCard();
  if (window.shuffleOn) toast('🔀 Shuffled!');
}

/* ---------- flashcard settings panel ---------- */
function syncCardsSettings() {
  function set(id, v) { var el = $(id); if (el) el.checked = !!v; }
  set('setAudioW', window.audioW);
  set('setAudioM', window.audioM);
  set('setAudioE', window.audioE);
  set('setTextM', window.textM);
  set('setTextE', window.textE);
  set('setShuffle', window.shuffleOn);
}
function bindSetCheck(id, onChange) {
  var el = $(id);
  if (el) el.addEventListener('change', function () { onChange(el.checked); });
}

document.addEventListener('DOMContentLoaded', function () {
  var okBtn = $('cardsHelpOk');
  if (okBtn) okBtn.addEventListener('click', dismissCardsHelp);
  var overlay = $('cardsHelp');
  if (overlay) overlay.addEventListener('click', function (e) { if (e.target === overlay) dismissCardsHelp(); });
  // Settings panel (replaces the old top-bar icon toggles)
  var setBtn = $('btnCardsSettings');
  if (setBtn) setBtn.addEventListener('click', function () { syncCardsSettings(); $('cardsSettings').hidden = false; });
  var setOk = $('cardsSettingsOk');
  if (setOk) setOk.addEventListener('click', function () { $('cardsSettings').hidden = true; });
  var setHelp = $('cardsSettingsHelp');
  if (setHelp) setHelp.addEventListener('click', function () { $('cardsSettings').hidden = true; $('cardsHelp').hidden = false; });
  var setOv = $('cardsSettings');
  if (setOv) setOv.addEventListener('click', function (e) { if (e.target === setOv) setOv.hidden = true; });
  bindSetCheck('setAudioW', function (v) { window.audioW = v; if (window.setAudioToggle) window.setAudioToggle('word', v); if (window.updAudioBtns) window.updAudioBtns(); });
  bindSetCheck('setAudioM', function (v) { window.audioM = v; if (window.setAudioToggle) window.setAudioToggle('meaning', v); if (window.updAudioBtns) window.updAudioBtns(); });
  bindSetCheck('setAudioE', function (v) { window.audioE = v; if (window.setAudioToggle) window.setAudioToggle('example', v); if (window.updAudioBtns) window.updAudioBtns(); });
  bindSetCheck('setTextM', function (v) { window.textM = v; if (window.setTextToggle) window.setTextToggle('meaning', v); if (window.updTextBtns) window.updTextBtns(); renderCard(); });
  bindSetCheck('setTextE', function (v) { window.textE = v; if (window.setTextToggle) window.setTextToggle('example', v); if (window.updTextBtns) window.updTextBtns(); renderCard(); });
  bindSetCheck('setShuffle', function (v) {
    window.shuffleOn = v;
    try { localStorage.setItem('ww_shuffle', v ? '1' : '0'); } catch (e) {}
    if (v) reshuffle();
  });
});
