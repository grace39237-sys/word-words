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
- `data/curriculum.json` units (300) + `renderGrades/renderUnits/renderUnitComing` are unreachable from the home screen — **kept on purpose (menu in development, owner 2026-12-03)**.
- README described the old 10-pack, offline layout; `manifest`/meta still said "Works offline" although the service worker was removed 2026-10-29.
- Repo has no `icons/`, `bible/` (server-only?) → `manifest.webmanifest` icon paths and the Bible link rely on files that are not in git. `compare/choices.json` returns 404 (harmless; optional admin file).
- Oxford data: `'IT'`, `'Grassland'`, `'Hutch'`… have odd capitals; `ipa` is empty for all Oxford words (class words have it).
- Progress is stored per device (localStorage), so on a shared school tablet children cannot be told apart.
- Pictures average ~80 KB, `words.json` is 1.8 MB and is fetched on every visit — slow on mobile data.

---

## 2. Work log

### 2026-12-10 — full code review: bug fixes, quiz data repair, server hardening (branch `claude/kind-galileo-cjbog0`)
| # | Change | Files |
|---|---|---|
| 1 | **Subject quiz: each question can be answered only once.** Tapping Check 3× used to add 3 points and skip 2 questions (score could pass 10/10). All types now lock after the answer; "next question" timers are ignored once the child has left the quiz. | `js/subject_quiz.js` |
| 2 | **Quiz data repaired**: 48 P1 Science questions had options/hint/explanation shifted one field (Multi Select showed a blank screen); 17 Matching answers stored as lists or "A - b; C - d" text → `{A: b}`; 24 one-item "matching" questions with options → multiple choice; 2 answers differing from their option only by capitals; 4 True/False answers "Correct/Wrong" → "True/False"; 9 duplicate options removed. The app also skips any question whose data cannot be answered instead of breaking. | `data/quiz_*.json` (13 files), `js/subject_quiz.js` |
| 3 | **Sorting**: tapping a placed word takes it back to the word bank (used to throw an error and lose the word). Every answer word is offered even if `options` forgot it. **Sequencing**: tiles are tracked as tiles, so repeated words can be moved back. | `js/subject_quiz.js` |
| 4 | **Fill in the blank — fair checking**: capitals, full stop, spaces, curly apostrophes, "a/the" don't count; "x / y" and "x or y" accept either. Long answers (more than 3 words, "answers may vary" — 6,219 of 16,297) show the model answer and the child taps "Yes, I was right" / "No, not yet". | `js/subject_quiz.js` |
| 5 | **Quiz files load only when needed**: one class + subject at a time (was all 56 files, 19 MB, at every start). "⏳ Loading questions…" while it arrives. Missing quiz pictures (`images_quiz/` is not in the repo) are hidden instead of a broken icon. | `js/subject_quiz.js`, `js/common.js` |
| 6 | **Listening quiz**: sentences with a repeated word ("the … the") are checked by the words, so swapping the two is right (2,094 sentences). **Sentence quiz** only uses words that really get blanked out (782 example sentences like "I got a bag" for *get* had no blank). Leaving the quiz during the short wait no longer brings back the next question/result. Skip after a right answer no longer skips two. | `js/quiz.js` |
| 7 | **Oxford Level 20 was broken** (flashcards/quiz crashed): `packs.json` said words 6726–7089 but there are 7,088 words → 6726–7088, 362 words. Packs are also clamped to the word list in code. Home tile shows the real word count. | `data/packs.json`, `js/data.js`, `js/common.js`, `js/home.js` |
| 8 | **"I know it" progress saved by word, not by position** (`wsp_mw_<id>`). Old saves (`wsp_master_<id>`) are converted automatically the first time; adding/reordering words no longer moves children's progress onto other words. | `js/common.js` |
| 9 | **"Loading words…"** instead of "Could not load words" while Oxford/Class Word data is still downloading; the page draws itself when it arrives. | `js/data.js`, `js/home.js` |
| 10 | **Topbar ⛶ Full stays on** when moving between pages (closing the story book used to exit full screen on every page change). | `js/storybook.js` |
| 11 | **Windows app (file://)**: no "You're offline" banner; Ask Mango and 🐛 report buttons hidden (no server there). Stories no longer download the unused `bible.json`. | `js/common.js`, `js/ai_explain.js`, `js/feedback.js`, `js/reader.js` |
| 12 | **feedback.php**: quiz 🐛 reports were always refused (they have no `word`) — now saved. Reports go to `feedback_data.php` (first line blocks web access) instead of the public `feedback.json`, which is moved in and deleted on first use. Input is type- and size-checked. **Read reports over FTP: skip the first line, one JSON report per line.** | `feedback.php`, `.gitignore` |
| 13 | **ai_explain.php rate limit**: 20 questions / 10 min and 150 / day per visitor (IP hash), 3000 / day for the whole site, so the NVIDIA key cannot be drained. Quiz-question text limit 2000 → 1000 chars. | `ai_explain.php`, `.gitignore` |

Cache-bust: `?v=` bumped for changed JS; `packs.json?v=2`, `quiz_*.json?v=2`.
Checked: Playwright (Chromium) — website served from the repo and Windows file:// mode: 25 scripted checks (each bug above reproduced before / passing after), no page errors; PHP 8 built-in server for both PHP files (feedback save/refuse/protect, rate-limit after 20 requests).
Not fixable in code: `images_quiz/` (3,074 quiz pictures) and `bible/biblestory.html` (offline Bible) are not in this repo; the Windows app must start Edge/Chrome with `--allow-file-access-from-files` or no data loads.

### 2026-12-04 — dialogue-question audio plays on reveal (merged to `main`)
- Bug: with Listen ON, a revealed dialogue question played nothing (browser live-check 2026-12-04). Root cause: in flowNext()'s question branch the choicebox was appended but autoPlayNew() was never called (it runs only from toggleListen() and addText() for narration). The question/option audio files existed; the player just never played them.
- Fix (32 teacher files, one line each): after the choicebox append, `if(narrOn){var s=segs();playFrom(s,s.length-1-blk.opts.length)}` — plays the question first, then the options in order. Listen OFF stays silent; tapping an option still plays its follow-up narration.
- Checked: DOM-stub harness `~/workspace/viewer-unify/harness_question_audio.js` (watched fail pre-fix, passes post-fix; narration autoplay, option-tap follow-up and Listen-OFF silence pinned) + `harness_teacher.js` regression green + `node --check` 32/32. BOOK data untouched (hash-verified per file).

### 2026-12-04 — viewer unification (merged to `main`)
- Study Books now open in the teacher viewer for students and teachers alike; the 🍎 Teacher's Books menu is gone. The 32 student HTMLs are deleted (repo + server); only the 32 `*_teacher.html` files remain.
- Files: `index.html` (#teacherLink button removed), `js/home.js` (Study Books links → `*_teacher.html`, `renderTeacherBooks`/`renderTeacherBookSubjects` deleted), `js/subject_quiz.js` (`checkTeacherBooksLink` + `#teacher-books` deep link deleted), `styles.v23.css` (`.teacherlink` deleted), 32 teacher files (title → `<Grade> <Subject> Textbook — Interactive — WordWords`, crumbs → 📖 Books / `#books=<grade>`), 32 student HTMLs deleted. Server deletion by one-off workflow `cleanup-student-books.yml` (list-first, 32 files).
- Listen behavior: the teacher viewer's listen-as-you-go applies (Listen ON auto-plays each new block as revealed; no one-tap whole-story replay). The teacher viewer also adds text-size (5 levels), narration-speed pill in Math/Social, keyboard nav, and per-word 🔊 buttons.
- Note: student book templates (`style4_v2_interactive*.html`) are retired for rebuilds; the teacher shell has no tracked template, so future book-data fixes stay on the scripted surgical method (never rebuild from the student templates).

### 2026-12-04 (later) — v29.1 book opens full screen (merged to `main`)
- User: "the book does not open full screen". The book now opens **full screen** (browser fullscreen where the phone allows it, otherwise a page-covering reading mode): picture + text fill the window, ← back to the shelf and ✕ / ⛶ toggle at the top, controls at the bottom. Landscape / desktop = picture left, text right. The choice is remembered (`ww_sb_full`).
- The painting is kept at its own 3:2 shape (cropped, never stretched) so the moving-animal layers line up at every window size (fixed a double-image ghost on wide screens).

### 2026-12-04 — v29 "Aesop's fables as a living picture book" (branch `kids-ux-v29`, **merged to `main` 2026-12-04** → auto-deploy)
- The Stories shelf now opens a **web book** (`js/storybook.js`, CSS at the end of `styles.v23.css`, view `view-storybook`): cover (level chips 🌱🌿🌳) → 3 illustrated pages (sentences spread evenly over the start / middle / end picture) → The End (moral, confetti, Read again / More stories). Swipe, ◀ ▶ or arrow keys; 3-D page turn.
- **Pictures move.** Each of the 48 paintings has soft-edged "hot spots" (`data/story_motion.json`, % coordinates, hand-placed): a copy of the painting is masked around an animal and gently breathes / nods / hops / sways its tail / flutters (birds); foliage sways, suns and lanterns glow. On top: slow camera zoom/pan and drifting leaves, butterflies, fireflies, dust, snow or sparkles per story. These are small motions of the painting itself, not drawn walking or talking characters (that needs separate character art).
- **Read to me** plays the existing sentence audio (`audio/story_<id>_<level>_<n>.mp3`), lights up the sentence and the word being spoken (timed by character length), turns the page by itself and ends on The End. Tap a 🔊 to hear one sentence; dotted words still open the meaning popup. Narration speed follows the existing setting.
- `prefers-reduced-motion` turns all motion off. The old reader is still used for the Bible.
- To adjust an animal: edit its entry in `data/story_motion.json` — `[centre x %, centre y %, half-width %, half-height %, kind]`, kinds `b` breathe, `n` nod, `h` hop, `s` tail sway, `f` flutter, `w` wind, `p` glow.
- Tests: `ww-sb.js` (14 checks incl. all 16 stories paging through) and `ww-v28.js` (regression).

### 2026-12-03 (afternoon) — v28.1 tiles + book cache-bust (merged to `main`)
- User still saw the old behaviour on the phone (term/theme click jumped to the body). The code on `main` does not scroll (tested, incl. a half-scrolled page), so the phone was most likely using a **cached copy of the old book page** (`books/*.html` had no version in its link). Book links now carry `?v=28` (`BOOKS_V` in `js/home.js`); bump it whenever a book page changes.
- Class pickers (Study Books, Teacher's Books, Quiz) are now 2-column **tiles** (KG/P1…P7 + "Primary N"), subject pickers too; `← Classes` is a full-width tile.

### 2026-12-03 — v28 "quiz picker like Study Books + 3 audio bugs" (branch `kids-ux-v28`, **merged to `main` 2026-12-03** → auto-deploy)
- **Quiz selection = Study Books selection.** Quiz tile → class (P1–P7) → subject → term → topic → quiz type. Term and topic are chip rows on one page (like the book page); the 9 quiz types appear below once a topic is picked, and only then does the page scroll down to them. `🎲 Term N Mix` is the first topic chip. Types with no questions are greyed out. Back/crumbs/result "Back" return to the same term/topic. `#sq=…` deep links from books still work (Back lands on that term).
- **Study Books scroll.** Choosing a term or theme no longer jumps to the body, and the first load stays at the top. The page scrolls to the body only after a lesson is picked (or a theme that has just one lesson). Patched in the 32 student books; teacher books are a different page and never scrolled on selection.
- **Bug 1** listening quiz did not autoplay: `q.ae` was never set → now `exampleAudioPath(word)`.
- **Bug 2** sentence quiz did not play the example after a correct answer: same cause. A missing sound now moves on at once instead of waiting 6 s.
- **Bug 3** apostrophe words (o'clock, my father's wife, my mother's husband…): `audioStem` now drops apostrophes (`oclock`, `my-fathers-wife`); the meaning sounds (`_m`) of those and of comma words (`mother, mom` → `mother--mom_m`) are mapped to their old file names.
- **words.json slimmed**: removed unused `aw, ae, am, lv` and whitespace: 1.78 MB → 1.05 MB. Fetched as `data/words.json?v=2` (bump the number when the file changes).
- **Icons**: workflow `Fetch icons from server` (`fetch_icons.py`) is on `main`; run it once from the Actions tab → it prints size + SHA-256 and commits `icons/`.
- Cache-busters bumped (`styles ?v=33`, `common 43`, `home 41`, `quiz 34`, `subject_quiz 39`, `data 32`).
- Tests: `ww-v28.js` (32 checks; the one "failure" was my test expecting the middle crumbs on a phone, which are hidden by design) + audio checks.

### 2026-12-03 — findings only (no code changed)
- **words.json speed**: 1.78 MB raw (≈ 0.4 MB gzipped *if* the server gzips). 31 % of it is `aw/ae/am` (audio paths the app rebuilds from the word;
  only 3 apostrophe words differ) plus `lv`; none are read by the JS → removing them gives ≈ 1.0 MB raw / 0.3 MB gzip.
  `?v=` alone only *invalidates*; to *speed up* the browser must be allowed to reuse the file: server `Cache-Control` (.htaccess) or an app-side
  version-keyed cache. Live headers could not be read from the build sandbox (host blocked) — check in the browser DevTools first.
- **Picture-less words (970)**: 784 of them already have a same-named picture in `images_class/` (the Class Word set) that `words.json` does not point to;
  only **186** have no picture file anywhere. Sample of the 784 shows mixed quality (good: Hive, Asthma, Decimal; weak: "Half hours", "Indian", "Number names") → needs a human look before mapping.
  Full list: `no_picture_words.csv` (sent to the owner, not committed).
- **IPA**: CMU dictionary (US, public) covers 6,738 of 6,811 single words and 263 of 277 phrases; Class Word IPA is a mixed style (with/without `[ ]`, stress mark after the consonant, ASCII `'`).
- **Bugs seen while reading** (not fixed yet): listening-quiz auto-play and the example sound after a correct sentence answer never play (`q.ae` is never set in `buildQuiz`);
  audio for apostrophe words ("o'clock", "my father's wife") 404s because the app builds `oclock`-style names differently from the stored ones.
- `icons/`: could not compare with the server (host blocked, no local copy in git). Added a one-click workflow **Fetch icons from server** (`.github/workflows/fetch-icons.yml` + `fetch_icons.py`): it downloads `icons/` over FTP, prints size + SHA-256 of each file, commits it to `main` (byte-identical to the live files). **Run it once from the Actions tab.**

### 2026-12-03 — v27 "remaining items" (branch `kids-ux-v27`, **merged to `main` 2026-12-03** → auto-deploy)
Owner's decisions: keep the curriculum-unit screens (menu is under development); per-child login comes later.

| # | Change | Files |
|---|--------|-------|
| 1 | **Spelling quiz with letter tiles**: the letters of the word are shuffled; tap to place, tap again to take back, **Undo** and **Check**. Default = tiles for Class Word KG / P1 / P2, keyboard elsewhere; a small button switches and the choice is remembered (`ww_spell_mode`). Words with spaces/apostrophes/longer than 10 letters ("Even number") use the keyboard. | `index.html`, `js/quiz.js`, `styles.v23.css` |
| 2 | **Crumb trail on phones** fits on one line: 🏠 › Primary 1 › Flashcards (middle steps hidden; ← still goes back one step at a time). Desktop keeps the full trail. | `js/common.js`, `styles.v23.css` |
| 3 | **Faster picture quiz on slow data**: the next question's pictures are requested while the child answers the current one. | `js/quiz.js` |
| 4 | **One photo frame** for every picture (flashcard, quiz prompt, quiz options, matching): rounded, white edge, soft tinted background, 4:3 in quiz and flashcards. | `styles.v23.css` |
| 5 | **Data**: Oxford word `IT` → `it` (kept: months, languages, `TV`, `OK`, `Mr`, `AM` — proper nouns/abbreviations). | `data/words.json` |

Checked in real Chromium (390×800, 360×640, 1100×800): 21 new checks pass (tiles shown by default for P1, wrong order shows
the answer, right order scores, Undo, "use all letters" message, switch to keyboard is remembered, Oxford defaults to keyboard,
next-question pictures requested, 4:3 frames, one-line crumbs, no sideways scroll at 360 px, no page errors);
the 32 + 12 earlier v26 checks still pass.

Not done on purpose / cannot be done from here:
- **webp / smaller pictures and HTTP caching of `words.json`**: pictures are in `images*/` which the deploy skips (server holds them), and
  caching rules need server config (`.htaccess`) — to be decided with the owner; a stale-data cache was avoided on purpose
  (offline mode was removed so the newest files always show).
- **IPA for Oxford words** and the **970 picture-less words** need new content (a dictionary source / new pictures).
- **`icons/`** for the manifest exist only on the server; not added to git so the deploy does not overwrite them.

### 2026-12-03 — v26 "kids UX pass" (branch `kids-ux-v26`, **merged to `main` 2026-12-03** → auto-deploy)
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

## 3. Open items
- [x] Spelling quiz: letter tiles for the youngest children (v27).
- [x] Crumb trail on phones (v27). · [x] Preload next question's pictures (v27). · [x] Common photo frame (v27, frame only; no new illustrations).
- [x] Merge `kids-ux-v27` into `main` (done 2026-12-03, owner approved).
- [ ] Per-child profiles on shared tablets (name + avatar) — **later, owner will add login** (stars/streak are per device until then).
- [ ] Smaller (webp) pictures and caching rules — needs server-side decision (see v27 notes).
- [ ] Consistent illustrated pictures (long-term).
- [ ] Data: IPA for Oxford words; 970 picture-less words; `icons/` into git without overwriting the server copy.
- [ ] Curriculum-unit screens: waiting for the owner's menu design (kept).
