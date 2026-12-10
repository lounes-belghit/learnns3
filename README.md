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

## Tests

The code on the site targets ns-3.49, OMNeT++ 6.5.0 and INET 4.7.0, and is run in all three. On every push to a branch, GitHub Actions takes the snippets from the site as the Copy button gives them, runs them, and compares the results with what the pages say.

| Command | What it checks |
| --- | --- |
| `node tests/check-manifest.js` | Every lesson snippet is listed in `tests/manifest.js`. Add new ones there. |
| `node tests/ns3/run-lessons.js <ns-3>` | The ns-3 side of the lessons |
| `node tests/omnetpp/run-lessons.js <omnetpp> <inet>` | The OMNeT++ side of the lessons |
| `node tests/run-sandbox.js ns3 <ns-3>` | The sandbox's code, packet by packet (or `omnetpp <omnetpp> <inet>`) |
| `node tests/run-phrases.js ns3 <ns-3>` | The phrasebook (or `omnetpp <omnetpp> <inet>`) |
| `tests/install/run.sh ns3` | The install commands on a bare Ubuntu, in Docker (or `omnetpp`) |
