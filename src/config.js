export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const wrapAngle = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
export const lerpAngle = (a, b, t) => a + wrapAngle(b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

export const GEAR = 1.55;
export const WORLD = {
  SEA_Y: 0,
  ISLAND_Y: 8,
  RUNWAY_Y: 8.05,
  GEAR,
  GROUND_Y: 8.05 + GEAR,
  MAX_ALT: 132,
  OUT_OF_BOUNDS: 1600,
};

export const RWY = {
  halfW: 18,
  zMin: -360,
  zMax: 325,
  startZ: -250,
  finishZ: -250,
  playerX: -8,
  botX: 8,
  touchdownZ: -318,
};
export const FINISH_SPEED = 10.2;

/* ------------------------------ KEYBINDS ------------------------------ */
export const ACTIONS = [
  { id: 'thrustUp', label: 'THRUST +' },
  { id: 'thrustDown', label: 'THRUST −' },
  { id: 'left', label: 'TURN LEFT' },
  { id: 'right', label: 'TURN RIGHT' },
  { id: 'climb', label: 'CLIMB' },
  { id: 'dive', label: 'DIVE' },
  { id: 'brake', label: 'BRAKE' },
  { id: 'camera', label: 'CAMERA' },
  { id: 'reset', label: 'RESET TO RING' },
  { id: 'pause', label: 'PAUSE' },
];

export const DEFAULT_KEYBINDS = {
  thrustUp: 'KeyW',
  thrustDown: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  climb: 'ArrowUp',
  dive: 'ArrowDown',
  brake: 'Space',
  camera: 'KeyC',
  reset: 'KeyR',
  pause: 'KeyP',
};

const KEY_NAMES = {
  ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
  Space: 'SPACE', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT',
  ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT',
  Enter: 'ENTER', Tab: 'TAB', Backspace: 'BKSP', CapsLock: 'CAPS',
  Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
  BracketLeft: '[', BracketRight: ']', Backslash: '\\', Minus: '-', Equal: '=', Backquote: '`',
};

export function keyLabel(code) {
  if (!code || typeof code !== 'string') return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return 'NUM ' + code.slice(6);
  return KEY_NAMES[code] || code.toUpperCase();
}

export function sanitizeKeybinds(raw) {
  const out = { ...DEFAULT_KEYBINDS };
  if (raw && typeof raw === 'object') {
    for (const a of ACTIONS) {
      const v = raw[a.id];
      if (typeof v === 'string' && v.length > 0 && v.length < 32) out[a.id] = v;
    }
  }
  return out;
}

/* ------------------------------ RIVALS ------------------------------ */
export const RIVALS = [
  {
    name: 'Milo “Goose”', short: 'GOOSE', plane: 'sparrow',
    livery: { body: '#f07a2b', accent: '#fff4df', secondary: '#17324c', trim: '#132130' },
  },
  {
    name: 'Nadia “Slipstream”', short: 'SLIPSTREAM', plane: 'comet',
    livery: { body: '#175bc4', accent: '#ffd23f', secondary: '#f3f6fb', trim: '#0b1935', metal: '#cdd6e2' },
  },
  {
    name: 'Kai “Blackout”', short: 'BLACKOUT', plane: 'comet',
    livery: { body: '#171a20', accent: '#ffb000', secondary: '#3a4250', trim: '#080b10', metal: '#7d8794' },
  },
  {
    name: 'Tessa “Tailwind”', short: 'TAILWIND', plane: 'vortex',
    livery: { body: '#12897a', accent: '#ffd23f', secondary: '#f2f6fb', trim: '#0b2a2a', metal: '#cdd6e2' },
  },
  {
    name: 'Vex “Redline”', short: 'REDLINE', plane: 'phantom',
    livery: { body: '#2b0c12', accent: '#ff2d46', secondary: '#3c1219', trim: '#0b0608', metal: '#5b5f68', glow: true },
  },
  {
    name: 'Omar “Overdrive”', short: 'OVERDRIVE', plane: 'firefly',
    livery: { body: '#6a1fd0', accent: '#c6ff3d', secondary: '#2a1b4a', trim: '#100a1c', metal: '#b9c2cc', glow: true },
  },
];
export const TUTORIAL_RIVAL = RIVALS[0];

export const RIVAL = { maxLevel: 12, step: 0.011, maxPace: 0.995 };

/* ------------------------------ PLANES ------------------------------ */
export const PLANES = [
  {
    id: 'skyhawk', name: 'SKYHAWK', short: 'SKYHAWK', role: 'TRAINER', cost: 0, accent: '#ff8a1f',
    blurb: 'Forgiving trainer with a high wing and soft landings. Slow and steady. A good place to start.',
    maxSpeed: 31, minSpeed: 18, takeoffSpeed: 19, landingMax: 23,
    accel: 4.0, brake: 14, turnRate: 0.78, maxPitch: 0.34,
    stats: { speed: 30, handling: 62, stability: 90 },
  },
  {
    id: 'sparrow', name: 'SPARROW', short: 'SPARROW', role: 'SPORT', cost: 2, accent: '#ff5a5f',
    blurb: 'Light sport plane. Quick turns and a playful stick. Likes a firm hand on the brakes.',
    maxSpeed: 39, minSpeed: 20, takeoffSpeed: 21, landingMax: 25,
    accel: 4.9, brake: 15, turnRate: 0.88, maxPitch: 0.36,
    stats: { speed: 42, handling: 82, stability: 74 },
  },
  {
    id: 'comet', name: 'COMET', short: 'COMET', role: 'JET', cost: 5, accent: '#ffd23f',
    blurb: 'First jet. Strong thrust and swept wings. It glides fast, so plan your landing early.',
    maxSpeed: 48, minSpeed: 23, takeoffSpeed: 24, landingMax: 29,
    accel: 6.0, brake: 15, turnRate: 0.84, maxPitch: 0.36,
    stats: { speed: 54, handling: 76, stability: 80 },
  },
  {
    id: 'vortex', name: 'VORTEX', short: 'VORTEX', role: 'RACER', cost: 8, accent: '#ff2e63',
    blurb: 'Low-wing racing plane built for tight turns. Very nimble, but it needs a careful landing.',
    maxSpeed: 56, minSpeed: 25, takeoffSpeed: 26, landingMax: 31,
    accel: 6.8, brake: 16, turnRate: 0.92, maxPitch: 0.37,
    stats: { speed: 62, handling: 86, stability: 70 },
  },
  {
    id: 'thunderbolt', name: 'THUNDERBOLT', short: 'THUNDERBOLT', role: 'HEAVY PROP', cost: 11, accent: '#ffc400',
    blurb: 'Big four-blade bruiser. Heavy, strong and steady. It turns slowly and needs more runway to stop.',
    maxSpeed: 53, minSpeed: 26, takeoffSpeed: 28, landingMax: 35,
    accel: 5.7, brake: 15, turnRate: 0.74, maxPitch: 0.33,
    stats: { speed: 64, handling: 66, stability: 88 },
  },
  {
    id: 'albatross', name: 'ALBATROSS', short: 'ALBATROSS', role: 'SEAPLANE', cost: 14, accent: '#1fb6a6',
    blurb: 'Twin-float seaplane. Calm, gentle and very stable. Easy to land on the runway.',
    maxSpeed: 45, minSpeed: 23, takeoffSpeed: 25, landingMax: 31,
    accel: 4.7, brake: 16, turnRate: 0.76, maxPitch: 0.34,
    stats: { speed: 50, handling: 68, stability: 94 },
  },
  {
    id: 'firefly', name: 'FIREFLY', short: 'FIREFLY', role: 'STUNT BIPLANE', cost: 18, accent: '#c6ff3d',
    blurb: 'Tiny biplane that turns on a coin. Sharp pitch control and strong brakes.',
    maxSpeed: 51, minSpeed: 23, takeoffSpeed: 24, landingMax: 29,
    accel: 7.2, brake: 18, turnRate: 0.98, maxPitch: 0.44,
    stats: { speed: 56, handling: 96, stability: 64 },
  },
  {
    id: 'titan', name: 'TITAN', short: 'TITAN', role: 'AIRLINER', cost: 24, accent: '#2f6fed',
    blurb: 'Four-engine jet airliner. Big smooth turns and lots of momentum. Start braking early.',
    maxSpeed: 60, minSpeed: 29, takeoffSpeed: 31, landingMax: 40,
    accel: 5.3, brake: 13, turnRate: 0.58, maxPitch: 0.30,
    stats: { speed: 70, handling: 46, stability: 94 },
  },
  {
    id: 'phantom', name: 'PHANTOM X', short: 'PHANTOM X', role: 'HYPER JET', cost: 30, accent: '#3fe7ff',
    blurb: 'Twin-engine delta with glowing edges. Very fast and quick to respond. Landings take focus.',
    maxSpeed: 70, minSpeed: 32, takeoffSpeed: 34, landingMax: 40,
    accel: 7.9, brake: 17, turnRate: 0.86, maxPitch: 0.36,
    stats: { speed: 82, handling: 86, stability: 74 },
  },
  {
    id: 'nova', name: 'NOVA', short: 'NOVA', role: 'STRIKE JET', cost: 38, accent: '#b26bff',
    blurb: 'Forward-swept wings and twin tails. Fast, sharp and balanced in every turn.',
    maxSpeed: 77, minSpeed: 34, takeoffSpeed: 36, landingMax: 42,
    accel: 8.5, brake: 17, turnRate: 0.90, maxPitch: 0.38,
    stats: { speed: 91, handling: 88, stability: 78 },
  },
  {
    id: 'raven', name: 'RAVEN', short: 'RAVEN', role: 'STEALTH WING', cost: 48, accent: '#24e0c8',
    blurb: 'Bat-like flying wing with no tail. Blistering top speed and a wide, smooth glide.',
    maxSpeed: 84, minSpeed: 36, takeoffSpeed: 38, landingMax: 45,
    accel: 8.2, brake: 18, turnRate: 0.82, maxPitch: 0.34,
    stats: { speed: 96, handling: 80, stability: 80 },
  },
  {
    id: 'aurora', name: 'AURORA', short: 'AURORA', role: 'CONCEPT', cost: 60, accent: '#ffd23f',
    blurb: 'Twin-boom ring-wing concept. The fastest and most balanced plane in the sky.',
    maxSpeed: 92, minSpeed: 38, takeoffSpeed: 40, landingMax: 48,
    accel: 9.0, brake: 18, turnRate: 0.88, maxPitch: 0.38,
    stats: { speed: 100, handling: 90, stability: 86 },
  },
  {
    id: 'zephyr', name: 'ZEPHYR', short: 'ZEPHYR', role: 'SOLAR GLIDER', cost: 70, accent: '#7df9ff',
    blurb: 'Long glass canopy and a glowing solar wing. Light, quiet and very smooth in the air.',
    maxSpeed: 88, minSpeed: 34, takeoffSpeed: 37, landingMax: 46,
    accel: 8.6, brake: 18, turnRate: 0.94, maxPitch: 0.40,
    stats: { speed: 94, handling: 94, stability: 82 },
  },
  {
    id: 'tiger', name: 'TIGER SHARK', short: 'TIGER', role: 'ATTACK JET', cost: 82, accent: '#ff9d00',
    blurb: 'Twin tail and black tiger stripes. Strong thrust and sharp turns for brave pilots.',
    maxSpeed: 96, minSpeed: 36, takeoffSpeed: 39, landingMax: 47,
    accel: 9.4, brake: 18, turnRate: 0.90, maxPitch: 0.38,
    stats: { speed: 102, handling: 92, stability: 80 },
  },
  {
    id: 'stardust', name: 'STARDUST', short: 'STARDUST', role: 'SPACE CONCEPT', cost: 95, accent: '#ff5cf4',
    blurb: 'Neon ring engines and a pointed nose. The fastest stunt jet on the island.',
    maxSpeed: 104, minSpeed: 38, takeoffSpeed: 41, landingMax: 49,
    accel: 9.8, brake: 19, turnRate: 0.95, maxPitch: 0.40,
    stats: { speed: 108, handling: 96, stability: 84 },
  },
];

export const getPlane = (id) => PLANES.find((p) => p.id === id) || PLANES[0];

/* ------------------------------ MAPS ------------------------------ */
const BASE_HILLS = [
  [-122, -205, 24, 11], [122, -168, 26, 12], [152, 55, 32, 14], [-125, 80, 28, 12],
  [92, 205, 26, 11], [-112, 235, 22, 10], [190, 160, 28, 12], [-150, -60, 24, 11],
  [168, -330, 30, 13], [-100, -390, 24, 10], [-160, 320, 18, 8], [185, 285, 18, 8],
];
function mapHills(seed, factor) {
  return BASE_HILLS.map(([x, z, r, h], i) => [
    Math.round(x + (((i * 7 + seed * 13) % 17) - 8)),
    Math.round(z + (((i * 5 + seed * 11) % 19) - 9)),
    Math.round(r * (0.85 + ((i * 3 + seed) % 5) * 0.07)),
    Math.round(h * factor * (0.9 + ((i + seed * 3) % 4) * 0.08)),
  ]);
}

export const MAPS = [
  {
    id: 'dawn', name: 'DAWN ISLE', tag: 'SOFT MORNING LIGHT',
    poly: [
      [-175, -470], [-140, -515], [-40, -510], [60, -480], [180, -475], [245, -395], [258, -240],
      [252, -60], [246, 110], [252, 250], [222, 360], [150, 430], [35, 455], [-70, 430],
      [-140, 360], [-175, 230], [-185, 60], [-180, -140], [-188, -310],
    ],
    hills: BASE_HILLS,
    grass: '#5f9c5b', hill: '#4a8650', hill2: '#3f7748', side: '#b99a72', beach: '#e3c893', pad: '#8f8a78',
    sky: { top: '#0a2a62', mid: '#3f7fc9', low: '#9cc9ef', horizon: '#ffd9b0', sun: '#fff1c9' },
    sea: { deep: '#06466f', shallow: '#1ba7b8', foam: '#e8fbff', horizon: '#ffd9b0' },
    fog: { color: '#c7d8e6', near: 700, far: 3200 },
    sunDir: [-0.35, 0.28, 0.9], sunColor: '#fff0d4', sunInt: 2.7,
    hemiSky: '#d6ecff', hemiGround: '#2f6f7d', hemiInt: 1.15,
    cloud: '#ffffff',
  },
  {
    id: 'noon', name: 'SUNNY ATOLL', tag: 'BRIGHT BLUE NOON',
    poly: [
      [-165, -480], [-110, -520], [-20, -512], [70, -500], [150, -470], [215, -410], [240, -320],
      [262, -210], [270, -70], [262, 90], [268, 220], [235, 340], [175, 430], [80, 470],
      [-20, 468], [-110, 440], [-160, 360], [-180, 250], [-190, 110], [-182, -60], [-176, -200], [-180, -360],
    ],
    hills: mapHills(1, 0.85),
    grass: '#67b35a', hill: '#3f8a45', hill2: '#347a3e', side: '#c2a179', beach: '#f0dba6', pad: '#95907e',
    sky: { top: '#0b4fb0', mid: '#3d8fe0', low: '#a8d6f5', horizon: '#dff2ff', sun: '#ffffff' },
    sea: { deep: '#065a8c', shallow: '#22c3cf', foam: '#f2feff', horizon: '#dff2ff' },
    fog: { color: '#cfe6f5', near: 800, far: 3600 },
    sunDir: [-0.2, 0.62, 0.55], sunColor: '#fffbe8', sunInt: 3.0,
    hemiSky: '#e6f4ff', hemiGround: '#2f7f8d', hemiInt: 1.25,
    cloud: '#ffffff',
  },
  {
    id: 'sunset', name: 'EMBER KEY', tag: 'RED SUNSET',
    poly: [
      [-150, -490], [-60, -520], [40, -505], [130, -480], [205, -430], [250, -350], [248, -230],
      [236, -100], [252, 20], [260, 150], [238, 280], [190, 380], [110, 448], [10, 462],
      [-90, 440], [-150, 370], [-172, 270], [-168, 140], [-190, 20], [-178, -130], [-190, -280], [-170, -400],
    ],
    hills: mapHills(2, 1.1),
    grass: '#8c8f4a', hill: '#7f5a3c', hill2: '#6a4832', side: '#a86f4e', beach: '#e0b07a', pad: '#8a7a6c',
    sky: { top: '#2a1a5e', mid: '#b8457a', low: '#ff9a52', horizon: '#ffd27a', sun: '#fff0b0' },
    sea: { deep: '#2a2350', shallow: '#b0506a', foam: '#ffe0c0', horizon: '#ffb46a' },
    fog: { color: '#e8a98a', near: 600, far: 2800 },
    sunDir: [-0.78, 0.2, 0.48], sunColor: '#ffb070', sunInt: 2.5,
    hemiSky: '#ffd0b0', hemiGround: '#5a3a5a', hemiInt: 1.0,
    cloud: '#ffd9c2',
  },
  {
    id: 'night', name: 'MIDNIGHT REEF', tag: 'MOONLIT DARK',
    poly: [
      [-180, -460], [-120, -505], [-20, -500], [70, -490], [160, -500], [230, -430], [240, -320],
      [250, -180], [235, -60], [255, 60], [268, 190], [230, 320], [160, 420], [60, 460],
      [-40, 450], [-120, 420], [-170, 340], [-180, 230], [-170, 110], [-186, -20], [-176, -160], [-184, -300],
    ],
    hills: mapHills(3, 0.8),
    grass: '#2f4f5a', hill: '#27414e', hill2: '#1f3542', side: '#4a4a5a', beach: '#8a8a96', pad: '#6a6f78',
    sky: { top: '#03081c', mid: '#0a1a44', low: '#1b3a6a', horizon: '#3a5a8a', sun: '#dfe9ff' },
    sea: { deep: '#041a34', shallow: '#0d3a5e', foam: '#bcd8f0', horizon: '#2a4a7a' },
    fog: { color: '#16264a', near: 500, far: 2600 },
    sunDir: [-0.4, 0.55, 0.5], sunColor: '#bcd4ff', sunInt: 1.5,
    hemiSky: '#7f9bd6', hemiGround: '#1a2a44', hemiInt: 0.9,
    cloud: '#6a7aa0',
  },
  {
    id: 'golden', name: 'GOLDEN CAY', tag: 'WARM GOLDEN HOUR',
    poly: [
      [-170, -475], [-100, -515], [0, -505], [100, -495], [185, -465], [240, -390], [255, -270],
      [240, -140], [250, 0], [258, 140], [230, 270], [175, 380], [95, 445], [-10, 462],
      [-105, 435], [-155, 350], [-172, 240], [-180, 110], [-170, -30], [-186, -180], [-174, -330],
    ],
    hills: mapHills(4, 0.95),
    grass: '#b99b3a', hill: '#a8802f', hill2: '#8f6a26', side: '#c08a4a', beach: '#f5df9a', pad: '#a3916a',
    sky: { top: '#123a7a', mid: '#4f86c8', low: '#ffd38a', horizon: '#ffe9b0', sun: '#fff3c0' },
    sea: { deep: '#0a4a6e', shallow: '#2fb0a0', foam: '#fff6d0', horizon: '#ffe4a8' },
    fog: { color: '#f0dbb0', near: 700, far: 3200 },
    sunDir: [0.55, 0.22, 0.6], sunColor: '#ffd890', sunInt: 2.6,
    hemiSky: '#ffeccb', hemiGround: '#6a6a3a', hemiInt: 1.1,
    cloud: '#fff2d8',
  },
];

/* ------------------------------ LEVELS ------------------------------ */
export const STYLE_INFO = {
  loop: { name: 'ISLAND LOOP', rx: 1.0, rz: 1.0 },
  high: { name: 'CLIMB HIGH', rx: 0.95, rz: 1.02 },
  dive: { name: 'STEEP DIVE', rx: 1.04, rz: 0.95 },
  slalom: { name: 'SIDE SLALOM', rx: 0.99, rz: 1.0 },
  coast: { name: 'COAST RUN', rx: 1.08, rz: 0.9 },
};

const ORDINAL_NAMES = [
  'FIRST', 'SECOND', 'THIRD', 'FOURTH', 'FIFTH', 'SIXTH', 'SEVENTH', 'EIGHTH',
  'NINTH', 'TENTH', 'ELEVENTH', 'TWELFTH', 'THIRTEENTH', 'FOURTEENTH', 'FIFTEENTH', 'SIXTEENTH',
  'SEVENTEENTH', 'EIGHTEENTH', 'NINETEENTH', 'TWENTIETH', 'TWENTY-FIRST', 'TWENTY-SECOND', 'TWENTY-THIRD', 'TWENTY-FOURTH',
];
const STYLES = ['loop', 'high', 'dive', 'slalom', 'coast'];

export const LEVELS = ORDINAL_NAMES.map((name, i) => ({
  index: i,
  id: name.toLowerCase(),
  name,
  style: STYLES[(i + Math.floor(i / 5)) % STYLES.length],
  mapIndex: i % MAPS.length,
  rings: 9 + Math.floor((i * 6) / 23),
  trophy: 1 + Math.floor(i / 2),
  basePace: 0.84 + (0.14 * i) / 23,
  rival: RIVALS[i % RIVALS.length],
}));

export const getLevel = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
export const levelUnlocked = (save, index) => index <= 0 || Number.isFinite(save.bestTimes[LEVELS[index - 1].id]);

export function rivalPace(levelId, level) {
  const lvl = getLevel(levelId);
  return Math.min(RIVAL.maxPace, lvl.basePace + RIVAL.step * (Math.max(1, level) - 1));
}

export function insidePolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1];
    const xj = poly[j][0], zj = poly[j][1];
    const hit = (zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi;
    if (hit) inside = !inside;
  }
  return inside;
}

