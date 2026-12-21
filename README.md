# Mmụta Igbo 🦅

A Duolingo-style app for learning Igbo every day, built only from free resources.

## How to open it

**On your phone (or any device): https://chidzgit.github.io/igbo-app/**: open it in Safari (iPhone) or Chrome (Android) and choose *Add to Home Screen* / *Install app*. `localhost` links only work on the PC itself.

**On this PC (offline copy):** **Easiest:** double-click `Start Igbo App.bat`. It starts a tiny local server and opens the app in your browser.

(Or run `python -m http.server 8765` in this folder and go to http://localhost:8765.)

Progress is saved in your browser. Use **More → Export progress** to back it up or move it to another device.

## What's inside

- **Learn** opens on a town at dusk. Continue starts the first unfinished, unlocked level in course order. Choose place opens one of seven destinations. Every unit’s first lesson is open, and the rest unlock in order within that unit.
- **All units** lists the same lessons by section, including upcoming sections and any new topics without a place. Expand a unit to open a lesson, story, practice, review or Guidebook. Letters stays separate.
- **Exercises**: every new word, phrase or sentence is shown on a card first and asked afterwards, starting with an easy choice. Then multiple choice both ways, tap-the-pairs, type it in Igbo (with ị ọ ụ ṅ buttons), build-the-sentence, and **speaking** 🎤. A sentence is only asked once you have been shown its words, or the whole sentence on a card. Mistakes come back at the end of the lesson.
- **Tap a word**: in a question, on a card or in a story, tap an underlined Igbo word to see its meaning and hear it if there is a recording. Looking is never a mistake. If you look before answering, the word just does not get stronger that time.
- **Speaking**: record yourself saying the phrase and play it back. If your browser can recognise Igbo speech it scores you automatically; otherwise compare with the native speaker (🔊, played in the app) and grade yourself. Turn it off under More → Speaking, or tap "Can't speak now". Use Chrome or Edge and allow the microphone.
- **Listen and speak**: a hands-free session of about 5 minutes. Hear a phrase, say it again, then try to remember it from the English before the recording answers. Open it from Learn (for your current unit) or from any unit in the lists. It uses only confirmed phrases with a real recording and tops up small units from Greetings or other units. There is no microphone or score, and finishing a session changes only your streak. Keep the screen open and unlocked: the session pauses when the phone locks or you switch apps, and closing the page ends it. Pause lengths are in `LISTEN` in `js/app.js`.
- **Daily test**: 10 questions from words you've learned, chosen by spaced repetition (weak and due words first). One score per day, with a history chart.
- **Tricky words**: a word missed 3 times or more that is still weak. Practice shows its card again, beside the word it is mixed up with, then asks an easy question and later a harder one.
- **Streak and XP** appear at the top of Learn. The daily goal sits below the shortcuts. Change the goal in More.
- **Letters tab**: the alphabet lives in its own tab (vowels, consonants, double letters). Tap a letter to hear it, or practise each group. It is not part of the Learn path, so Section 1 starts with Greetings.
- **Native-speaker audio** 🔊: many words play a real recording right in the app (from [Lingua Libre](https://lingualibre.org) on Wikimedia Commons and the [Nkọwa okwu / IgboAPI dataset](https://huggingface.co/datasets/nkowaokwu/ibo-dict), CC BY 4.0). New words and speaking exercises play it automatically (turn off under More → Sound). Words without a clip link to Nkọwa okwu instead. Played clips are kept for offline use. Family recordings can be dropped into `audio/parent/` (see the README there). Credits: More → Audio credits.
- **Words**: every word, with a strength meter, search, and a 🔊 button.
- **Phrasebook** (More or Words): what to say in everyday moments with family, with a big card to show someone.
- **Word rush** (Daily): a 60-second game on words you have learned, with a no-timer option.
- **Practise your way** (Daily): choose a Mixed, Listen, Speak or Write round.
- **I know this: test me**: skip lessons you already know by passing a short test. **Now write them** then checks your spelling.
- **Say it for real** (Daily): one phrase a week to say to a real person.
- **Family check** (More): a relative says whether words are right and can record them. Their recordings then play in lessons. Recordings stay on the device.
- **Sharp ears** (Letters): tell apart sounds that are close, such as b and gb.
- **Stories** (More): every conversation in one list. Finished ones can be replayed or played as one of the speakers.
- **My words** (Words): star words to keep and practise.
- **Your journey** (More): how many words you know and which places you have lit up.
- **Use it without internet** (More): save all recordings on the phone, about 34 MB.
- **⚑ flags**: words still waiting for a native-speaker check (see `QUESTIONS-FOR-PARENT.md`).

## Files

| File | Purpose |
|---|---|
| `data/places.js`, `img/town.webp` | Seven destinations, their map coordinates, unit IDs and the offline town image. Keep each path unit in exactly one place and run `node tools/selftest.js` to check coverage. |
| `data/curriculum.js` | **All lesson content.** The morning routine edits this. |
| `QUESTIONS-FOR-PARENT.md` | Uncertain words: fill in the answers with your parent. |
| `RESOURCES.md` | Free sources found + daily research log. |
| `sources/` | Every source used: saved pages as text, research notes, and an **inbox** for pages you save yourself (see `sources/README.md`). |
| `tools/fetch_sources.py` | Turns web pages / saved HTML into compact text. |
| `tools/fetch_audio.py` | Matches curriculum words to Lingua Libre recordings and downloads them to `audio/` + `data/audio.js`. Re-run (`python -I tools/fetch_audio.py`) after adding words. Merge-only: keeps clips from other sources. |
| `tools/fetch_audio_igboapi.py` | Fills remaining gaps from the Nkọwa okwu / IgboAPI Hugging Face dataset (gated; `hf auth login` once). Run after `fetch_audio.py`. Merge-only. |
| `tools/add_parent_audio.py` | Adds family recordings from `audio/parent/` (see the README there) to `data/audio.js`; they always win over other clips. Files pushed to GitHub are public. |
| `tools/even_audio.py` | Evens out the volume of the clips in `audio/` without re-encoding them. Run with `--write` after adding clips, then rename `AUDIO_CACHE` in `sw.js`. Never touches family recordings. |
| `audio/`, `data/audio.js` | Native-speaker clips and their credits (generated). |
| `index.html`, `css/`, `js/` | The app itself. |

## Morning update routine

A scheduled task (**"Igbo curriculum morning update"**) runs every morning at 7:00 from 11 to 20 Nov 2026. Each run:
1. converts any pages you dropped in `sources/inbox/`
2. searches for new free Igbo resources and logs them in `RESOURCES.md`
3. applies any answers you've written in `QUESTIONS-FOR-PARENT.md`
4. adds or improves lessons in `data/curriculum.js` and bumps the version
5. adds any new uncertain items to `QUESTIONS-FOR-PARENT.md`

It only runs while the Claude desktop app is open. If the app is closed at 7:00, it runs the next time you open it.

Each run is a **separate, fresh session**. It doesn't add to this chat's context. Find runs under **Scheduled** in the sidebar.

## App fixes (13 Nov 2026)

Answer checking now accepts every item with the same English meaning, lessons are capped at about 15 exercises, word banks only for 3–8 word sentences (lower-case tiles), the results screen lists "Words to review" with a "Practise these" mini-lesson, and the Letters practise quiz is audio-first.

## Path, Guidebook and story nodes
Open `#choose` to browse the map, `#units` for the full list, or a specific destination such as `#place-hall`. The Town hall header links to the existing Igboland unit. The map uses gold for the current selection and mint for places where you have started learning.

Each expanded unit has a Guidebook (`#guide-<unit>`, with optional content in `data/guides.js`), lesson levels and optional activities. Stories use `data/dialogues.js`. Practice and Unit Review never gate the next lesson. Open a lesson to preview words, start the next level or replay a completed one. See `docs/STRUCTURE-SPEC.md` for details.
