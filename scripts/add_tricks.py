from pathlib import Path

p = Path('src/game.js')
s = p.read_text(encoding='utf-8')


def swap(old, new):
    global s
    n = s.count(old)
    if n != 1:
        raise SystemExit(f'Expected 1 match, got {n} for: {old[:70]!r}')
    s = s.replace(old, new)


# 1. Add trick state to race object
swap(
    "  gates: [], gateCount: 0, dLand: 1, map: MAPS[0], course: null,\n};",
    "  gates: [], gateCount: 0, dLand: 1, map: MAPS[0], course: null, trick: null,\n};",
)

# 2. Reset trick on race start
swap(
    "  race.lockToast = 0;\n  race.orbit = 1.2;",
    "  race.lockToast = 0;\n  race.trick = null;\n  race.orbit = 1.2;",
)

# 3. Insert tricks block before RIGS section
tricks = '''/* ------------------------------ TRICKS ------------------------------ */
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
function applyRig(rig, e) {'''
swap("/* ------------------------------ RIGS ------------------------------ */\nfunction applyRig(rig, e) {", tricks)

# 4. Apply trick rotation to the player rig each frame
old = '''  if (playerRig && player) {
    applyRig(playerRig, player);
    updatePlaneRig(playerRig, dt, t, player.throttle, player.mode === 'air');
  }'''
new = '''  if (state === 'menu' || state === 'paused') race.trick = null;
  updateTrick(dt);
  if (playerRig && player) {
    applyRig(playerRig, player);
    const off = trickOffsets();
    if (off) {
      playerRig.group.rotation.x -= off.pitch;
      playerRig.group.rotation.z += off.roll;
    }
    updatePlaneRig(playerRig, dt, t, player.throttle, player.mode === 'air');
  }'''
swap(old, new)

# 5. Number keys start tricks
swap(
    "  if (state === 'racing' || state === 'countdown' || state === 'finishing') {\n    if (e.code === 'KeyC') cycleCamera();",
    "  if (state === 'racing' || state === 'countdown' || state === 'finishing') {\n    if (e.code.startsWith('Digit') && startTrick(e.code)) return;\n    if (e.code === 'KeyC') cycleCamera();",
)

# 6. Expose startTrick in the test hook
swap(
    "  togglePause, cycleCamera, cyclePlane, resetToGate, pickPlane,",
    "  togglePause, cycleCamera, cyclePlane, resetToGate, pickPlane, startTrick,",
)

p.write_text(s, encoding='utf-8')
print('Patched src/game.js OK')
