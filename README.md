# Sky Circuit

Sky Circuit is a browser-based 3D island air-racing game. Choose a plane, race a rival through floating rings, then land on the runway to finish. Wins award trophies and unlock more levels and planes.

Play online: [https://karaskamel13-oss.github.io/Sky-Circuit/](https://karaskamel13-oss.github.io/Sky-Circuit/)

## Play locally

You need a modern browser with WebGL and Python 3 for the small local web server. From the project folder, run:

```sh
python3 -m http.server 8000
```

Open [http://localhost:8000](http://localhost:8000) in your browser. Stop the server with `Ctrl+C` when you are done.

The game uses JavaScript modules, so open it through a local web server rather than opening `index.html` directly as a file.

To preview every plane and course without changing trophies or saved race progress, open `http://localhost:8000/?unlockAll=1` instead. This preview option is part of the public game code and can be used by anyone with the link.

## How to play

- Select an unlocked course and press **Start Race** (or **Enter**).
- Hold **W** to accelerate and take off when you reach 72 km/h.
- Fly through every ring in order. Use **↑** to climb and **↓** to dive.
- After the rings are complete, land on the runway and cross the finish line below 37 km/h.
- Finish before your rival to win trophies and unlock more content.

### Controls

| Key | Action |
| --- | --- |
| W / S | Increase / reduce throttle |
| A / D | Bank left / right |
| ↑ / ↓ | Climb / dive |
| Space | Brake |
| R | Reset to the next ring (adds 4 seconds) |
| C | Change camera |
| P | Pause / resume |
| M | Mute / unmute |
| 1 | Trick: barrel roll |
| 2 | Trick: loop |
| 3 | Trick: aileron roll |
| 4 | Trick: Immelmann |
| 5 | Trick: Cuban eight |

Trick keys 1 to 5 work during a race, when the plane is in the air and no other trick is active. Tricks are visual: they do not change speed, ring checks or landing.

Key bindings can also be viewed and changed from **Settings · Keybinds** in the game.

## Project files

- `index.html` — game page and interface styles
- `game.js` — module entry point
- `src/` — game logic, world rendering, planes, audio, and configuration
- `assets/vendor/three.module.js` — bundled Three.js renderer
- `assets/fonts/` — bundled interface fonts

There is no build step or package installation required. Game progress is saved in the browser on the device where you play.

## Version history

The project has no release tags yet. Each version below is one commit on `main`. The link opens the commit page, which shows the exact files for that version. The live game always runs the newest version.

| Version | Date (UTC) | Change |
| --- | --- | --- |
| [67862f2](https://github.com/karaskamel13-oss/Sky-Circuit/commit/67862f27cecb815ce8e0a73b7a1e1a8449628991) | 16 Dec 2026 12:05 | Add barrel roll and trick keys on 1-5 |
| [08e7ca1](https://github.com/karaskamel13-oss/Sky-Circuit/commit/08e7ca19c8d1a1dd2c5609c0bfeb91e4cb8800e9) | 16 Dec 2026 12:04 | Run trick keys patch on push |
| [8a995d8](https://github.com/karaskamel13-oss/Sky-Circuit/commit/8a995d87fcedfb8df5b7bb9c215ebf031623040f) | 16 Dec 2026 12:04 | Add trick keys patch script |
| [e14c28c](https://github.com/karaskamel13-oss/Sky-Circuit/commit/e14c28cb7cfba1ca1f712132c53ebd3f9948bc08) | 16 Dec 2026 11:44 | Add ZEPHYR, TIGER SHARK and STARDUST plane models |
| [cccc77d](https://github.com/karaskamel13-oss/Sky-Circuit/commit/cccc77dcd270a64015d6dc0a59b1855ccd13a6fa) | 16 Dec 2026 11:33 | Add STARDUST, TIGER SHARK and ZEPHYR planes |
| [4322638](https://github.com/karaskamel13-oss/Sky-Circuit/commit/4322638fb48dc504f10be3feb54bd7a61bea136a) | 16 Dec 2026 07:08 | Update `src/game.js` |
| [3b4edab](https://github.com/karaskamel13-oss/Sky-Circuit/commit/3b4edab5d3b7051b90d9518e81af20283a02c439) | 16 Dec 2026 07:08 | Update `src/config.js` |
| [3d75944](https://github.com/karaskamel13-oss/Sky-Circuit/commit/3d759440d213b0ca0dddfdb95440f67eb81ba75a) | 16 Dec 2026 07:08 | Update `index.html` |
| [989cf20](https://github.com/karaskamel13-oss/Sky-Circuit/commit/989cf20adfb902c254303d570e36eee84df37e5f) | 16 Dec 2026 07:08 | Update `README.md` |
| [1896da1](https://github.com/karaskamel13-oss/Sky-Circuit/commit/1896da1eb6a507282aa388f2d2a63b4ff6d66b14) | 16 Dec 2026 06:57 | Remove unused legacy font |
| [6d0e61e](https://github.com/karaskamel13-oss/Sky-Circuit/commit/6d0e61e48e90839bf7876ef0d67c66ccae3d0fc3) | 16 Dec 2026 06:54 | Add Sky Circuit project README |
| [0e4f4f5](https://github.com/karaskamel13-oss/Sky-Circuit/commit/0e4f4f56c72d05f97f2acf9b802fc7211f44504c) | 16 Dec 2026 06:38 | Improve Sky Circuit environment scenery |
| [a2e9cd5](https://github.com/karaskamel13-oss/Sky-Circuit/commit/a2e9cd511d0039d46a7d7745230ef7ecb4a1738b) | 16 Dec 2026 05:53 | Fix Sky Circuit menu and settings |
| [a1b0c42](https://github.com/karaskamel13-oss/Sky-Circuit/commit/a1b0c42502f088dcd35bbeca466fd83cfb5c3162) | 16 Dec 2026 05:32 | Add files via upload |
| [ca53b02](https://github.com/karaskamel13-oss/Sky-Circuit/commit/ca53b025360a681f61816d886730c515a4678803) | 16 Dec 2026 05:30 | Add files via upload |
| [3eef775](https://github.com/karaskamel13-oss/Sky-Circuit/commit/3eef77575faecd0d222402883297b307ef965796) | 16 Dec 2026 05:18 | Initial commit |

See all commits: [github.com/karaskamel13-oss/Sky-Circuit/commits/main](https://github.com/karaskamel13-oss/Sky-Circuit/commits/main)