export const APPROACH = [
  [0, 15.5, -476],
  [0, 14.2, -432],
  [0, 12.9, -392],
  [0, 11.9, -362],
  [0, 10.6, -338],
  [0, WORLD.GROUND_Y, RWY.touchdownZ],
];

/* ------------------------------ COURSES ------------------------------ */
export function makeGates(points) {
  const gates = points.map((g, i) => {
    const [x, y, z, radius] = g;
    const prev = i === 0 ? [0, RWY.startZ + 30] : [points[i - 1][0], points[i - 1][2]];
    const next = i === points.length - 1 ? [x, z] : [points[i + 1][0], points[i + 1][2]];
    let nx = next[0] - prev[0];
    let nz = next[1] - prev[1];
    const len = Math.hypot(nx, nz) || 1;
    nx /= len;
    nz /= len;
    return { index: i, x, y, z, radius, nx, nz };
  });
  const last = gates[gates.length - 1];
  const dLand = Math.max(80, Math.hypot(last.x, last.z - RWY.finishZ));
  return { gates, gateCount: gates.length, dLand };
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TUTORIAL_COURSE = makeGates([
  [0, 24, 60, 18],
  [-175, 32, 150, 18],
  [-235, 30, -190, 18],
  [-60, 24, -520, 18],
]);

export function buildCourse(index) {
  const i = clamp(Math.floor(index) || 0, 0, LEVELS.length - 1);
  const lvl = LEVELS[i];
  const style = lvl.style;
  const info = STYLE_INFO[style];
  const rnd = mulberry32(9137 + i * 7919);
  const count = lvl.rings;
  const cx = -(184 + rnd() * 26);
  const cz = -20 + (rnd() - 0.5) * 30;
  const rx = (330 + rnd() * 38) * info.rx;
  const rz = (545 + rnd() * 34) * info.rz;
  const aStart = 1.0 + rnd() * 0.2;
  const aEnd = 4.95 + rnd() * 0.14;
  const phase = rnd() * Math.PI * 2;
  const leadZ = Math.round(60 + rnd() * 90);
  const pts = [[0, Math.round((32 + rnd() * 3) * 10) / 10, leadZ, 18]];
  const loopN = count - 1;
  for (let k = 0; k < loopN; k++) {
    const t = loopN <= 1 ? 0.5 : k / (loopN - 1);
    const a = aStart + (aEnd - aStart) * t;
    const rf = style === 'slalom' ? 1 + (k % 2 === 0 ? 0.1 : -0.09) : 1;
    const x = cx + rx * rf * Math.cos(a);
    const z = cz + rz * rf * Math.sin(a);
    let y;
    if (style === 'high') {
      y = 28 + 70 * Math.pow(Math.sin(Math.PI * (0.08 + 0.84 * t)), 1.6) + 8 * Math.sin(Math.PI * t);
    } else if (style === 'dive') {
      y = 28 + 74 * Math.pow(1 - t, 1.25) + 5 * Math.sin(t * Math.PI * 3 + phase) * (1 - t * 0.6);
    } else if (style === 'slalom') {
      y = 32 + 16 * t + 9 * Math.sin(t * Math.PI * 3 + phase);
    } else if (style === 'coast') {
      y = 28 + 8 * Math.sin(Math.PI * t) + 3 * Math.sin(t * Math.PI * 4 + phase);
    } else {
      y = 34 + 20 * t + 10 * Math.sin(t * Math.PI * 2 + phase);
    }
    y = clamp(y, 24, 110);
    if (k === loopN - 1) y = Math.min(y, 29);
    pts.push([Math.round(x * 10) / 10, Math.round(y * 10) / 10, Math.round(z * 10) / 10, 17]);
  }
  const course = makeGates(pts);
  course.level = i;
  course.style = style;
  course.styleName = info.name;
  course.mapIndex = lvl.mapIndex;
  return course;
}

/* ------------------------------ SAVE ------------------------------ */
export const SAVE_KEY = 'sky-circuit-save-v1';
export const CAMERA_MODES = ['chase', 'overhead', 'side'];
export const DEFAULT_SAVE = {
  trophies: 0,
  wins: 0,
  rivalLevel: 1,
  selectedPlane: 'skyhawk',
  difficulty: 'first',
  cameraMode: 'chase',
  muted: false,
  bestTimes: {},
  keybinds: { ...DEFAULT_KEYBINDS },
};

export function unlockedPlanes(trophies) {
  return PLANES.filter((p) => p.cost <= trophies);
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, bestTimes: {}, keybinds: { ...DEFAULT_KEYBINDS } };
    const s = JSON.parse(raw);
    const out = { ...DEFAULT_SAVE, bestTimes: {}, keybinds: { ...DEFAULT_KEYBINDS } };
    if (Number.isFinite(s.trophies)) out.trophies = Math.max(0, Math.floor(s.trophies));
    if (Number.isFinite(s.wins)) out.wins = Math.max(0, Math.floor(s.wins));
    if (Number.isFinite(s.rivalLevel)) out.rivalLevel = clamp(Math.floor(s.rivalLevel), 1, RIVAL.maxLevel);
    if (CAMERA_MODES.includes(s.cameraMode)) out.cameraMode = s.cameraMode;
    out.muted = !!s.muted;
    out.keybinds = sanitizeKeybinds(s.keybinds);
    if (s.bestTimes && typeof s.bestTimes === 'object') {
      for (const lvl of LEVELS) {
        const t = s.bestTimes[lvl.id];
        if (Number.isFinite(t) && t > 0) out.bestTimes[lvl.id] = t;
      }
    }
    if (typeof s.difficulty === 'string' && LEVELS.some((l) => l.id === s.difficulty)) {
      const idx = LEVELS.findIndex((l) => l.id === s.difficulty);
      out.difficulty = levelUnlocked(out, idx) ? s.difficulty : 'first';
    }
    const unlocked = unlockedPlanes(out.trophies);
    if (s.selectedPlane && unlocked.some((p) => p.id === s.selectedPlane)) {
      out.selectedPlane = s.selectedPlane;
    } else {
      out.selectedPlane = unlocked[unlocked.length - 1].id;
    }
    return out;
  } catch (err) {
    return { ...DEFAULT_SAVE, bestTimes: {}, keybinds: { ...DEFAULT_KEYBINDS } };
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch (err) {
    /* storage may be unavailable */
  }
}

export function formatTime(sec) {
  if (sec == null || !Number.isFinite(sec)) return '-:--.-';
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const r = s - m * 60;
  const whole = Math.floor(r);
  const tenth = Math.floor((r - whole) * 10);
  return `${m}:${String(whole).padStart(2, '0')}.${tenth}`;
}
