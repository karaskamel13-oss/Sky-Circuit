import * as THREE from 'three';
import {
  clamp, lerp, wrapAngle, lerpAngle, smoothstep, damp,
  WORLD, RWY, FINISH_SPEED, LEVELS, RIVAL, PLANES, APPROACH, MAPS, TUTORIAL_COURSE, TUTORIAL_RIVAL, STYLE_INFO,
  getPlane, getLevel, insidePolygon, rivalPace, unlockedPlanes, levelUnlocked, buildCourse,
  loadSave, writeSave, formatTime, CAMERA_MODES, DEFAULT_SAVE, ACTIONS, DEFAULT_KEYBINDS, keyLabel,
} from './config.js';
import { SoundSystem } from './audio.js';
import { buildPlane, updatePlaneRig, disposeRig } from './planes.js';
import { buildRaceWorld, buildShowcase } from './world.js';

const $ = (id) => document.getElementById(id);
// Optional previews bypass unlock gates without changing trophies or race progress.
const previewParams = new URLSearchParams(window.location.search);
const allLevelsPreview = previewParams.get('unlockAll') === '1';
const allPlanesPreview = allLevelsPreview || previewParams.get('planes') === 'all';

/* ------------------------------ SETUP ------------------------------ */
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

let save = loadSave();
const audio = new SoundSystem(save.muted);

const raceWorld = buildRaceWorld();
const scene = raceWorld.scene;
const raceCam = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.5, 9000);
const showcase = buildShowcase();
const showCam = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 6000);
const clock = new THREE.Clock();

let state = 'menu';
let menuPlaneId = save.selectedPlane;
let showcaseRig = null;
let playerRig = null;
let botRig = null;
let rivalTag = null;

const race = {
  difficulty: save.difficulty,
  level: getLevel(save.difficulty),
  tutorial: false,
  spec: getPlane(save.selectedPlane),
  planeId: save.selectedPlane,
  time: 0, raceTime: 0, countdown: 0, goTimer: 0, finishTimer: 0,
  rivalLevel: 1, pace: 0.7,
  outcome: null, gateMissed: false, outTimer: 0, lockToast: 0,
  camMode: save.cameraMode, orbit: 0, countdownShown: null, resumeState: 'racing',
  gates: [], gateCount: 0, dLand: 1, map: MAPS[0], course: null, trick: null,
};
const TUTORIAL_LEVEL = {
  index: -1, id: 'tutorial', name: 'TUTORIAL', style: 'loop', styleName: 'TUTORIAL FLIGHT',
  mapIndex: 0, rings: TUTORIAL_COURSE.gateCount, trophy: 0, rival: TUTORIAL_RIVAL,
};

let player = null;
let bot = null;
let settingsOpen = false;
let rebinding = null;

const COURSE_M = 1900;

/* ------------------------------ GATES ------------------------------ */
const gateObjs = [];
const NEXT_COL = new THREE.Color(0xffb21f), NEXT_EM = new THREE.Color(0xff7a10);
const FUT_COL = new THREE.Color(0x37c6f0), FUT_EM = new THREE.Color(0x1c8fc0);
const PASS_COL = new THREE.Color(0x30506a), PASS_EM = new THREE.Color(0x0a1c2c);

