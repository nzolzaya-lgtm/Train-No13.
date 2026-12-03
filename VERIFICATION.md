# Verification — Train No. 13

Checked on 3 December 2026.

## Automated progression checks

`node --test tests/engine.test.js`: **13 tests passed, 0 failed**.

The checks cover content references, all 18 solutions, reaching each required clue through unlocked rooms and available conversations, all three endings, chapter gates, wrong answers, automatic and scripted loops, hint limits, save restoration, and malformed or unrelated saves.

## Browser walkthrough

Completed the complete 18-puzzle investigation through the normal visible game controls in Chrome, using Story mode. Opened all three endings and confirmed the final display read **18/18 puzzles** and **3/3 endings read**. No hidden game-state changes or injected answers were used.

Checked the welcome screen, carriage scenes, passenger portrait gallery, evidence documents, conversations, radio selectors, power switches, bell sequence, ordered timeline, routing selectors, archive matching, eight-seat plan, final code, and ending screens. Also checked optional hints and disabled answer checking when evidence was missing.

Reloaded after puzzle 15. The game offered **Continue your case**, restored chapter six, loop four, and the recorded evidence, then allowed the remaining puzzles to be completed.

The walkthrough used known solutions to check functionality; it does not measure a new player's playtime. The 45–60-minute goal remains an unmeasured estimate. Mobile layouts are included but a physical-phone walkthrough has not been performed. Natural timed loops are covered by engine tests; the browser walkthrough used Story mode. Save export/import is implemented; save validation and round trips are tested at the engine level, while a browser file-transfer round trip has not been performed.

## Standalone Streamlit checks

Using Python 3.12 and Streamlit 1.50.0, copied the built launcher into an otherwise empty temporary directory and rendered it with Streamlit AppTest. Repeated under both filenames:

- `app.py`: no exceptions; one iframe containing the complete built HTML.
- `streamlit_app.py`: no exceptions; the same complete HTML.

The iframe source matches `dist/index.html` exactly: **133,378 UTF-8 bytes** at this build. This verifies the launcher and embedding; interactive gameplay was checked separately in the browser as described above. Deployment on the user's Streamlit Cloud account has not been performed.

## Storage and content

The game stores progress only in the current browser. Exported JSON is the portable backup. Browser privacy settings may prevent local saving; changing between the hosted Site, local HTML, and Streamlit does not automatically transfer a saved case.

All fiction, railway records, routes, circuits, and portraits are original game content. There are no external image, font, API, or gameplay asset requests.
