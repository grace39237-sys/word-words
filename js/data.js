'use strict';
/* data.js: data loading (words, packs, curriculum, class words) */

function loadAllData() {
  Promise.all([
    fetch('data/words.json?v=3').then(function (r) { if (!r.ok) throw 0; return r.json(); }),
    fetch('data/packs.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
  ]).then(function (a) {
    WORDS = a[0];
    PACKS = a[1];
    DATA_OK = true;
    // admin photo choices (compare/choices.json) override default images
    Promise.all([
      fetch('compare/choices.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; }),
      fetch('data/plus_ours.json').then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; })
    ]).then(function (b) {
      var choices = b[0] || {}, oursMap = b[1] || {};
      if (choices && Object.keys(choices).length) {
        var byW = {};
        WORDS.forEach(function (w) { byW[w.w] = w; });
        Object.keys(choices).forEach(function (w) {
          var rec = byW[w];
          if (!rec) return;
          if (choices[w] === 'ours' && oursMap[w]) rec.img = oursMap[w];
          else if (choices[w] === 'custom') rec.img = 'compare/custom/' + w.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.jpg';
        });
      }
    }).catch(function () {});
  }).catch(function () {
    DATA_OK = false;
  });
  // curriculum units (P1-P7); failure -> grades fall back to "coming soon"
  fetch('data/curriculum.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (c) { CURR = (c && c.grades) ? c : null; })
    .catch(function () { CURR = null; });
  // class words (KG, P1-P7)
  fetch('data/class_words.json').then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (c) { CLASSWORDS = c; })
    .catch(function () { CLASSWORDS = null; });
}