function makeTextSprite(text, opts = {}) {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const c = cv.getContext('2d');
  if (opts.box) {
    c.fillStyle = 'rgba(6,20,38,0.84)';
    c.fillRect(8, 26, 240, 76);
    c.strokeStyle = opts.box;
    c.lineWidth = 5;
    c.strokeRect(8, 26, 240, 76);
  }
  c.font = `900 ${opts.size || 82}px "Barlow Condensed", Arial, sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 12;
  c.strokeStyle = 'rgba(4,12,24,0.88)';
  c.strokeText(text, 128, 66);
  c.fillStyle = opts.color || '#ffffff';
  c.fillText(text, 128, 66);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: !opts.alwaysOnTop }));
  sp.renderOrder = opts.alwaysOnTop ? 8 : 0;
  return sp;
}

function clearGates() {
  while (gateObjs.length) {
    const o = gateObjs.pop();
    scene.remove(o.group);
    o.group.traverse((c) => {
      if (c.isMesh) {
        if (c.geometry) c.geometry.dispose();
        const mats = Array.isArray(c.material) ? c.material : [c.material];
        for (const m of mats) { if (m && m.dispose) m.dispose(); }
      } else if (c.isSprite) {
        if (c.material.map) c.material.map.dispose();
        c.material.dispose();
      }
    });
  }
}

function buildGates(gates) {
  gates.forEach((g, i) => {
    const group = new THREE.Group();
    group.position.set(g.x, g.y, g.z);
    group.rotation.y = Math.atan2(g.nx, g.nz);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x37c6f0, emissive: 0x1c8fc0, emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(g.radius - 0.7, 0.82, 10, 44), ringMat);
    ring.castShadow = false;
    group.add(ring);

    const glowMat = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(g.radius - 1.75, 0.18, 8, 44), glowMat);
    group.add(ring2);

    const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffb21f, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 130, 8, 1, true), beaconMat);
    beacon.position.y = -65;
    group.add(beacon);

    const label = makeTextSprite(String(i + 1), { size: 88, color: '#ffffff' });
    label.scale.set(11, 5.5, 1);
    label.position.y = g.radius + 3.4;
    group.add(label);

    scene.add(group);
    gateObjs.push({ group, ring, ringMat, ring2, glowMat, beacon, beaconMat });
  });
}

function updateGates(t) {
  const cur = player ? player.gate : 0;
  gateObjs.forEach((o, i) => {
    if (i < cur) {
      o.ringMat.color.copy(PASS_COL);
      o.ringMat.emissive.copy(PASS_EM);
      o.ringMat.emissiveIntensity = 0.25;
      o.ring2.visible = false;
      o.beacon.visible = false;
      o.group.scale.setScalar(1);
    } else if (i === cur) {
      o.ringMat.color.copy(NEXT_COL);
      o.ringMat.emissive.copy(NEXT_EM);
      o.ringMat.emissiveIntensity = 1.15 + Math.sin(t * 5) * 0.35;
      o.glowMat.color.setHex(0xffe6a8);
      o.glowMat.opacity = 0.55;
      o.ring2.visible = true;
      o.beacon.visible = true;
      o.beaconMat.opacity = 0.2 + Math.sin(t * 3) * 0.08;
      o.group.scale.setScalar(1 + Math.sin(t * 5) * 0.018);
    } else {
      o.ringMat.color.copy(FUT_COL);
      o.ringMat.emissive.copy(FUT_EM);
      o.ringMat.emissiveIntensity = 0.6;
      o.glowMat.color.setHex(0x9fe8ff);
      o.glowMat.opacity = 0.32;
      o.ring2.visible = true;
      o.beacon.visible = false;
      o.group.scale.setScalar(1);
    }
  });
}

/* ----------------------------- PARTICLES ----------------------------- */
const particleGeo = new THREE.SphereGeometry(0.35, 6, 5);
const particles = [];
function spawnBurst(x, y, z, color, count, speed, size = 1, life = 0.7, gravity = -9, additive = true) {
  for (let i = 0; i < count; i++) {
    let p = particles.find((q) => !q.alive);
    if (!p) {
      if (particles.length >= 160) return;
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);
      p = { mesh, mat, vel: new THREE.Vector3(), life: 0, maxLife: 1, grav: 0, alive: false };
      particles.push(p);
    }
    p.mat.color.set(color);
    p.mat.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    p.mat.needsUpdate = true;
    p.mesh.position.set(x, y, z);
    p.mesh.scale.setScalar(size * (0.6 + Math.random() * 0.9));
    const a = Math.random() * Math.PI * 2;
    const el = Math.random() * Math.PI - Math.PI / 2;
    const sp = speed * (0.4 + Math.random() * 0.8);
    p.vel.set(Math.cos(a) * Math.cos(el) * sp, Math.sin(el) * sp + speed * 0.25, Math.sin(a) * Math.cos(el) * sp);
    p.life = p.maxLife = life * (0.7 + Math.random() * 0.6);
    p.grav = gravity;
    p.alive = true;
    p.mesh.visible = true;
    p.mat.opacity = 1;
  }
}
function clearParticles() {
  for (const p of particles) { p.alive = false; p.mesh.visible = false; }
}
function updateParticles(dt) {
  updateDebris(dt);
  for (const p of particles) {
    if (!p.alive) continue;
    p.life -= dt;
    if (p.life <= 0) { p.alive = false; p.mesh.visible = false; continue; }
    p.vel.y += p.grav * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    const k = p.life / p.maxLife;
    p.mat.opacity = Math.min(1, k * 1.2);
    p.mesh.scale.multiplyScalar(Math.max(0.2, 1 - dt * 0.9));
  }
}

/* ------------------------------ INPUT ------------------------------ */
const keys = Object.create(null);
const touch = { climb: false, dive: false, left: false, right: false, thrust: false, slow: false, brake: false };

function actionPressed(action) {
  const code = save.keybinds[action];
  return !!(code && keys[code]);
}

function readInput() {
  const left = actionPressed('left') || !!touch.left;
  const right = actionPressed('right') || !!touch.right;
  return {
    thrustUp: actionPressed('thrustUp') || !!touch.thrust,
    thrustDown: actionPressed('thrustDown') || !!touch.slow,
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    climb: actionPressed('climb') || !!touch.climb,
    dive: actionPressed('dive') || !!touch.dive,
    brake: actionPressed('brake') || !!touch.brake,
  };
}

/* ------------------------------ HUD HELPERS ------------------------------ */
let toastTimer = null;
function showToast(text, ms = 2200, warn = true) {
  const el = $('toast');
  el.textContent = text;
  el.classList.remove('is-hidden');
  el.style.background = warn ? 'rgba(255,80,85,0.94)' : 'rgba(8,36,60,0.92)';
  el.style.color = warn ? '#fff' : '#bdefff';
  el.style.border = warn ? 'none' : '1px solid rgba(84,215,255,0.55)';
  clearTimeout(toastTimer);
  if (ms > 0) {
    toastTimer = setTimeout(() => {
      if (state === 'racing') el.classList.add('is-hidden');
    }, ms);
  }
}
function hideToast() {
  clearTimeout(toastTimer);
  $('toast').classList.add('is-hidden');
}

const countdownEl = $('countdown');
function showCountdown(text, go) {
  countdownEl.textContent = text;
  countdownEl.classList.toggle('go', !!go);
  countdownEl.classList.remove('is-hidden');
  countdownEl.style.animation = 'none';
  void countdownEl.offsetWidth;
  countdownEl.style.animation = '';
}
function hideCountdown() {
  countdownEl.classList.add('is-hidden');
}

function setState(s) {
  state = s;
  $('menu').classList.toggle('is-hidden', s !== 'menu');
  $('hud').classList.toggle('is-hidden', s === 'menu');
  $('pause-modal').classList.toggle('is-hidden', s !== 'paused');
  $('result-modal').classList.toggle('is-hidden', s !== 'result');
  if (s === 'menu' || s === 'paused' || s === 'result') {
    $('gate-marker').classList.add('is-hidden');
  }
  if (s === 'menu') {
    hideCountdown();
    hideToast();
  }
}

/* ------------------------------ CAMERA ------------------------------ */
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
const camDesiredPos = new THREE.Vector3();
const camDesiredLook = new THREE.Vector3();
let camSnap = true;

function forwardVec(h) {
  return { x: -Math.sin(h), z: Math.cos(h) };
}

function computeCamera(mode, p, outPos, outLook) {
  const f = forwardVec(p.h);
  if (mode === 'overhead') {
    outPos.set(p.x - f.x * 10, Math.max(p.y + 46, WORLD.GROUND_Y + 46), p.z - f.z * 10);
    outLook.set(p.x + f.x * 8, p.y - 2, p.z + f.z * 8);
  } else if (mode === 'side') {
    const rx = -f.z, rz = f.x;
    outPos.set(p.x + rx * 30 - f.x * 8, p.y + 7, p.z + rz * 30 - f.z * 8);
    outLook.set(p.x + f.x * 4, p.y + 0.5, p.z + f.z * 4);
  } else {
    outPos.set(p.x - f.x * 27, p.y + 9.5, p.z - f.z * 27);
    outLook.set(p.x + f.x * 16, p.y + 1.8, p.z + f.z * 16);
  }
}

function snapCamera() {
  camSnap = true;
}

function updateCamera(dt) {
  const p = player;
  if (state === 'finishing' || state === 'result') {
    race.orbit += dt * 0.42;
    const r = 30;
    camDesiredPos.set(p.x + Math.sin(race.orbit) * r, p.y + 9, p.z + Math.cos(race.orbit) * r);
    camDesiredLook.set(p.x, p.y + 0.5, p.z);
    const k = 1 - Math.exp(-2.4 * dt);
    camPos.lerp(camDesiredPos, k);
    camLook.lerp(camDesiredLook, k);
    raceCam.fov = damp(raceCam.fov, 56, 3, dt);
  } else {
    computeCamera(race.camMode, p, camDesiredPos, camDesiredLook);
    camDesiredPos.y = Math.max(camDesiredPos.y, WORLD.RUNWAY_Y + 2.4);
    const k = camSnap ? 1 : 1 - Math.exp(-5.0 * dt);
    camPos.lerp(camDesiredPos, k);
    camLook.lerp(camDesiredLook, k);
    const sp = race.spec;
    const spd = clamp((p.speed - sp.minSpeed) / Math.max(1, sp.maxSpeed - sp.minSpeed), 0, 1);
    const wantFov = race.camMode === 'overhead' ? 58 : race.camMode === 'side' ? 52 : 62 + spd * 5;
    raceCam.fov = camSnap ? wantFov : damp(raceCam.fov, wantFov, 4, dt);
    camSnap = false;
  }
  raceCam.position.copy(camPos);
  raceCam.lookAt(camLook);
  raceCam.updateProjectionMatrix();
}

function layoutShowcaseCamera() {
  const w = window.innerWidth, h = window.innerHeight;
  showCam.aspect = w / h;
  showCam.fov = 34;
  if (w > 900) {
    showCam.setViewOffset(w, h, -w * 0.17, -h * 0.05, w, h);
    showCam.position.set(13, 6.4, 19.5);
  } else {
    showCam.setViewOffset(w, h, 0, h * 0.13, w, h);
    showCam.position.set(12, 6.8, 21);
  }
  showCam.lookAt(0, 3.4, 0);
  showCam.updateProjectionMatrix();
}

function cycleCamera() {
  const i = CAMERA_MODES.indexOf(race.camMode);
  race.camMode = CAMERA_MODES[(i + 1) % CAMERA_MODES.length];
  save.cameraMode = race.camMode;
  writeSave(save);
  $('cam-label').textContent = race.camMode.toUpperCase();
  audio.click();
}

/* ------------------------------ GAME FLOW ------------------------------ */
function createPlayer() {
  return {
    x: RWY.playerX, y: WORLD.GROUND_Y, z: RWY.startZ, h: 0,
    speed: 0, throttle: 0, pitch: 0, bank: 0, vy: 0,
    mode: 'ground', gate: 0, prevAlong: null,
    finished: false, finishTime: null, crashed: false, crashReason: '', landed: false,
  };
}

function buildBotPath(gates) {
  const bx = RWY.botX, gy = WORLD.GROUND_Y;
  const g0 = gates[0];
  const takePts = [
    new THREE.Vector3(bx, gy, RWY.startZ),
    new THREE.Vector3(bx, gy, -216),
    new THREE.Vector3(bx - 1, gy + 2.0, -190),
  ];
  for (const f of [0.35, 0.65, 0.88]) {
    takePts.push(new THREE.Vector3(
      lerp(bx - 1, g0.x, f),
      lerp(gy + 2.0, g0.y, Math.pow(f, 0.8)),
      lerp(-190, g0.z, f),
    ));
  }
  takePts.push(new THREE.Vector3(g0.x, g0.y, g0.z));
  const flyPts = gates.map((g) => new THREE.Vector3(g.x, g.y, g.z));
  APPROACH.forEach((a) => flyPts.push(new THREE.Vector3(a[0], a[1], a[2])));
  const takeCurve = new THREE.CatmullRomCurve3(takePts, false, 'centripetal', 0.5);
  const flyCurve = new THREE.CatmullRomCurve3(flyPts, false, 'centripetal', 0.5);
  const takeLen = takeCurve.getLength();
  const flyLen = flyCurve.getLength();
  const N = 700;
  const samples = [];
  for (let i = 0; i <= N; i++) samples.push(flyCurve.getPointAt(i / N));
  const uGate = [];
  let from = 0;
  for (let gi = 0; gi < gates.length; gi++) {
    let bestU = from, bestD = Infinity;
    for (let i = Math.floor(from * N); i <= N; i++) {
      const p = samples[i];
      const dd = (p.x - gates[gi].x) ** 2 + (p.y - gates[gi].y) ** 2 + (p.z - gates[gi].z) ** 2;
      if (dd < bestD) { bestD = dd; bestU = i / N; }
    }
    uGate.push(bestU);
    from = bestU;
  }
  return { takeCurve, flyCurve, takeLen, flyLen, uGate, landingStartU: uGate[gates.length - 1] };
}

function createBot() {
  const bx = RWY.botX, gy = WORLD.GROUND_Y;
  const path = buildBotPath(race.gates);
  return {
    mode: 'takeoff', u: 0, speed: 0, x: bx, y: gy, z: RWY.startZ, h: 0, pitch: 0, bank: 0,
    finished: false, finishTime: null, gateCount: 0, progress: 0, rollBrake: 0, path,
  };
}

function startRace() {
  const planeId = state === 'menu' ? menuPlaneId : (race.planeId || menuPlaneId);
  const spec = getPlane(planeId);
  if (!allPlanesPreview && save.trophies < spec.cost) {
    audio.locked();
    return;
  }
  const tutorial = !!race.tutorial;
  const level = tutorial ? TUTORIAL_LEVEL : getLevel(race.difficulty);
  const course = tutorial ? TUTORIAL_COURSE : buildCourse(level.index);
  save.selectedPlane = planeId;
  if (!tutorial) save.difficulty = level.id;
  writeSave(save);

  race.tutorial = tutorial;
  race.level = level;
  race.course = course;
  race.gates = course.gates;
  race.gateCount = course.gateCount;
  race.dLand = course.dLand;
  race.map = MAPS[course.mapIndex || 0];
  race.spec = spec;
  race.planeId = planeId;
  race.rivalLevel = tutorial ? 1 : save.rivalLevel;
  race.pace = tutorial ? 0.6 : rivalPace(level.id, save.rivalLevel);
  race.raceTime = 0;
  race.countdown = 3.0;
  race.countdownShown = null;
  race.goTimer = 0;
  race.finishTimer = 0;
  race.outcome = null;
  race.gateMissed = false;
  race.outTimer = 0;
  race.lockToast = 0;
  race.trick = null;
  race.orbit = 1.2;
  race.camMode = save.cameraMode;
  camSnap = true;

  raceWorld.setMap(race.map);
  clearGates();
  buildGates(race.gates);

  if (playerRig) { scene.remove(playerRig.group); disposeRig(playerRig); }
  playerRig = buildPlane(planeId);
  scene.add(playerRig.group);

  if (botRig) { scene.remove(botRig.group); disposeRig(botRig); }
  const rival = level.rival;
  botRig = buildPlane(rival.plane, rival.livery);
  scene.add(botRig.group);

  if (!rivalTag) {
    rivalTag = makeTextSprite('RIVAL', { box: '#54d7ff', color: '#e6f8ff', size: 58, alwaysOnTop: true });
    rivalTag.scale.set(5.6, 2.8, 1);
    scene.add(rivalTag);
  }
  rivalTag.visible = true;

  player = createPlayer();
  bot = createBot();
  clearParticles();
  clearDebris();
  $('confetti').innerHTML = '';
  hideToast();
  hideCountdown();

  $('hud-class').textContent = tutorial ? 'TUTORIAL' : level.name;
  $('hud-rival-name').textContent = rival.short;
  $('hud-rival-lv').textContent = tutorial ? 'COACH' : `LV ${race.rivalLevel}`;
  $('cam-label').textContent = race.camMode.toUpperCase();

  audio.init();
  audio.resume();
  audio.startEngine();
  setState('countdown');

  applyRig(playerRig, player);
  applyRig(botRig, bot);
  updateCamera(0.016);
  updateGates(race.time);
  updateHud(race.time);
}

function enterMenu(silent = false) {
  race.tutorial = false;
  closeSettings(true);
  audio.stopEngine();
  setState('menu');
  menuPlaneId = save.selectedPlane;
  setShowcasePlane(menuPlaneId);
  renderMenu();
  layoutShowcaseCamera();
  if (!silent) audio.click();
}

function togglePause() {
  if (state === 'racing' || state === 'countdown') {
    race.resumeState = state;
    setState('paused');
    audio.click();
  } else if (state === 'paused') {
    setState(race.resumeState || 'racing');
    audio.click();
  }
}

function toggleMute() {
  save.muted = !save.muted;
  audio.setMuted(save.muted);
  writeSave(save);
  updateMuteIcon();
  audio.click();
}
function updateMuteIcon() {
  const btn = $('btn-mute');
  if (btn && btn.firstChild) btn.firstChild.nodeValue = save.muted ? '🔇' : '🔊';
}

function startTutorial() {
  audio.init();
  audio.resume();
  race.tutorial = true;
  if (!allPlanesPreview && save.trophies < getPlane(menuPlaneId).cost) menuPlaneId = 'skyhawk';
  startRace();
}

function tryStart() {
  if (state === 'menu' || state === 'result') {
    closeSettings(true);
    if (state === 'result') {
      const o = race.outcome;
      menuPlaneId = race.planeId;
      if (o && !o.tutorial && o.win && o.nextLevel) race.difficulty = o.nextLevel;
      save.difficulty = race.difficulty;
    } else {
      race.tutorial = false;
    }
    const id = state === 'menu' ? menuPlaneId : race.planeId;
    const spec = getPlane(id);
    if (!allPlanesPreview && save.trophies < spec.cost) {
      audio.locked();
      return;
    }
    startRace();
  }
}

/* ------------------------------ PLAYER PHYSICS ------------------------------ */
const debris = [];
const explosionFlashes = [];
function spawnDebrisBurst() {
  if (!playerRig) return;
  playerRig.group.updateWorldMatrix(true, true);
  const parts = [];
  playerRig.group.traverse((c) => { if (c.isMesh && c.geometry) parts.push(c); });
  const step = Math.max(1, Math.floor(parts.length / 40));
  for (let i = 0; i < parts.length; i += step) {
    if (debris.length >= 64) break;
    const m = parts[i];
    scene.attach(m);
    const a = Math.random() * Math.PI * 2;
    const out = 3 + Math.random() * 12;
    debris.push({
      mesh: m,
      vel: new THREE.Vector3(Math.cos(a) * out, 5 + Math.random() * 10, Math.sin(a) * out),
      spin: new THREE.Vector3((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10),
      life: 2.2 + Math.random() * 1.4,
    });
  }
  playerRig.group.visible = false;
}
function explosionFx(x, y, z) {
  spawnDebrisBurst();
  spawnBurst(x, y, z, 0xffb21f, 34, 22, 2.4, 0.9, -6);
  spawnBurst(x, y, z, 0xfff2a8, 18, 14, 1.9, 0.5, -3);
  spawnBurst(x, y, z, 0xff5a1f, 22, 16, 2.0, 1.1, -4);
  spawnBurst(x, y, z, 0x2a2a30, 20, 7, 2.8, 1.6, 1.5, false);
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(1, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  flash.position.set(x, y, z);
  flash.userData.t = 0;
  scene.add(flash);
  explosionFlashes.push(flash);
}
function updateDebris(dt) {
  for (let i = explosionFlashes.length - 1; i >= 0; i--) {
    const f = explosionFlashes[i];
    f.userData.t += dt;
    const k = f.userData.t / 0.45;
    f.scale.setScalar(1 + k * 16);
    f.material.opacity = Math.max(0, 0.95 * (1 - k));
    if (k >= 1) {
      scene.remove(f);
      f.geometry.dispose();
      f.material.dispose();
      explosionFlashes.splice(i, 1);
    }
  }
  for (let i = debris.length - 1; i >= 0; i--) {
    const d = debris[i];
    d.life -= dt;
    d.vel.y -= 16 * dt;
    d.mesh.position.addScaledVector(d.vel, dt);
    d.mesh.rotation.x += d.spin.x * dt;
    d.mesh.rotation.y += d.spin.y * dt;
    d.mesh.rotation.z += d.spin.z * dt;
    if (d.mesh.position.y < WORLD.GROUND_Y + 0.4 && d.vel.y < 0) {
      d.mesh.position.y = WORLD.GROUND_Y + 0.4;
      d.vel.y *= -0.32;
      d.vel.x *= 0.6;
      d.vel.z *= 0.6;
      d.spin.multiplyScalar(0.5);
    }
    if (d.life < 0.6) d.mesh.scale.multiplyScalar(Math.max(0.01, 1 - dt * 2.2));
    if (d.life <= 0) {
      if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
      debris.splice(i, 1);
    }
  }
}
function clearDebris() {
  for (const d of debris) if (d.mesh.parent) d.mesh.parent.remove(d.mesh);
  debris.length = 0;
  for (const f of explosionFlashes) {
    scene.remove(f);
    f.geometry.dispose();
    f.material.dispose();
  }
  explosionFlashes.length = 0;
}
function crash(reason) {
  if (race.outcome) return;
  const p = player;
  p.crashed = true;
  p.crashReason = reason;
  p.mode = 'crashed';
  audio.crash();
  explosionFx(p.x, Math.max(2.5, p.y - 1), p.z);
  resolveRace(reason);
}

function passGate(g) {
  const p = player;
  p.gate += 1;
  p.prevAlong = null;
  race.gateMissed = false;
  hideToast();
  const isFinal = p.gate >= race.gateCount;
  audio.gate(isFinal);
  spawnBurst(g.x, g.y, g.z, isFinal ? 0x54d7ff : 0xffd05a, 20, 9, 1.0, 0.65, -1.5);
  p.speed = Math.min(race.spec.maxSpeed * 1.04, p.speed + 1.2);
  if (isFinal) showToast('ALL RINGS CLEAR — LAND ON THE RUNWAY', 2600, false);
}

function updatePlayer(dt) {
  const p = player, spec = race.spec;
  const input = readInput();
  if (input.thrustUp) p.throttle = Math.min(1, p.throttle + 1.5 * dt);
  else if (input.thrustDown) p.throttle = Math.max(0, p.throttle - 1.8 * dt);

  if (state === 'countdown') {
    p.speed = 0;
    p.y = WORLD.GROUND_Y;
    return;
  }

  if (p.mode === 'ground') {
    // gentle steering + auto-align with the runway
    p.h = lerpAngle(p.h, clamp(input.steer * 0.05, -0.05, 0.05), 1 - Math.exp(-2.0 * dt));
    p.x = clamp(p.x + input.steer * 4.0 * dt * clamp(p.speed / 12, 0, 1), -(RWY.halfW - 4), RWY.halfW - 4);
    const accel = p.throttle * spec.accel * 1.35;
    const drag = input.brake ? spec.brake * 1.4 : 0.5 + p.speed * 0.045 * (1 - p.throttle);
    p.speed = clamp(p.speed + (accel - drag) * dt, 0, spec.takeoffSpeed + 8);
    p.z += Math.cos(p.h) * p.speed * dt;
    p.y = WORLD.GROUND_Y;
    p.pitch = 0; p.bank = 0; p.vy = 0;
    if (p.z > RWY.zMax - 6) { crash('RUNWAY OVERRUN'); return; }
    if (p.speed >= spec.takeoffSpeed && p.throttle > 0.45) {
      p.mode = 'air';
      p.pitch = 0.18;
      p.vy = Math.sin(0.18) * p.speed;
      p.y += 0.3;
      audio.liftoff();
    }
    return;
  }

  if (p.mode === 'air') {
    const ringsDone = p.gate >= race.gateCount;
    let pitchTarget = 0;
    if (input.climb) pitchTarget += spec.maxPitch;
    if (input.dive) pitchTarget -= spec.maxPitch;
    // gentle climb help right after lift-off so the plane stays in the air
    if (!input.climb && !input.dive && !ringsDone && p.y < WORLD.GROUND_Y + 15) {
      pitchTarget = Math.max(pitchTarget, 0.16);
    }
    p.pitch += clamp(pitchTarget - p.pitch, -1.15 * dt, 1.15 * dt);

    const speedScale = clamp(p.speed / (spec.minSpeed * 1.25), 0.45, 1.1);
    p.h = wrapAngle(p.h + input.steer * spec.turnRate * dt * speedScale);
    p.bank = damp(p.bank, input.steer * 0.55, 3.0, dt);

    const targetSpeed = spec.minSpeed + p.throttle * (spec.maxSpeed - spec.minSpeed);
    let dv;
    if (input.brake) dv = -spec.brake * 0.95;
    else if (targetSpeed > p.speed) dv = spec.accel * 0.9 * (0.55 + 0.45 * (1 - clamp((p.speed - spec.minSpeed) / Math.max(1, spec.maxSpeed - spec.minSpeed), 0, 1)));
    else dv = -(spec.accel * 0.4 + 1.2) * (1 - 0.85 * clamp(-Math.sin(p.pitch) / Math.max(0.05, Math.sin(spec.maxPitch)), 0, 1));
    const diveBoost = clamp(-Math.sin(p.pitch) / Math.max(0.05, Math.sin(spec.maxPitch)), 0, 1);
    dv += -Math.sin(p.pitch) * (6.5 + (input.brake ? 0 : 10 * diveBoost));
    if (p.speed > spec.maxSpeed) dv -= ((p.speed - spec.maxSpeed) / Math.max(1, spec.maxSpeed - spec.minSpeed)) * spec.accel * 0.55;
    p.speed = clamp(p.speed + dv * dt, spec.minSpeed * 0.62, spec.maxSpeed * 1.35);

    p.vy = Math.sin(p.pitch) * p.speed;
    const hs = Math.cos(p.pitch) * p.speed;
    p.x += -Math.sin(p.h) * hs * dt;
    p.z += Math.cos(p.h) * hs * dt;
    p.y += p.vy * dt;

    const maxY = WORLD.GROUND_Y + WORLD.MAX_ALT;
    if (p.y > maxY) {
      p.y = maxY;
      if (p.vy > 0) { p.vy = 0; p.pitch = Math.min(p.pitch, 0); }
    }

    if (Math.abs(p.x) > WORLD.OUT_OF_BOUNDS || Math.abs(p.z) > WORLD.OUT_OF_BOUNDS) {
      race.outTimer += dt;
      if (race.outTimer > 3.5) { crash('LEFT THE COURSE'); return; }
    } else {
      race.outTimer = Math.max(0, race.outTimer - dt);
    }

    // ring crossing
    if (p.gate < race.gateCount) {
      const gi = p.gate;
      const g = race.gates[gi];
      const dx = p.x - g.x, dy = p.y - g.y, dz = p.z - g.z;
      const along = dx * g.nx + dz * g.nz;
      if (p.prevAlong === null) p.prevAlong = along;
      if (p.prevAlong < 0 && along >= 0) {
        const radial = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - along * along));
        if (radial <= g.radius - 0.6) {
          passGate(g);
        } else {
          race.gateMissed = true;
          showToast(`RING ${gi + 1} MISSED — PRESS R TO RETRY`, 0, true);
          audio.tone(210, 0.22, 'square', 0.09);
        }
      }
      if (p.gate === gi) p.prevAlong = along;
    }

    // runway / terrain / sea
    const overRunway = Math.abs(p.x) <= RWY.halfW - 1.0 && p.z >= RWY.zMin + 1 && p.z <= RWY.zMax;
    const skimming = p.y <= WORLD.GROUND_Y + 0.55 && p.pitch <= 0.0 && p.vy <= 0.4;
    if (overRunway && (p.y <= WORLD.GROUND_Y || (ringsDone && skimming))) {
      if (!ringsDone) {
        // Landing is locked until every ring is passed. Bounce back into the air.
        p.y = WORLD.GROUND_Y + 0.6;
        p.vy = Math.max(p.vy, 2.4);
        p.pitch = Math.max(p.pitch, 0.16);
        if (p.speed < spec.takeoffSpeed) p.speed = spec.takeoffSpeed;
        p.throttle = Math.max(p.throttle, 0.6);
        race.lockToast -= dt;
        if (race.lockToast <= 0) {
          race.lockToast = 1.8;
          showToast(`LANDING LOCKED — PASS ALL ${race.gateCount} RINGS FIRST`, 1900, true);
          audio.tone(210, 0.2, 'square', 0.08);
        }
        return;
      }
      p.y = WORLD.GROUND_Y;
      const reasons = [];
      if (p.speed > spec.landingMax) reasons.push(`TOUCHED DOWN TOO FAST — LAND BELOW ${Math.round(spec.landingMax * 3.6)} KM/H`);
      if (p.vy < -10.0) reasons.push('HARD LANDING');
      if (Math.abs(p.bank) > 0.55) reasons.push('WING STRIKE');
      if (p.pitch < -0.46) reasons.push('NOSE FIRST');
      if (reasons.length) { crash(reasons[0]); return; }
      p.mode = 'rollout';
      p.landed = true;
      p.vy = 0; p.pitch = 0; p.bank = 0;
      p.throttle = 0;
      p.speed = Math.min(p.speed, spec.landingMax);
      audio.touchdown();
      spawnBurst(p.x, WORLD.GROUND_Y - 1.3, p.z - 1, 0xd9d2c4, 16, 3.6, 1.1, 0.6, -1.5, false);
      return;
    }
    if (!overRunway) {
      if (insidePolygon(p.x, p.z, race.map.poly) && p.y <= WORLD.ISLAND_Y + 1.1) { crash('CRASHED ON THE ISLAND'); return; }
      if (p.y <= 3.2) { crash('SPLASHDOWN IN THE SEA'); return; }
    }
    return;
  }

  if (p.mode === 'rollout') {
    if (input.thrustUp) p.throttle = Math.min(0.4, p.throttle + 1.2 * dt);
    else p.throttle = Math.max(0, p.throttle - 2.2 * dt);
    if (input.brake) p.speed = Math.max(0, p.speed - spec.brake * dt);
    if (p.throttle > 0.02 && !input.brake) p.speed = Math.min(9.5, p.speed + p.throttle * spec.accel * 0.55 * dt);
    if (!input.thrustUp && !input.brake) p.speed = Math.max(0, p.speed - (0.7 + p.speed * 0.03) * dt);

    if (input.steer !== 0) p.h = wrapAngle(p.h + input.steer * 0.5 * dt * clamp(p.speed / 8, 0, 1));
    else p.h = damp(p.h, 0, 3.2, dt);
    const f = forwardVec(p.h);
    p.x += f.x * p.speed * dt;
    p.z += f.z * p.speed * dt;
    p.x = clamp(p.x, -(RWY.halfW - 3.2), RWY.halfW - 3.2);
    p.y = WORLD.GROUND_Y; p.pitch = 0; p.bank = 0; p.vy = 0;
    if (p.z > RWY.zMax + 4) { crash('RUNWAY OVERRUN'); return; }
    if (p.z >= RWY.finishZ && p.speed <= FINISH_SPEED && p.gate >= race.gateCount) {
      p.finished = true;
      p.finishTime = race.raceTime;
      p.mode = 'done';
      resolveRace();
    }
    return;
  }

  if (p.mode === 'done') updateDone(dt);
}

function updateDone(dt) {
  const p = player;
  if (!p || p.mode !== 'done') return;
  const spec = race.spec;
  p.throttle = 0;
  p.speed = Math.max(0, p.speed - spec.brake * 1.2 * dt);
  const f = forwardVec(p.h);
  p.x += f.x * p.speed * dt;
  p.z += f.z * p.speed * dt;
  p.x = clamp(p.x, -(RWY.halfW - 3.2), RWY.halfW - 3.2);
  p.y = WORLD.GROUND_Y; p.pitch = 0; p.bank = 0; p.vy = 0;
}

function landingProgress(x, z) {
  return race.gateCount + clamp(1 - Math.hypot(x, z - RWY.finishZ) / race.dLand, 0, 0.999);
}

function playerProgress() {
  const p = player;
  if (!p) return 0;
  if (p.finished) return race.gateCount + 1;
  if (p.mode === 'ground' || (p.mode === 'air' && p.gate < race.gateCount)) {
    const g = race.gates[p.gate];
    const prev = p.gate === 0 ? { x: 0, z: RWY.startZ } : race.gates[p.gate - 1];
    const span = Math.max(40, Math.hypot(g.x - prev.x, g.z - prev.z));
    const dist = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z);
    return p.gate + clamp(1 - dist / span, 0, 0.995);
  }
  return landingProgress(p.x, p.z);
}

function botProgress() {
  return bot ? bot.progress : 0;
}

function resetToGate() {
  if (state !== 'racing' || !player || player.finished || player.crashed) return;
  const p = player, spec = race.spec;
  if (p.mode === 'ground') return;
  if (p.gate >= race.gateCount) {
    p.x = 0;
    p.z = -515;
    p.y = 17.5;
    p.h = 0;
    p.speed = clamp(spec.landingMax * 0.88, spec.minSpeed * 1.2, spec.maxSpeed);
    p.throttle = 0.4;
  } else {
    const g = race.gates[p.gate];
    p.x = g.x - g.nx * 34;
    p.z = g.z - g.nz * 34;
    p.y = Math.max(WORLD.GROUND_Y + 14, g.y);
    p.h = Math.atan2(-g.nx, g.nz);
    p.speed = Math.max(p.speed, spec.minSpeed * 1.3);
    p.throttle = 0.7;
    p.prevAlong = (p.x - g.x) * g.nx + (p.z - g.z) * g.nz;
  }
  p.mode = 'air';
  p.pitch = 0; p.bank = 0; p.vy = 0; p.landed = false;
  race.gateMissed = false;
  race.outTimer = 0;
  race.raceTime += 4;
  hideToast();
  showToast('+4.0s PENALTY', 1500, true);
  audio.reset();
  snapCamera();
}

/* ------------------------------ BOT ------------------------------ */
function updateBot(dt) {
  const b = bot;
  if (!b) return;
  const path = b.path;
  const spec = race.spec;
  const cruise = spec.maxSpeed * race.pace;

  if (b.mode === 'takeoff') {
    b.speed = Math.min(cruise, b.speed + spec.accel * 1.3 * dt);
    b.u = Math.min(1, b.u + (b.speed * dt) / path.takeLen);
    const uu = clamp(b.u, 0, 1);
    const p = path.takeCurve.getPointAt(uu);
    const t = path.takeCurve.getTangentAt(uu);
    b.x = p.x; b.y = Math.max(WORLD.GROUND_Y, p.y); b.z = p.z;
    b.h = Math.atan2(-t.x, t.z);
    b.pitch = Math.asin(clamp(t.y, -1, 1)) * 0.85;
    b.bank = 0;
    b.progress = b.u * 0.5;
    if (b.u >= 1) {
      b.mode = 'air';
      b.u = 0;
      b.speed = Math.min(cruise, Math.max(b.speed, cruise * 0.86));
      b.pitch = 0;
    }
    return;
  }

  if (b.mode === 'air') {
    const u = b.u;
    const uLand = path.landingStartU;
    const approachSpeed = clamp(Math.min(cruise, spec.landingMax * 0.92), spec.minSpeed * 0.9, cruise);
    let target;
    if (u >= uLand) {
      const k = smoothstep(uLand, uLand + (1 - uLand) * 0.3, u);
      target = lerp(cruise, approachSpeed, k);
      const k2 = smoothstep(0.82, 1.0, u);
      target = lerp(target, approachSpeed * 0.96, k2);
    } else {
      const t1 = path.flyCurve.getTangentAt(clamp(u, 0, 1));
      const t2 = path.flyCurve.getTangentAt(clamp(u + 0.018, 0, 1));
      const bend = Math.acos(clamp(t1.dot(t2), -1, 1));
      const cornerMax = 0.07 * (1 - 0.06 * Math.max(0, race.rivalLevel - 1));
      target = cruise * (1 - Math.min(cornerMax, bend * 2.0));
    }
    b.speed = damp(b.speed, target, target > b.speed ? 1.3 : 1.9, dt);
    b.u = Math.min(1, u + (b.speed * dt) / path.flyLen);
    const uu = clamp(b.u, 0, 1);
    const p = path.flyCurve.getPointAt(uu);
    const t = path.flyCurve.getTangentAt(uu);
    b.x = p.x; b.y = p.y; b.z = p.z;
    b.h = Math.atan2(-t.x, t.z);
    b.pitch = Math.asin(clamp(t.y, -1, 1));
    const tAhead = path.flyCurve.getTangentAt(clamp(uu + 0.012, 0, 1));
    const hAhead = Math.atan2(-tAhead.x, tAhead.z);
    b.bank = damp(b.bank, clamp(wrapAngle(hAhead - b.h) * 2.4, -0.55, 0.55), 4, dt);

    let gc = 0;
    for (let i = 0; i < race.gateCount; i++) if (b.u >= path.uGate[i]) gc = i + 1;
    b.gateCount = gc;

    if (b.u >= uLand) {
      b.progress = landingProgress(b.x, b.z);
    } else if (gc === 0) {
      b.progress = 0.5 * (b.u / Math.max(0.0001, path.uGate[0]));
    } else {
      const u0 = path.uGate[gc - 1], u1 = path.uGate[gc];
      b.progress = gc + clamp((b.u - u0) / Math.max(0.0001, u1 - u0), 0, 1);
    }

    if (b.u >= 1) {
      b.mode = 'rollout';
      b.x = 0;
      b.y = WORLD.GROUND_Y;
      b.z = RWY.touchdownZ;
      b.h = 0; b.pitch = 0; b.bank = 0;
      b.speed = Math.max(approachSpeed * 0.94, 12);
      const dist = Math.max(20, RWY.finishZ + 12 - RWY.touchdownZ);
      b.rollBrake = clamp((b.speed * b.speed - 100) / (2 * dist), 2.5, spec.brake);
    }
    return;
  }

  // rollout / done
  if (b.finished) b.rollBrake = Math.min(spec.brake, b.rollBrake + 6 * dt);
  b.speed = Math.max(0, b.speed - b.rollBrake * dt);
  b.z += b.speed * dt;
  b.x = damp(b.x, 0, 4, dt);
  b.y = WORLD.GROUND_Y; b.h = 0; b.pitch = 0; b.bank = 0;
  if (!b.finished && b.z >= RWY.finishZ && b.speed <= 10.2) {
    b.finished = true;
    b.finishTime = race.raceTime;
    if (state === 'racing' && !player.finished) showToast('RIVAL FINISHED — CATCH UP!', 2200, true);
  }
  if (b.finished) b.progress = race.gateCount + 1;
  else b.progress = landingProgress(b.x, b.z);
  if (b.speed <= 0.05) b.mode = 'done';
}

/* ------------------------------ RESULT ------------------------------ */
function resolveRace(crashReason = null) {
  if (race.outcome) return;
  const p = player, b = bot, lvl = race.level, tutorial = race.tutorial;
  let win = false;
  if (tutorial) win = !crashReason;
  else if (!crashReason && p.finished) win = !b.finished || p.finishTime <= b.finishTime;
  const nextLvl = !tutorial ? LEVELS[lvl.index + 1] || null : null;
  const out = {
    win, crashReason, tutorial,
    levelName: tutorial ? 'TUTORIAL' : lvl.name,
    nextLevel: nextLvl ? nextLvl.id : null,
    nextName: nextLvl ? nextLvl.name : null,
    playerTime: p.finished ? p.finishTime : null,
    botTime: b.finished ? b.finishTime : null,
    levelBefore: save.rivalLevel, levelAfter: save.rivalLevel,
    trophiesBefore: save.trophies, trophiesAfter: save.trophies,
    newUnlocks: [], newBest: false,
  };
  if (win) {
    if (!tutorial) {
      const unlockedBefore = new Set(unlockedPlanes(save.trophies).map((x) => x.id));
      save.trophies += lvl.trophy;
      save.wins += 1;
      save.rivalLevel = Math.min(RIVAL.maxLevel, save.rivalLevel + 1);
      out.levelAfter = save.rivalLevel;
      out.trophiesAfter = save.trophies;
      const prevBest = save.bestTimes[lvl.id];
      if (out.playerTime != null && (!Number.isFinite(prevBest) || out.playerTime < prevBest)) {
        out.newBest = true;
        save.bestTimes[lvl.id] = Math.round(out.playerTime * 100) / 100;
      }
      out.newUnlocks = unlockedPlanes(save.trophies).filter((x) => !unlockedBefore.has(x.id));
      writeSave(save);
      audio.win();
      if (out.newUnlocks.length) setTimeout(() => audio.unlock(), 800);
    } else {
      audio.win();
    }
  } else {
    audio.lose();
  }
  race.outcome = out;
  race.finishTimer = 0;
  race.orbit = Math.atan2(camPos.x - p.x, camPos.z - p.z) || 0;
  setState('finishing');
  hideToast();
}

function launchConfetti() {
  const box = $('confetti');
  box.innerHTML = '';
  const colors = ['#ffb21f', '#54d7ff', '#4be09a', '#ff5a5f', '#ffffff', '#ffd05a'];
  for (let i = 0; i < 90; i++) {
    const el = document.createElement('i');
    el.className = 'confetti-piece';
    el.style.left = Math.random() * 100 + '%';
    el.style.background = colors[i % colors.length];
    el.style.animationDuration = 2.2 + Math.random() * 1.8 + 's';
    el.style.animationDelay = Math.random() * 0.6 + 's';
    el.style.width = 6 + Math.random() * 7 + 'px';
    el.style.height = 10 + Math.random() * 10 + 'px';
    box.appendChild(el);
  }
  setTimeout(() => { box.innerHTML = ''; }, 5400);
}

function showResult() {
  if (state === 'result') return;
  setState('result');
  const o = race.outcome, rival = race.level.rival;
  const titleEl = $('result-title');
  const bestRow = $('result-best-row');
  const unlockEl = $('result-unlock');
  if (o.tutorial) {
    titleEl.textContent = o.crashReason ? 'TUTORIAL OVER' : 'TUTORIAL COMPLETE';
    titleEl.className = o.crashReason ? 'lose' : 'win';
    $('result-badge').textContent = 'TUTORIAL FLIGHT';
    $('result-sub').textContent = o.crashReason
      ? `You crashed: ${o.crashReason.toLowerCase()}. Take it slow and try again.`
      : 'Nice flying. You took off, passed every ring and landed. Now try the FIRST level.';
    $('result-you').textContent = o.playerTime != null ? formatTime(o.playerTime) : 'DNF';
    $('result-rival').textContent = o.botTime != null ? formatTime(o.botTime) : 'DNF';
    $('result-gap').textContent = '—';
    $('result-trophy').textContent = 'TUTORIAL · NO TROPHIES';
    $('result-rival-lv').textContent = 'PRACTICE MODE';
    bestRow.classList.add('is-hidden');
    unlockEl.classList.add('is-hidden');
    $('result-again-label').textContent = 'FLY AGAIN';
    if (!o.crashReason) launchConfetti();
    audio.setEngine({ power: 0, speedPct: 0, airborne: false, paused: true, active: false });
    return;
  }
  titleEl.textContent = o.win ? 'VICTORY' : 'DEFEATED';
  titleEl.className = o.win ? 'win' : 'lose';
  $('result-badge').textContent = o.win ? `${o.levelName} CLEARED` : o.levelName;

  let sub;
  if (o.crashReason) {
    sub = `You crashed: ${o.crashReason.toLowerCase()}. Finish the course to take trophies.`;
  } else if (o.win) {
    if (o.botTime != null && o.playerTime != null) sub = `You beat ${rival.name} by ${(o.botTime - o.playerTime).toFixed(1)}s.`;
    else sub = `You beat ${rival.name} to the line.`;
  } else {
    if (o.playerTime != null && o.botTime != null) sub = `You finished ${(o.playerTime - o.botTime).toFixed(1)}s behind ${rival.name}.`;
    else sub = `${rival.name} got there first this time.`;
  }
  $('result-sub').textContent = sub;
  $('result-you').textContent = o.playerTime != null ? formatTime(o.playerTime) : 'DNF';
  $('result-rival').textContent = o.botTime != null ? formatTime(o.botTime) : 'DNF';
  $('result-gap').textContent = o.playerTime != null && o.botTime != null
    ? `${o.playerTime <= o.botTime ? '+' : '-'}${Math.abs(o.playerTime - o.botTime).toFixed(1)}s`
    : (o.win ? 'WIN' : '—');
  $('result-trophy').textContent = `+${o.trophiesAfter - o.trophiesBefore} 🏆  (total ${o.trophiesAfter})`;
  const lv = o.levelAfter > o.levelBefore
    ? `LV ${o.levelBefore} → ${o.levelAfter}${o.levelAfter > o.levelBefore ? ' · FASTER' : ''}`
    : `LV ${o.levelAfter}${o.levelAfter >= RIVAL.maxLevel ? ' · MAX' : ' · NO CHANGE'}`;
  $('result-rival-lv').textContent = lv;
  if (o.newBest) {
    bestRow.classList.remove('is-hidden');
    bestRow.classList.add('best');
    $('result-best').textContent = formatTime(save.bestTimes[race.level.id]);
  } else if (Number.isFinite(save.bestTimes[race.level.id])) {
    bestRow.classList.remove('is-hidden');
    bestRow.classList.remove('best');
    $('result-best').textContent = formatTime(save.bestTimes[race.level.id]);
  } else {
    bestRow.classList.add('is-hidden');
  }
  if (o.newUnlocks && o.newUnlocks.length) {
    unlockEl.classList.remove('is-hidden');
    unlockEl.textContent = `NEW PLANE UNLOCKED · ${o.newUnlocks.map((p) => p.name).join(' + ')}`;
  } else {
    unlockEl.classList.add('is-hidden');
  }
  $('result-again-label').textContent = o.win ? (o.nextLevel ? 'NEXT LEVEL' : 'RACE AGAIN') : 'TRY AGAIN';
  if (o.win) launchConfetti();
  audio.setEngine({ power: 0, speedPct: 0, airborne: false, paused: true, active: false });
}

/* ------------------------------ HUD UPDATE ------------------------------ */
const projV = new THREE.Vector3();
let lastGapText = '';

function updateHud(t) {
  if (!player) return;
  const spec = race.spec, p = player;
  const kmh = Math.round(p.speed * 3.6);
  $('hud-speed').textContent = String(kmh);
  const spdPct = clamp(p.speed / (spec.maxSpeed * 1.35), 0, 1);
  $('speed-arc').style.strokeDasharray = '100';
  $('speed-arc').style.strokeDashoffset = String(100 - spdPct * 100);
  $('throttle-fill').style.width = `${Math.round(p.throttle * 100)}%`;
  $('hud-throttle').textContent = `${Math.round(p.throttle * 100)}%`;
  const alt = Math.max(0, Math.round(p.y - WORLD.GROUND_Y));
  $('hud-alt').textContent = `${alt} m`;
  const vs = p.mode === 'air' ? p.vy : 0;
  $('hud-vs').textContent = `${vs >= 0 ? '+' : ''}${vs.toFixed(1)}`;
  $('hud-gates').textContent = `${Math.min(p.gate, race.gateCount)} / ${race.gateCount}`;
  const ringsRow = $('hud-rings-row');
  if (ringsRow) ringsRow.classList.toggle('done', p.gate >= race.gateCount);
  $('hud-timer').textContent = formatTime(race.raceTime);

  // landing checks
  const landingChecks = $('landing-checks');
  const inLandingAir = p.mode === 'air' && p.gate >= race.gateCount;
  landingChecks.classList.toggle('is-hidden', !inLandingAir);
  if (inLandingAir) {
    const okSpeed = p.speed <= spec.landingMax;
    const okSink = p.vy >= -10.0;
    const okLevel = Math.abs(p.bank) <= 0.55;
    const cs = $('check-speed'), ck = $('check-sink'), cl = $('check-level');
    cs.textContent = `SPEED ${kmh}`;
    cs.className = 'pill ' + (okSpeed ? 'ok' : 'bad');
    ck.textContent = `SINK ${p.vy.toFixed(1)}`;
    ck.className = 'pill ' + (okSink ? 'ok' : 'bad');
    cl.textContent = okLevel ? 'WINGS LEVEL' : 'LEVEL WINGS';
    cl.className = 'pill ' + (okLevel ? 'ok' : 'bad');
  }

  // position and progress
  const pProg = playerProgress();
  const bProg = botProgress();
  let first;
  if (p.crashed) first = false;
  else if (p.finished && bot && !bot.finished) first = true;
  else if (bot && bot.finished && !p.finished) first = false;
  else first = pProg >= bProg - 0.0001;
  const badge = $('pos-badge');
  badge.textContent = first ? '1ST' : '2ND';
  badge.className = 'pos-badge' + (first ? '' : ' p2');

  const fracP = clamp(pProg / (race.gateCount + 1), 0, 1);
  const fracB = clamp(bProg / (race.gateCount + 1), 0, 1);
  $('track-fill').style.width = `${fracP * 100}%`;
  $('marker-you').style.left = `${fracP * 100}%`;
  $('marker-rival').style.left = `${fracB * 100}%`;

  // gap text
  let gapText;
  if (state === 'countdown') gapText = 'GET READY';
  else if (p.crashed) gapText = 'RACE OVER';
  else if (p.finished) gapText = 'FINISHED';
  else {
    const diff = Math.round(((pProg - bProg) / (race.gateCount + 1)) * COURSE_M);
    if (Math.abs(diff) < 12) gapText = 'EVEN — PUSH!';
    else if (diff > 0) gapText = `AHEAD +${diff} m`;
    else gapText = `BEHIND ${-diff} m`;
  }
  if (gapText !== lastGapText) {
    lastGapText = gapText;
    $('hud-gap').textContent = gapText;
  }

  updateObjective();
  updateGateMarker();
}

function updateObjective() {
  const p = player, spec = race.spec, kb = save.keybinds;
  if (!p) return;
  const box = $('objective'), title = $('objective-title'), text = $('objective-text');
  box.className = 'objective';
  let warn = false, good = false;
  const step = (n) => (race.tutorial ? `STEP ${n} · ` : '');
  const K = (a) => keyLabel(kb[a]);
  const finishKmh = Math.round(FINISH_SPEED * 3.6);

  if (state === 'countdown') {
    title.textContent = step(1) + 'GET READY';
    text.textContent = `Hold ${K('thrustUp')} to spool up the engine. Lift-off at ${Math.round(spec.takeoffSpeed * 3.6)} km/h.`;
  } else if (race.gateMissed) {
    warn = true;
    title.textContent = `RING ${p.gate + 1} MISSED`;
    text.textContent = `Press ${K('reset')} to reset to the ring approach. That costs 4 seconds.`;
  } else if (p.mode === 'ground') {
    title.textContent = step(1) + 'TAKE OFF';
    text.textContent = `Hold ${K('thrustUp')} for full thrust. The plane lifts off at ${Math.round(spec.takeoffSpeed * 3.6)} km/h.`;
    if (p.throttle > 0.5 && p.speed > spec.takeoffSpeed * 0.5) good = true;
  } else if (p.mode === 'air' && p.gate < race.gateCount) {
    const g = race.gates[p.gate];
    const dy = g.y - p.y;
    const dx = g.x - p.x, dz = g.z - p.z;
    const dist = Math.round(Math.hypot(dx, dy, dz));
    const hd = Math.atan2(-dx, dz);
    const err = wrapAngle(hd - p.h);
    title.textContent = step(2) + `RING ${p.gate + 1} OF ${race.gateCount}`;
    if (dy > 6) {
      text.textContent = `Climb with ${K('climb')} — the ring is ${Math.round(dy)} m above you. ${dist} m to go.`;
    } else if (dy < -7) {
      text.textContent = `Dive with ${K('dive')} — the ring is ${Math.round(-dy)} m below you. ${dist} m to go.`;
    } else if (Math.abs(err) > 0.2) {
      warn = Math.abs(err) > 0.55 && dist < 110;
      text.textContent = `Turn ${err > 0 ? 'right with ' + K('right') : 'left with ' + K('left')} to line up with the ring. ${dist} m to go.`;
    } else if (p.speed < spec.minSpeed * 1.1) {
      text.textContent = `Add thrust with ${K('thrustUp')} to keep your speed up.`;
    } else {
      text.textContent = `Fly through the glowing ring. ${dist} m to go.`;
      if (dist < 120) good = true;
    }
  } else if (p.mode === 'air') {
    const alt = Math.max(0, Math.round(p.y - WORLD.GROUND_Y));
    const kmh = Math.round(p.speed * 3.6);
    title.textContent = step(3) + 'LAND ON THE RUNWAY';
    const overRunwayX = Math.abs(p.x) <= RWY.halfW - 2;
    if (p.speed > spec.landingMax) {
      warn = true;
      text.textContent = `Too fast (${kmh} km/h). Hold ${K('brake')} to airbrake — land below ${Math.round(spec.landingMax * 3.6)} km/h.`;
    } else if (p.vy < -10.0) {
      warn = true;
      text.textContent = `Descent is too steep. Tap ${K('climb')} to shallow it out.`;
    } else if (Math.abs(p.bank) > 0.55) {
      warn = true;
      text.textContent = `Wings are tilted. Release ${K('left')} / ${K('right')} to level out.`;
    } else if (p.z < RWY.zMin - 40 && !overRunwayX) {
      text.textContent = `Line up with the runway centerline. Use ${K('left')} / ${K('right')} to correct.`;
    } else if (p.z < RWY.zMin) {
      text.textContent = `Hold the centerline and cross the threshold. You are ${alt} m up.`;
    } else if (!overRunwayX) {
      warn = true;
      text.textContent = `You are drifting off the runway line. Use ${K('left')} / ${K('right')} to get back over the strip.`;
    } else {
      good = true;
      text.textContent = alt <= 4 ? `Tap ${K('dive')} to settle onto the strip. You are ${alt} m up.` : `Line up and touch down on the strip. You are ${alt} m up.`;
    }
  } else if (p.mode === 'rollout') {
    const kmh = Math.round(p.speed * 3.6);
    title.textContent = step(4) + 'BRAKE AND FINISH';
    if (kmh > finishKmh) {
      warn = p.z > RWY.finishZ - 15;
      text.textContent = `Hold ${K('brake')} to brake. Cross the checker line below ${finishKmh} km/h (now ${kmh} km/h).`;
    } else {
      good = true;
      text.textContent = `Hold ${K('thrustUp')} to taxi across the checker line below ${finishKmh} km/h (now ${kmh} km/h).`;
    }
  } else {
    good = true;
    title.textContent = p.mode === 'crashed' ? 'LANDING FAILED' : 'LANDING COMPLETE';
        text.textContent = p.mode === 'crashed' ? ('You crashed: ' + (p.crashReason || 'RACE OVER').toLowerCase() + '.') : 'Nice work. Wait for the result.';
  }
  if (warn) box.classList.add('warn');
  if (good) box.classList.add('good');
}

function updateGateMarker() {
  const el = $('gate-marker');
  if (state !== 'racing' || !player || player.finished || player.crashed) {
    el.classList.add('is-hidden');
    return;
  }
  const p = player;
  let target, label, landing = false;
  if (p.gate < race.gateCount) {
    const g = race.gates[p.gate];
    target = projV.set(g.x, g.y, g.z);
    const dist = Math.round(Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z));
    label = `RING ${p.gate + 1} · ${dist} m`;
  } else {
    landing = true;
    const onFinal = p.z < RWY.zMin - 30;
    const ty = onFinal ? 11 : WORLD.GROUND_Y + 3;
    target = projV.set(0, ty, onFinal ? -345 : RWY.finishZ);
    const dist = Math.round(Math.hypot(p.x - target.x, p.z - target.z));
    label = onFinal ? `RUNWAY · ${dist} m` : `FINISH LINE · ${dist} m`;
  }
  el.classList.toggle('landing', landing);
  const v = target.clone().project(raceCam);
  if (v.z > 1.2) {
    el.classList.add('is-hidden');
    return;
  }
  const w = window.innerWidth, h = window.innerHeight;
  const x = clamp((v.x * 0.5 + 0.5) * w, 80, w - 80);
  const y = clamp((-v.y * 0.5 + 0.5) * h, 96, h - 150);
  el.classList.remove('is-hidden');
  el.style.transform = `translate(${x.toFixed(0)}px, ${y.toFixed(0)}px) translate(-50%, -50%)`;
  $('gate-marker-text').textContent = label;
}

/* ------------------------------ TRICKS ------------------------------ */
const TRICKS = {
  Digit1: { name: 'BARREL ROLL', dur: 0.85, roll: Math.PI * 2, pitch: 0 },
  Digit2: { name: 'LOOP', dur: 1.0, roll: 0, pitch: Math.PI * 2 },
  Digit3: { name: 'AILERON ROLL', dur: 0.65, roll: -Math.PI * 2, pitch: 0 },
  Digit4: { name: 'IMMELMANN', dur: 1.15, roll: Math.PI, pitch: Math.PI * 2 },
  Digit5: { name: 'CUBAN EIGHT', dur: 1.4, roll: Math.PI * 2, pitch: Math.PI * 2 },
};

function startTrick(code) {
  const spec = TRICKS[code];
  if (!spec) return false;
  if (state !== 'racing' || !player || player.mode !== 'air' || player.crashed) return false;
  if (race.trick) return false;
  race.trick = { ...spec, t: 0 };
  showToast(`${spec.name}!`, 1100, false);
  audio.tone(520, 0.16, 'triangle', 0.07);
  return true;
}

function updateTrick(dt) {
  if (!race.trick) return;
  race.trick.t += dt;
  if (race.trick.t >= race.trick.dur) race.trick = null;
}

function trickOffsets() {
  const tr = race.trick;
  if (!tr) return null;
  const k = clamp(tr.t / tr.dur, 0, 1);
  const e = k * k * (3 - 2 * k);
  return { roll: tr.roll * e, pitch: tr.pitch * e };
}

/* ------------------------------ RIGS ------------------------------ */
function applyRig(rig, e) {
  if (!rig || !e) return;
  rig.group.position.set(e.x, e.y, e.z);
  rig.group.rotation.set(-e.pitch, -e.h, e.bank, 'YXZ');
}

/* ------------------------------ MENU UI ------------------------------ */
function setShowcasePlane(id) {
  const old = showcaseRig;
  const rig = buildPlane(id);
  showcase.setPlane(rig);
  showcaseRig = rig;
  if (old) disposeRig(old);
}

function pickPlane(id) {
  if (id === menuPlaneId) return;
  menuPlaneId = id;
  audio.init();
  audio.select();
  setShowcasePlane(id);
  renderMenu();
}

function cyclePlane(dir) {
  const idx = PLANES.findIndex((p) => p.id === menuPlaneId);
  const next = (idx + dir + PLANES.length) % PLANES.length;
  pickPlane(PLANES[next].id);
}

function renderSettings() {
  const list = $('keybind-list');
  if (!list) return;
  list.innerHTML = '';
  for (const action of ACTIONS) {
    const row = document.createElement('div');
    row.className = 'kb-row';
    const label = document.createElement('span');
    label.textContent = action.label;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'kb-key' + (rebinding === action.id ? ' waiting' : '');
    button.textContent = rebinding === action.id ? 'PRESS KEY' : keyLabel(save.keybinds[action.id]);
    button.setAttribute('aria-label', `Set ${action.label.toLowerCase()} key`);
    button.addEventListener('click', () => {
      rebinding = action.id;
      renderSettings();
      audio.click();
    });
    row.append(label, button);
    list.appendChild(row);
  }
}

function openSettings() {
  settingsOpen = true;
  rebinding = null;
  renderSettings();
  $('settings-modal').classList.remove('is-hidden');
  audio.click();
}

function closeSettings(silent = false) {
  const modal = $('settings-modal');
  if (!settingsOpen && modal.classList.contains('is-hidden')) return;
  settingsOpen = false;
  rebinding = null;
  modal.classList.add('is-hidden');
  if (!silent) audio.click();
}

function renderMenu() {
  $('menu-trophies').textContent = String(save.trophies);
  $('menu-rival').textContent = String(save.rivalLevel);

  const levelIndex = LEVELS.findIndex((entry) => entry.id === save.difficulty);
  if (levelIndex < 0 || (!allLevelsPreview && !levelUnlocked(save, levelIndex))) {
    save.difficulty = LEVELS[0].id;
    race.difficulty = save.difficulty;
    writeSave(save);
  }
  const level = getLevel(save.difficulty);
  race.difficulty = level.id;

  const levelsEl = $('levels');
  levelsEl.innerHTML = '';
  LEVELS.forEach((entry, index) => {
    const unlocked = allLevelsPreview || levelUnlocked(save, index);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'class-btn' + (entry.id === level.id ? ' active' : '') + (unlocked ? '' : ' locked');
    button.setAttribute('aria-disabled', String(!unlocked));
    const styleName = STYLE_INFO[entry.style]?.name || entry.style.toUpperCase();
    button.innerHTML = `<div><b>${String(index + 1).padStart(2, '0')} · ${entry.name}</b><small>${styleName} · ${entry.rings} rings · rival ${Math.round(rivalPace(entry.id, save.rivalLevel) * 100)}%</small></div><span class="class-reward">${entry.trophy} 🏆${unlocked ? '' : ' · LOCKED'}</span>`;
    button.addEventListener('click', () => {
      if (!unlocked) {
        audio.locked();
        return;
      }
      save.difficulty = entry.id;
      race.difficulty = entry.id;
      writeSave(save);
      audio.click();
      renderMenu();
    });
    levelsEl.appendChild(button);
  });

  const rival = level.rival;
  $('rival-name').textContent = rival.name;
  $('rival-level-label').textContent = `LV ${save.rivalLevel}${save.rivalLevel >= RIVAL.maxLevel ? ' · MAX' : ''}`;
  const pace = rivalPace(level.id, save.rivalLevel);
  $('rival-fill').style.width = `${Math.round((save.rivalLevel / RIVAL.maxLevel) * 100)}%`;
  $('rival-desc').textContent = `${rival.short} · ${level.name} course · ${Math.round(pace * 100)}% pace`;
  $('rival-pace').textContent = `${Math.round(pace * 100)}%`;
  const pips = $('rival-pips');
  pips.innerHTML = '';
  for (let i = 1; i <= RIVAL.maxLevel; i++) {
    const el = document.createElement('i');
    if (i <= save.rivalLevel) el.className = 'on';
    pips.appendChild(el);
  }

  const plane = getPlane(menuPlaneId);
  const unlocked = allPlanesPreview || save.trophies >= plane.cost;
  $('plane-role').textContent = plane.role;
  const costEl = $('plane-cost');
  if (unlocked) {
    costEl.textContent = save.selectedPlane === plane.id ? 'SELECTED' : 'UNLOCKED';
    costEl.className = 'cost';
  } else {
    costEl.textContent = `🔒 ${plane.cost} 🏆`;
    costEl.className = 'cost locked';
  }
  $('plane-name').textContent = plane.name;
  $('plane-blurb').textContent = plane.blurb;
  const statsEl = $('plane-stats');
  statsEl.innerHTML = '';
  const speedRows = [
    ['TOP SPEED', plane.stats.speed, `${Math.round(plane.maxSpeed * 3.6)} km/h`],
    ['HANDLING', plane.stats.handling, String(plane.stats.handling)],
    ['STABILITY', plane.stats.stability, String(plane.stats.stability)],
  ];
  speedRows.forEach(([label, val, display]) => {
    const row = document.createElement('div');
    row.className = 'stat-row';
    row.innerHTML = `<span>${label}</span><div class="bar"><i style="width:${val}%"></i></div><b>${display}</b>`;
    statsEl.appendChild(row);
  });

  const tabsEl = $('plane-tabs');
  tabsEl.innerHTML = '';
  PLANES.forEach((pl, i) => {
    const tab = document.createElement('button');
    const isUnlocked = allPlanesPreview || save.trophies >= pl.cost;
    tab.type = 'button';
    tab.className = 'tab' + (pl.id === menuPlaneId ? ' active' : '') + (isUnlocked ? '' : ' locked');
    tab.textContent = isUnlocked ? String(i + 1) : '🔒';
    tab.title = pl.name + (isUnlocked ? '' : ` (needs ${pl.cost} trophies)`);
    tab.addEventListener('click', () => pickPlane(pl.id));
    tabsEl.appendChild(tab);
  });

  const lockEl = $('plane-lock');
  const startBtn = $('start-btn');
  const startLabel = $('start-label');
  if (!unlocked) {
    const need = plane.cost - save.trophies;
    lockEl.textContent = `LOCKED · NEED ${need} MORE TROPH${need === 1 ? 'Y' : 'IES'} (${plane.cost} TOTAL)`;
    startBtn.classList.add('locked');
    startLabel.textContent = `LOCKED · ${plane.cost} TROPHIES NEEDED`;
  } else {
    lockEl.textContent = '';
    startBtn.classList.remove('locked');
    startLabel.textContent = 'START RACE';
  }
}

/* ------------------------------ MAIN LOOP ------------------------------ */
function frame(dt, draw = true) {
  if (window.__sky) window.__sky.frames++;
  race.time += dt;
  const t = race.time;

  if (state === 'menu') {
    showcase.update(dt, t);
    if (showcaseRig) updatePlaneRig(showcaseRig, dt, t, 0.45, true);
    if (draw) renderer.render(showcase.scene, showCam);
    return;
  }

  if (state === 'paused') {
    raceWorld.update(0, t, player);
    if (draw) renderer.render(scene, raceCam);
    return;
  }

  audio.setEngine({
    power: player ? player.throttle : 0,
    speedPct: player ? player.speed / race.spec.maxSpeed : 0,
    airborne: player ? player.mode === 'air' : false,
    paused: state === 'result',
    active: state !== 'result' && !(player && player.crashed),
  });

  if (state === 'countdown') {
    race.countdown -= dt;
    const n = Math.max(1, Math.ceil(race.countdown));
    if (race.countdownShown !== n) {
      race.countdownShown = n;
      showCountdown(String(n), false);
      audio.countdown(false);
    }
    updatePlayer(dt);
    if (race.countdown <= 0) {
      race.goTimer = 0.95;
      race.raceTime = 0;
      setState('racing');
      showCountdown('GO!', true);
      audio.countdown(true);
    }
  } else if (state === 'racing') {
    race.raceTime += dt;
    updatePlayer(dt);
    if (state === 'racing') updateBot(dt);
    if (race.goTimer > 0) {
      race.goTimer -= dt;
      if (race.goTimer <= 0) hideCountdown();
    }
    updateParticles(dt);
    updateGates(t);
    updateCamera(dt);
    updateHud(t);
  } else if (state === 'finishing') {
    race.finishTimer += dt;
    updateDone(dt);
    updateBot(dt);
    updateParticles(dt);
    updateGates(t);
    updateCamera(dt);
    updateHud(t);
    if (race.finishTimer > 1.3) showResult();
  } else if (state === 'result') {
    updateDone(dt);
    updateBot(dt);
    updateParticles(dt);
    updateGates(t);
    updateCamera(dt);
    updateHud(t);
  }

  if (state === 'menu' || state === 'paused') race.trick = null;
  updateTrick(dt);
  if (playerRig && player) {
    applyRig(playerRig, player);
    const off = trickOffsets();
    if (off) {
      playerRig.group.rotation.x -= off.pitch;
      playerRig.group.rotation.z += off.roll;
    }
    if (!player.crashed) updatePlaneRig(playerRig, dt, t, player.throttle, player.mode === 'air');
  }
  if (botRig && bot) {
    applyRig(botRig, bot);
    updatePlaneRig(botRig, dt, t, bot.mode === 'done' ? 0.05 : 1, bot.mode !== 'rollout' && bot.mode !== 'done');
    if (rivalTag) {
      rivalTag.position.set(bot.x, bot.y + 6.4, bot.z);
      rivalTag.visible = true;
    }
  }
  raceWorld.update(dt, t, player);
  if (draw) renderer.render(scene, raceCam);
}

function tick() {
  requestAnimationFrame(tick);
  const dt = Math.min(clock.getDelta(), 0.05);
  frame(dt, true);
}

/* ------------------------------ EVENTS ------------------------------ */
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  raceCam.aspect = w / h;
  raceCam.updateProjectionMatrix();
  layoutShowcaseCamera();
}
window.addEventListener('resize', onResize);

window.addEventListener('keydown', (e) => {
  if (rebinding) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.code === 'Escape') {
      rebinding = null;
      renderSettings();
      return;
    }
    const previous = save.keybinds[rebinding];
    const duplicate = ACTIONS.find((action) => action.id !== rebinding && save.keybinds[action.id] === e.code);
    if (duplicate) save.keybinds[duplicate.id] = previous;
    save.keybinds[rebinding] = e.code;
    writeSave(save);
    rebinding = null;
    renderSettings();
    audio.click();
    return;
  }
  if (e.repeat) return;
  keys[e.code] = true;

  if (settingsOpen) {
    if (e.code === 'Escape') closeSettings();
    return;
  }
  const blocking = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];
  if (blocking.includes(e.code) && state !== 'menu') e.preventDefault();
  if (e.code === 'Space' && state !== 'menu' && document.activeElement && document.activeElement.blur) document.activeElement.blur();
  if (e.code === 'KeyM') { toggleMute(); return; }

  if (state === 'menu') {
    if (e.code === 'ArrowLeft') cyclePlane(-1);
    else if (e.code === 'ArrowRight') cyclePlane(1);
    else if (e.code === 'Enter') { audio.init(); audio.resume(); tryStart(); }
    return;
  }
  if (state === 'paused') {
    if (e.code === 'KeyP' || e.code === 'Escape' || e.code === 'Enter') togglePause();
    return;
  }
  if (state === 'result') {
    if (e.code === 'Enter') tryStart();
    else if (e.code === 'Escape') enterMenu();
    return;
  }
  if (state === 'racing' || state === 'countdown' || state === 'finishing') {
    if (e.code.startsWith('Digit') && startTrick(e.code)) return;
    if (e.code === 'KeyC') cycleCamera();
    else if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
    else if (e.code === 'KeyR' && state === 'racing') resetToGate();
  }
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
window.addEventListener('pointerdown', () => { audio.init(); audio.resume(); }, { passive: true });

document.querySelectorAll('.touch button').forEach((btn) => {
  const act = btn.dataset.act;
  const on = (e) => { e.preventDefault(); touch[act] = true; btn.classList.add('down'); audio.init(); audio.resume(); };
  const off = (e) => { e.preventDefault(); touch[act] = false; btn.classList.remove('down'); };
  btn.addEventListener('pointerdown', on);
  btn.addEventListener('pointerup', off);
  btn.addEventListener('pointercancel', off);
  btn.addEventListener('pointerleave', off);
});

$('start-btn').addEventListener('click', () => { audio.init(); audio.resume(); tryStart(); });
$('plane-prev').addEventListener('click', () => cyclePlane(-1));
$('plane-next').addEventListener('click', () => cyclePlane(1));
$('tutorial-btn').addEventListener('click', startTutorial);
$('settings-btn').addEventListener('click', openSettings);
$('pause-settings-btn').addEventListener('click', openSettings);
$('settings-close').addEventListener('click', () => closeSettings());
$('keybind-reset').addEventListener('click', () => {
  save.keybinds = { ...DEFAULT_KEYBINDS };
  writeSave(save);
  rebinding = null;
  renderSettings();
  audio.click();
});
$('reset-btn').addEventListener('click', () => {
  if (!window.confirm('Reset all trophies, unlocks and rival level?')) return;
  save = { ...DEFAULT_SAVE, bestTimes: {} };
  writeSave(save);
  race.difficulty = save.difficulty;
  menuPlaneId = save.selectedPlane;
  setShowcasePlane(menuPlaneId);
  renderMenu();
  audio.click();
});
$('btn-cam').addEventListener('click', () => { if (state === 'racing' || state === 'countdown' || state === 'finishing') cycleCamera(); });
$('btn-pause').addEventListener('click', () => { if (state === 'racing' || state === 'countdown' || state === 'finishing') togglePause(); });
$('btn-mute').addEventListener('click', toggleMute);
$('resume-btn').addEventListener('click', togglePause);
$('restart-btn').addEventListener('click', () => { audio.resume(); startRace(); });
$('quit-btn').addEventListener('click', () => enterMenu());
$('result-again').addEventListener('click', () => { audio.init(); audio.resume(); tryStart(); });
$('result-hangar').addEventListener('click', () => enterMenu());

/* ------------------------------ BOOT ------------------------------ */
updateMuteIcon();
$('cam-label').textContent = race.camMode.toUpperCase();
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() => { /* fonts loaded for canvas labels */ }).catch(() => {});
}
onResize();
enterMenu(true);
requestAnimationFrame(tick);

/* Small hook for local testing and tuning. It does not change gameplay. */
window.__sky = {
  get state() { return state; },
  get race() { return race; },
  get player() { return player; },
  get bot() { return bot; },
  get save() { return save; },
  get rendererInfo() { return renderer.info.render; },
  keys, touch,
  start: () => tryStart(),
  toMenu: () => enterMenu(true),
  togglePause, cycleCamera, cyclePlane, resetToGate, pickPlane, startTrick,
  setPlane: (id) => { menuPlaneId = id; },
  frames: 0,
  step: (dt = 1 / 60, n = 1) => { for (let i = 0; i < n; i++) frame(dt, false); },
  drawOnce: (dt = 1 / 60) => frame(dt, true),
  renderShowcase: () => { showcase.update(0.016, race.time); if (showcaseRig) updatePlaneRig(showcaseRig, 0.016, race.time, 0.45, true); renderer.render(showcase.scene, showCam); },
};
