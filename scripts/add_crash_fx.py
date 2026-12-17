from pathlib import Path

p = Path('src/game.js')
s = p.read_text(encoding='utf-8')


def swap(old, new):
    global s
    n = s.count(old)
    if n != 1:
        raise SystemExit(f'Expected 1 match, got {n} for: {old[:70]!r}')
    s = s.replace(old, new)


debris_code = '''/* ------------------------------ PLAYER PHYSICS ------------------------------ */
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
'''

swap('/* ------------------------------ PLAYER PHYSICS ------------------------------ */\nfunction crash(reason) {\n', debris_code)

swap(
    '  audio.crash();\n  spawnBurst(p.x, Math.max(2.5, p.y - 1), p.z, 0xff8a3a, 26, 14, 1.5, 0.9, -12);\n  spawnBurst(p.x, Math.max(2.5, p.y - 1), p.z, 0xffffff, 12, 8, 1.1, 0.6, -6);\n',
    '  audio.crash();\n  explosionFx(p.x, Math.max(2.5, p.y - 1), p.z);\n',
)

swap('      if (particles.length >= 80) return;\n', '      if (particles.length >= 160) return;\n')

swap('function updateParticles(dt) {\n', 'function updateParticles(dt) {\n  updateDebris(dt);\n')

swap('  clearParticles();\n', '  clearParticles();\n  clearDebris();\n')

swap(
    "    updatePlaneRig(playerRig, dt, t, player.throttle, player.mode === 'air');\n",
    "    if (!player.crashed) updatePlaneRig(playerRig, dt, t, player.throttle, player.mode === 'air');\n",
)

swap(
    "    title.textContent = 'LANDING COMPLETE';\n",
    "    title.textContent = p.mode === 'crashed' ? 'LANDING FAILED' : 'LANDING COMPLETE';\n",
)

swap(
    "text.textContent = 'Nice work. Wait for the result.';\n",
    "    text.textContent = p.mode === 'crashed' ? ('You crashed: ' + (p.crashReason || 'RACE OVER').toLowerCase() + '.') : 'Nice work. Wait for the result.';\n",
)

p.write_text(s, encoding='utf-8')
print('Patched src/game.js OK')
