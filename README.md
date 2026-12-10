# Simbench

Learn network simulation by watching it run. Seven animated lessons teach the same ideas in **ns-3** and **OMNeT++**, with the code for each side by side.

- **Learn**: step through a scene, drag the ruler to scrub simulated time, move sliders, answer a check question.
- **Sandbox**: build a small wired network, send traffic, copy the ns-3 or OMNeT++/INET code.
- **Phrasebook**: how to say the same thing in both simulators, plus installation.

## Run it

No build step. Open `index.html`, or serve the folder:

    python3 -m http.server

## Where things are

| File | Contents |
| --- | --- |
| `js/lessons.js` | Lesson text, code and timelines. Add a lesson by adding an entry to `LESSONS`. |
| `js/models.js` | The small event-driven models behind the animations (no DOM). |
| `js/scene.js` | Isometric drawing: devices, links, packets, radio waves. |
| `js/player.js` | Lesson page, playback and time ruler. |
| `js/sandbox.js`, `js/phrasebook.js` | The other two pages. |
| `classic.html` | The earlier text guide. |

The API names follow ns-3.49, OMNeT++ 6.5 and INET 4.7.
