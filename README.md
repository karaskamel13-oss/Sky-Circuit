# Sky Circuit

Sky Circuit is a browser-based 3D island air-racing game. Choose a plane, race a rival through floating rings, then land on the runway to finish. Wins award trophies and unlock more levels and planes.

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

Key bindings can also be viewed and changed from **Settings · Keybinds** in the game.

## Project files

- `index.html` — game page and interface styles
- `game.js` — module entry point
- `src/` — game logic, world rendering, planes, audio, and configuration
- `assets/vendor/three.module.js` — bundled Three.js renderer
- `assets/fonts/` — bundled interface fonts

There is no build step or package installation required. Game progress is saved in the browser on the device where you play.
