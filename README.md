# WordWords — Study PWA for Ugandan primary students

A Quizlet-style study web app for Ugandan primary school students.
Pure static site: HTML + CSS + vanilla JS, no backend, no build step,
no external CDNs or fonts — everything works offline once installed.

## Navigation

- **Home** → subject cards: English 📖, Mathematics 🔢, Social Studies 🌍,
  Science 🔬, plus a special **Oxford 3000** 📚 card (vocabulary packs).
- **Subject → grade list**: Kindergarten, Primary 1 … Primary 7.
- **Grade → unit list** (from `data/curriculum.json`, the Uganda primary
  curriculum units, P1–P7 × 4 subjects). Tapping a unit shows a placeholder:
  e.g. "Study sets for "Our School" (P.1 English) are coming soon."
  Kindergarten has no curriculum data → "coming soon" placeholder for all subjects.
- **Oxford 3000 → 10 word packs** (Pack 1 … Pack 10): the full vocabulary
  section with flashcards, quizzes, offline picture downloads and progress.

## What's inside

| File | Purpose |
|---|---|
| `index.html` | App shell (all views: home, grades, coming-soon, oxford packs, pack, flashcards, quiz, result) |
| `styles.css` | Mobile-first styling |
| `app.js` | All app logic |
| `sw.js` | Service worker: caches app shell on install |
| `manifest.webmanifest` | PWA manifest (installable, standalone) |
| `icons/` | App icons (192 / 512 px) |
| `data/words.json` | 2,973 Oxford 3000 words: word, image path, definition (may be null) |
| `data/packs.json` | 10 packs (~300 words each) |
| `data/curriculum.json` | Uganda primary curriculum units (P1–P7 × English/Math/SST/Science) |
| `images_3000/` | 2,917 word pictures (~231 MB) |

## Study modes (per Oxford pack)

- **🃏 Flashcards** — tap to flip (word → picture + definition), Prev/Next,
  shuffle, "I know it / Still learning" mastery tracking.
- **❓ Quiz** — 10 questions per round, mixed types: word→pick the picture,
  picture→pick the word, definition→pick the word, see picture→type the word.
  Score screen with best-score tracking.

## How offline packs work

1. The service worker caches the app shell (HTML/CSS/JS/JSON/icons) on first
   visit → the app itself always opens, online or offline.
2. Pictures are **not** pre-cached (too big). Each pack has a
   **⬇ Download pictures** button (~20–23 MB per pack).
3. Downloading stores that pack's pictures in a dedicated Cache Storage
   bucket (`pack-p1` … `pack-p10`) and sets a flag in localStorage.
4. Afterwards the pack works fully offline: flashcards show pictures, quizzes
   include picture questions.
5. **Delete pictures** removes the pack's cache bucket to free space.
6. Progress (mastered words, best quiz scores, download flags) lives in
   localStorage on the device.

If a pack isn't downloaded and the device is offline, the app shows a friendly
"connect to download" notice; words still work, pictures are hidden.

## Deploy (InfinityFree)

Upload **everything** in this folder into the domain's `htdocs`
(e.g. `word.totalh.net/htdocs/`), preserving the folder structure:

```
htdocs/
  index.html  styles.css  app.js  sw.js  manifest.webmanifest
  icons/  data/  images_3000/
```

Requirements: served over **HTTPS** (InfinityFree provides free SSL) —
service workers only run on HTTPS. No PHP/MySQL needed.

## Notes / simplifications

- Word definitions are being filled in separately; the app hides the
  definition area when a word has none, and quiz question types adapt to
  available data (definition questions appear only when enough definitions
  exist).
- Words without any picture simply show no image; nothing breaks.
- Progress is per-device (localStorage); there are no accounts.
