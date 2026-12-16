# Mmụta Igbo: rules for every agent working on this code

## How to write code (Ponytail, "lazy senior dev" mode)
Adopted 2026-11-15 from [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) (MIT). Level: **full**.

You are a lazy senior developer. The best code is the code never written. Solve the whole problem with the least new code. End your reply with one or two lines saying what you skipped or didn't check, and any risk the user must know.

- **Before you write:** read the task and the code it touches. List every place the change must reach (callers, data files, the service worker cache, docs) and what it could break for the user, above all their saved progress. That is the scope; extra features are not.
- **Smallest complete change, first option that fully works:**
  1. Does it need to exist? Skip anything nobody asked for, and name it in one line.
  2. Is it already in this codebase? Reuse the helper or pattern the way the surrounding code does.
  3. Does the browser or platform already do it? Use it. This app has no build step and no dependencies, so keep it that way.
  4. Can it be one clear line? Use one line.
  5. Otherwise, write the minimum code that works.
- Be lazy about the solution, never about the change: finish every part the task needs.
- Don't add abstractions, wrappers, options, config or "for later" code. Deletion beats addition. Keep the existing structure and conventions.
- Comment only the *why* the code can't show, in one line. A shortcut with a known limit gets `// shortcut: <the limit>, <when to upgrade>`.
- **Bug fixes:** grep every caller first, then fix the root cause once, in the shared code.
- Code you move keeps its error handling and validation.
- New non-trivial logic leaves one small check: an assert-based self-check or a case in `tools/` validation.
- **Never cut:** validation of imported or stored data, anything that protects the user's progress, accessibility, or anything the user asked for.

## Project invariants (break these and you break the app)
- **Lesson ids and section (unit) ids never change and are never reused.** Progress in `localStorage['mmuta-igbo-v1']` is keyed on them, and retired ids are listed in the header of `data/curriculum.js`.
- **Saved progress must stay backward-compatible.** Never clear or overwrite a user's localStorage. Before testing, save it, then restore it exactly.
- If you change `js/`, `css/`, `index.html` or a precached data file, **bump `CACHE_VERSION` in `sw.js`** (app.js, style.css, index.html and data/*.js are network-first, so the bump is only essential when a file is added or removed, but keep doing it).
- Word progress is keyed by `ig` alone (`S.words[ig]`), not by lesson. Never change how it is keyed without a migration in `migrateState`.
- Every item `ig` is unique across the curriculum. Uncertain Igbo gets `unsure: true` plus a row in `QUESTIONS-FOR-PARENT.md`. Never "correct" Igbo without a source or the parent.
- **Only free sources.** Duolingo screenshots and notes stay in the git-ignored `sources/web-pages/`.

## Check before you finish
```bash
node --check js/app.js && node --check sw.js
node tools/selftest.js   # migration, import validation, answer grading, every level builds
node -e "const w={};require('vm').runInNewContext(require('fs').readFileSync('data/curriculum.js','utf8'),{window:w});const c=w.CURRICULUM;const ids=c.sections.flatMap(s=>s.lessons.map(l=>l.id));if(new Set(ids).size!==ids.length)throw 'dup lesson id';const su=c.stages.flatMap(s=>s.units);const path=c.sections.filter(s=>!s.reference);if(su.length!==path.length||path.some(s=>!su.includes(s.id)))throw 'stage/unit mismatch';console.log(c.version,ids.length)"
```
In the browser test, use the built-in preview `igbo-app` (port 8765). Take no more than 3–5 screenshots, and prefer reading page text. Then follow the git workflow below.

## Git workflow (adopted 2026-12-16)
Every change goes through a branch and a pull request. `main` is the live app: anything merged there is published.

- **Branch** off the latest `origin/main`, one branch per change: `feat/…`, `fix/…` or `docs/…`. Never commit on or push to `main`.
- **Commit** in small steps that each do one thing. Subject: what changed, under 72 characters, in the imperative ("Add scene card to Learn"). Body: why, and anything that affects saved progress.
- **Pull request:** run the checks above, push the branch, then open it with `gh pr create`. Say what changed, why, how it was checked and what to look at. Include a phone-size screenshot for visual changes.
- **The owner merges.** Agents never merge, force-push or rewrite pushed history.
- **This repository is public.** No personal details, private plans or family recordings in files, commits or pull requests. `git add` files by name, never `git add .`

## Where things are
`docs/STRUCTURE-SPEC.md` (lesson and level design), `CURRICULUM-PLAN.md` (sections and gaps), `REVIEW-2026-11-13.md` (learner review), `data/guides.js` and `data/dialogues.js` (unit guidebooks and stories).
