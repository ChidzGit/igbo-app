# First mystery scene: plan

Status: proposed 16 December 2026, waiting for approval. The scene is not built. The town it starts from is (`feat/world-layout`).

## The idea

You enter a game world where Igbo is the only way through. Each scene is about five minutes and ends on a question. Narration is short English. Every clue is in Igbo, with sound. The learner starts from almost no Igbo, so the scene teaches before it tests (see below).

Working title: **The House at Night**. An original story: no names, characters or art from any film or game.

## The scene

Your friend Akụdo sent a message tonight: come to the house.

| # | What happens | The Igbo | What you do |
|---|---|---|---|
| 1 | You knock. A voice behind the door. | `Onye?` | Say or type `enyi` |
| 2 | The door opens on a dark room. | `Bata n'ime ụlọ` | Tap the doorway, not the window or the road |
| 3 | The host explains why your friend isn't here. | `Akụdo mere njem ụnyaahụ` | Choose what is wrong: Akụdo left yesterday, but the message came tonight |
| 4 | The host asks for something. | `Akpa m nọ n'elu ochenkwago` | Tap the right place. The name tag on the bag says Akụdo |
| 5 | A phone lights up. A whisper. | `Nyere m aka!` | Say or type `Ebee?` |
| 6 | The whisper answers in two words. | `n'okpuru`, then `akwandina` | Look under the bed. There is a folded paper |
| 7 | You read the paper. | `Pụọ ebe a!` | Choose what it tells you to do |
| 8 | The host is behind you. | `nọdụ ala` | Build your way out with word cards: `Achọrọ m ịga ụlọ` |
| 9 | One last question at the door. | (your line) | Say or type `Kedụ aha gị?` |
| 10 | The host smiles and answers: "Akụdo." Black screen. | | End of scene |

Left open for scene 2: who sent the message, who was whispering, and which of them is the real Akụdo.

A wrong answer never ends the scene, and never makes the host suspicious. Only story choices do that.

## Help for a beginner

- **Before the scene:** a short, skippable preview of four lines the learner needs: `Onye?`, `enyi`, `Ebee?`, `n'okpuru`. Sound, meaning and two quick recalls.
- **During it:** faces, posture and gestures carry what they can. They must not give every answer away.
- **English:** a "Show meaning" button is always there, and the English is offered straight after the first try.
- **On replay:** the gestures and the English fade.

## Build rules

- `CLAUDE.md` rules apply. Build on a branch. Don't publish.
- Use only the Igbo in the table. Every line is already in `data/curriculum.js` without the unsure flag. Don't add or change any.
- The scene is data in `data/scenes.js`. It plays through the existing run queue and `EXT` step renderers, like dialogues.
- Reuse the existing speaking, typing, word-bank and audio code. Finishing is saved the way a finished dialogue is, under a new id. No existing id or word key changes.
- Speaking always has a typing option beside it. Browsers rarely recognise Igbo speech, so the app must not claim it checked your pronunciation. You compare yourself with the clip.
- One dark room in the same illustrated style as the town (`img/town.webp`), with objects you can tap. Objects are real buttons with labels, and work by keyboard. Respect reduced motion.
- Entry: an invitation on the town screen, beside the family compound.
- Look lines up by their exact text. A loose match turns `Onye?` (who?) into `onye` (person).
- Save the scene's clips for offline use when it is first opened. Today a clip is only saved after it has been played.
- Add `data/scenes.js` to `index.html` and to both lists in `sw.js`, and bump `CACHE_VERSION`.

## Live view, built first

`tools/dev_server.py`, standard library only: serves the app on port 8765 and refreshes open pages when a file in `js/`, `css/`, `data/` or `index.html` changes. The refresh code is added by the server, never saved in the app. Point `.claude/launch.json` and `Start Igbo App.bat` at it.

## Done when

- The existing self-test passes, plus one new check: every Igbo line in `data/scenes.js` exists in the curriculum and is not marked unsure.
- The scene can be finished at phone size by typing only, and again with the microphone.
- A saved profile from before the change still shows the same progress.
- Saving a file refreshes the open app by itself.
- The owner plays it once and says whether it was fun.

## One small change for the owner to make

Write the wording of the hint for step 3 in `data/scenes.js`. It is one line of English.

## Known limits

- The clips come from different speakers, so the host's voice will change between lines. One relative recording all the lines would fix that.
- `Achọrọ m ịga ụlọ` has no clip yet.
