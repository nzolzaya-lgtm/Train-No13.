# Train No. 13 — The Last Station

An original fictional mystery game: six chapters, 18 connected puzzles, eight passengers, six explorable train areas, a persistent notebook, ten-minute exploration loops, and three complete endings.

## Play

Open `dist/index.html` in a browser or publish `dist` with a static host. All artwork, code, and text are bundled into the one HTML file. There are no gameplay downloads, API keys, external images, or server services.

Click a person or object to investigate. Use the carriage map to change rooms. Alternatively use WASD / arrow keys to move and E to interact nearby. N opens the notebook and P pauses. Read the chapter stories, inspect marked evidence, ask passenger questions, then use **Open the puzzle**.

Every required fact is available in a document, recorded conversation, passenger index, or chapter seal. Written references are supplied for the radio, circuit, note sequence, Morse strip, timeline, and routing. No outside technical knowledge or hearing is needed. Optional hints have three levels; the last level supplies a direct solution. Wrong answers do not erase progress.

Reading, conversations, puzzles, and the notebook pause the countdown. Automatic ten-minute loops and three scripted tunnel scenes reset the clock and carriage position while preserving notes and solved puzzles. Story mode disables automatic loops. Scripted chapter transitions still occur.

After the final puzzle, all three endings are available. You can read each ending without replaying the investigation. Progress saves in this browser on this device; the notebook also exports and imports JSON save files. Browser privacy settings or private browsing may prevent local saving, so keep an exported file if needed.

The content is designed for a longer first playthrough with reading and investigation. A 45–60-minute first-playthrough goal is an estimate, not a measured or guaranteed duration; hints and reading pace change it substantially.

## Upload on GitHub / Streamlit

Use a **new repository** so your other projects remain intact.

1. Extract the ZIP. Upload the complete **app.py** and **requirements.txt** at the repository root.
2. Select that repository and **app.py** as your Streamlit deployment entry point. Python 3.12 is recommended.
3. The entire game is inside app.py. You do not need the `dist`, `src`, or image folders to run the Streamlit version.
4. If replacing an existing deployment, replace the exact Python file it runs. If its entry point is `streamlit_app.py`, rename this complete app.py to that filename. Do not leave a starter welcome page as the entry point.
5. Commit and refresh after deployment. The opening screen reads **One train. Eight strangers. No last stop.**

For development and static hosting, the ZIP also includes the source files, build script, tests, and `dist/index.html`.

## Edit and test

Game data and all fiction are in `src/content.js`, progression rules in `src/engine.js`, and the interface in `src/game.js`, `src/style.css`, and `src/shell.html`. Run `python3 build.py` after edits. It rebuilds both the static HTML and the embedded Streamlit launcher using Python's standard library.

Run `node --test tests/engine.test.js` for progression, answer checking, content integrity, persistence, and ending checks. No npm packages are required.

All names, places, documents, railway procedures, wiring, and routes are invented. Illustrations and portraits are drawn in code. This is a mystery story, not real railway guidance. It contains suspense and references to a past storm and evacuation; there is no graphic violence.
