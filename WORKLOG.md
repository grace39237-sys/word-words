# WordWords — work log

Running record of design/UX work on the learning site. Newest entry first in "Work log".
(한국어 요약: 아이들이 좋아하고 쉽게 쓰도록 개선할 점을 정리한 피드백과, 작업할 때마다 쓰는 작업 기록입니다.)

Rule: after every change set, add a dated entry under **Work log** (what changed, which files, how it was checked)
and tick/adjust the **Open items** list.

---

## 1. Review feedback — 2026-12-02 (kids' appeal + ease of use)

Method: read all of `index.html`, `styles.v23.css`, `js/*.js`; ran the site in Chromium at phone size (390×800)
and measured tap targets, contrast and data coverage. Guidance/help text stays in English on purpose (owner's decision).

### A. Hard to use
1. **Home too long** — 10 identical cards = about 5½ screens (2316 px). Teacher's Books mixed in with the kids' cards.
2. **Flashcard: tapping the middle of the card did not flip it** — the 🔊 button sat in the exact centre and swallowed the tap.
3. **Flashcard: long words ran under the ◀ ▶ arrows** ("Sequencing" overlapped them).
4. **Small tap targets** — Auto 37 px, Settings 31 px, 🔊 28 px (aim: 44 px+). "Still learning" wrapped onto two lines.
   Four extra buttons (Ask Mango, Auto, Settings, Report a problem) were scattered around the card.
5. **Quiz: a child who cannot read yet could not hear the word** — the picture-quiz prompt had no sound. Spelling quiz too.
6. **Study-mode screen: 7 identical big buttons**, an unlabelled progress bar, no "continue where I stopped".
7. **Oxford Plus: picture-less words mixed in with picture words.** Level 1 has 32 of 354 words without a picture
   (the, to, and, of, that, with, as, but, or, which, …). Overall 970 of 7,088 words have no picture; Level 20 has 168.
   (Correction to the first review: Level 1 is *not* mostly picture-less — it is only the first few words that are.)
8. Finishing the last flashcard only showed a small toast — no finish screen.

### B. Not appealing / not rewarding enough
9. Mango (the mascot) appeared on the home screen only.
10. Result screen = one emoji + a score line. No stars, streak or celebration.
11. Wrong-answer sound was a low buzzer (sawtooth 160 Hz) — startling for small children.
12. Design/palette mismatch: `home.js` painted inline pastel colours over the "Sky Friends" theme; the Fredoka font files
    were referenced by the CSS but missing from the repo (404 → fell back to a system font).
13. White text on the pastel buttons had contrast 2.3–2.8 : 1 (needs 4.5 : 1, or 3 : 1 for large bold text).
    Muted grey-purple text on the sky background was 2.8 : 1.
14. Pictures are stock photos while the mascot is an illustration (long-term: consistent illustrations; not done).

### C. Housekeeping found
- `data/curriculum.json` units (300) + `renderGrades/renderUnits/renderUnitComing` are unreachable from the home screen (dead code).
- README described the old 10-pack, offline layout; `manifest`/meta still said "Works offline" although the service worker was removed 2026-10-29.
- Repo has no `icons/`, `bible/` (server-only?) → `manifest.webmanifest` icon paths and the Bible link rely on files that are not in git. `compare/choices.json` returns 404 (harmless; optional admin file).
- Oxford data: `'IT'`, `'Grassland'`, `'Hutch'`… have odd capitals; `ipa` is empty for all Oxford words (class words have it).
- Progress is stored per device (localStorage), so on a shared school tablet children cannot be told apart.
- Pictures average ~80 KB, `words.json` is 1.8 MB and is fetched on every visit — slow on mobile data.

---

## 2. Work log

### 2026-12-03 — v26 "kids UX pass" (branch `kids-ux-v26`)
Requested: do items 1–6 of the plan, and put the four subject quizzes inside a **Quiz** tile on the home screen.

| # | Change | Files |
|---|--------|-------|
| 1 | **Home**: 6 big tiles in 2 columns (Class Word, Oxford Plus, Study Books, **Quiz**, Stories, Bible) ≈ 930 px instead of 2316 px. **Quiz tile → Quiz hub** with English / Math / Social Studies / Science (opens the existing subject quizzes; Back goes to the hub). Teacher's Books moved to a small link under the tiles. Crumb trail shortened (🏠 icon only) and "Quiz" added to subject-quiz trails. Card colours now come from CSS tone classes (inline colours removed). | `index.html`, `js/common.js`, `js/home.js`, `js/subject_quiz.js`, `styles.v23.css` |
| 2 | **Flashcards**: speaker moved to the card's top-right corner so a tap anywhere else flips the card; ◀ ▶ moved below the card (62 px) with the card counter between them; long words shrink to fit; Auto/Settings/Report buttons ≥ 46 px; back-side sound buttons enlarged; "Still learning" fits on one line; **finish screen** with Mango and a *Continue* button when words remain. | `index.html`, `js/flashcards.js`, `styles.v23.css`, `js/common.js` |
| 3 | **Contrast / fonts**: button palette darkened (white text ≥ 4.5 : 1), muted text darker (5.0 : 1 on the sky), Fredoka 500/600/700 bundled in `fonts/` (OFL), inline home colours removed. | `styles.v23.css`, `fonts/` |
| 4 | **Quiz rewards**: the word is spoken automatically and a big 🔊 *Listen* button is shown in the picture quiz (and in the spelling quiz); Mango cheers/encourages in the feedback line and in subject-quiz toasts; **1–3 stars** per quiz (≥ 90 % = 3, ≥ 60 % = 2, otherwise 1), best stars saved per level and shown as a gold badge on level bubbles; **daily streak** 🔥 and total ⭐ on the home bubble; confetti + a short fanfare for 2–3 stars; wrong-answer sound replaced by two soft notes. | `js/rewards.js` (new), `js/quiz.js`, `js/subject_quiz.js`, `js/common.js`, `styles.v23.css` |
| 5 | **Study-mode screen**: Mango header, labelled progress bar ("12 of 155 words known"), *Learn* section (Flashcards + **Continue** when some words are known) and *Quiz & games* section (Random wide tile + six 2-column icon tiles). | `index.html`, `js/home.js`, `styles.v23.css` |
| 6 | **Oxford easy-first**: in a flashcard round, words that have a picture come first and picture-less words last (shuffle still applies inside each group). Done in code, not by reordering `data/words.json`, so saved progress (stored by word position) is untouched. | `js/flashcards.js` |
| – | Text: removed "Works offline" from `index.html` meta and `manifest.webmanifest`; README navigation updated; Ask Mango button min-height 46 px. | `README.md`, `manifest.webmanifest`, `js/ai_explain.js` |

Checked in real Chromium (Playwright), 390×800, 360×640 and 1100×800: 44 scripted checks pass
(home = 6 tiles, hub → subject quiz → back path, centre-tap flips, long word fits, tap targets ≥ 44 px, finish screen +
Continue (154 left), mode screen, spoken prompt, Mango feedback, 3-star result saved, streak/stars on home, star badge,
Oxford Level 1 picture-first order with all 354 cards, no sideways scroll at 360 px, no page errors).
Only 404s seen: `compare/choices.json` (optional file, pre-existing).

Not verified: real sound output on a phone (audio files are loaded but not heard in the test browser); the live server's
`icons/`, `bible/` and Fredoka fonts (fonts are now in the repo, so they will be deployed with the next push to `main`).

---

## 3. Open items (not done yet)
- [ ] Spelling quiz: letter tiles instead of the keyboard for the youngest children.
- [ ] Crumb trail: consider showing only ← and the current title on phones.
- [ ] Picture quiz: preload the next question's pictures; serve smaller (webp) pictures; cache `words.json`.
- [ ] Per-child profiles on shared tablets (name + avatar) so stars/progress are separate.
- [ ] Consistent illustrated pictures (long-term) or at least a common frame/background for photos.
- [ ] Data clean-up: `'IT'` and similar capitals, missing IPA for Oxford words, 970 picture-less words.
- [ ] Remove or reconnect the unreachable curriculum-unit screens; add `icons/` to git.
