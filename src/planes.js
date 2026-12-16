import * as THREE from 'three';
import { GEAR, damp } from './config.js';

export const PLANE_LIVERIES = {
  skyhawk: { body: '#f5efe0', accent: '#ff8a1f', secondary: '#1c9aa8', trim: '#1b2733', metal: '#aeb6c0', glass: '#15324a' },
  sparrow: { body: '#e23b3b', accent: '#fff0d8', secondary: '#1b2b4b', trim: '#141a24', metal: '#c3ccd6', glass: '#12263d' },
  comet: { body: '#1c5bd8', accent: '#ffd23f', secondary: '#f2f6fb', trim: '#0e1a33', metal: '#cdd6e2', glass: '#0d2138' },
  thunderbolt: { body: '#b8c2cc', accent: '#ffc400', secondary: '#1e242c', trim: '#1a1f26', metal: '#e2e8ee', glass: '#12263d' },
  phantom: { body: '#1c2430', accent: '#3fe7ff', secondary: '#2c3646', trim: '#0a0e15', metal: '#6d7786', glass: '#07131d', glow: true },
  vortex: { body: '#ff2e63', accent: '#ffffff', secondary: '#1a1f2b', trim: '#12161f', metal: '#c9d1db', glass: '#10202e' },
  albatross: { body: '#eef2f4', accent: '#1fb6a6', secondary: '#164f66', trim: '#0e2530', metal: '#b9c2cc', glass: '#12263d' },
  firefly: { body: '#23272f', accent: '#c6ff3d', secondary: '#f5f7fa', trim: '#101317', metal: '#c3ccd6', glass: '#15324a' },
  titan: { body: '#f2f5f9', accent: '#2f6fed', secondary: '#182a44', trim: '#0d1522', metal: '#c4ccd6', glass: '#0d2138' },
  nova: { body: '#3a2a66', accent: '#b26bff', secondary: '#e8ddff', trim: '#120c24', metal: '#8d879c', glass: '#09111f', glow: true },
  raven: { body: '#101618', accent: '#24e0c8', secondary: '#1e2b2e', trim: '#070b0c', metal: '#58636a', glass: '#07131d', glow: true },
  aurora: { body: '#e9eef7', accent: '#ffd23f', secondary: '#27455f', trim: '#0d1a2a', metal: '#cdd6e2', glass: '#12263d' },
  zephyr: { body: '#eaf6ff', accent: '#7df9ff', secondary: '#1a2c4a', trim: '#0c1728', metal: '#cfd9e6', glass: '#0d2138', glow: true },
  tiger: { body: '#ffb300', accent: '#1a1a1a', secondary: '#fff3d6', trim: '#1a1206', metal: '#d9c9a0', glass: '#12263d' },
  stardust: { body: '#1a1030', accent: '#ff5cf4', secondary: '#2a2050', trim: '#08040f', metal: '#8a7ab0', glass: '#0a0618', glow: true },
};

function std(color, o = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: o.roughness ?? 0.48,
    metalness: o.metalness ?? 0.22,
    emissive: o.emissive ?? 0x000000,
    emissiveIntensity: o.emissiveIntensity ?? 1,
    side: THREE.DoubleSide,
    transparent: !!o.transparent,
    opacity: o.opacity ?? 1,
  });
}

/* Tapered wing / fin slab. Extends from x = 0 to x = span, chord along Z, thickness along Y. */
function wingGeo(span, root, tip, sweep, thick) {
  const t = thick / 2;
  const v = [
    0, t, root / 2, 0, t, -root / 2, span, t, sweep + tip / 2, span, t, sweep - tip / 2,
    0, -t, root / 2, 0, -t, -root / 2, span, -t, sweep + tip / 2, span, -t, sweep - tip / 2,
  ];
  const idx = [
    0, 2, 3, 0, 3, 1,
    4, 7, 6, 4, 5, 7,
    0, 4, 6, 0, 6, 2,
    1, 3, 7, 1, 7, 5,
    0, 1, 5, 0, 5, 4,
    2, 6, 7, 2, 7, 3,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function addWings(parent, mat, o) {
  const g = wingGeo(o.span, o.root, o.tip, o.sweep ?? 0, o.thick ?? 0.12);
  const meshes = [];
  for (const side of [1, -1]) {
    const m = new THREE.Mesh(g, mat);
    m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
    m.scale.x = side;
    m.rotation.z = side * (o.dihedral ?? 0);
    parent.add(m);
    meshes.push(m);
  }
  return meshes;
}

function addChildWing(parentMesh, mat, o) {
  const m = new THREE.Mesh(wingGeo(o.span, o.root, o.tip, o.sweep ?? 0, o.thick ?? 0.08), mat);
  m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  m.rotation.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0);
  parentMesh.add(m);
  return m;
}

function addFin(parent, mat, o) {
  const g = wingGeo(o.height, o.root, o.tip, o.sweep ?? 0, o.thick ?? 0.12);
  const m = new THREE.Mesh(g, mat);
  m.rotation.z = Math.PI / 2 - (o.cant ?? 0);
  m.position.set(o.x ?? 0, o.y ?? 0, o.z ?? 0);
  parent.add(m);
  return m;
}

function lathe(profile, len, mat, segs = 16) {
  const pts = profile.map(([t, r]) => new THREE.Vector2(Math.max(r, 0.002), t * len));
  const g = new THREE.LatheGeometry(pts, segs);
  g.rotateX(Math.PI / 2);
  g.translate(0, 0, -len / 2);
  return new THREE.Mesh(g, mat);
}

function addCanopy(parent, rig, pos, scale) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 12), rig.mats.glass);
  m.scale.set(scale[0], scale[1], scale[2]);
  m.position.set(pos[0], pos[1], pos[2]);
  parent.add(m);
  return m;
}

function addProp(rig, parent, z, radius, blades, matSpinner) {
  const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.62, 12), matSpinner);
  spinner.rotation.x = Math.PI / 2;
  spinner.position.z = z + 0.24;
  parent.add(spinner);
  const group = new THREE.Group();
  group.position.z = z;
  parent.add(group);
  const bladeGeo = new THREE.BoxGeometry(0.22, radius, 0.07);
  for (let i = 0; i < blades; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / blades;
    const mesh = new THREE.Mesh(bladeGeo, rig.mats.blade);
    mesh.position.y = radius / 2;
    arm.add(mesh);
    group.add(arm);
  }
  const discMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 26), discMat);
  disc.visible = false;
  group.add(disc);
  rig.props.push({ group, disc, discMat });
}

function addJet(parent, rig, { x = 0, y = 0, z = 0, r = 0.4, len = 2.6, color = 0xff9a2e, core = 0xfff1c4 }) {
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.1, 0.8, 16, 1, true), rig.mats.metal);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(x, y, z);
  parent.add(nozzle);
  const dark = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.6, 16), rig.mats.trim);
  dark.rotation.x = Math.PI / 2;
  dark.position.set(x, y, z - 0.15);
  parent.add(dark);
  const mkFlame = (rad, length, col, opacity) => {
    const g = new THREE.ConeGeometry(rad, length, 12, 1, true);
    g.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const m = new THREE.Mesh(g, mat);
    m.position.set(x, y, z - 0.2 - length / 2);
    parent.add(m);
    rig.flames.push({ mesh: m, mat, len: length, phase: Math.random() * 6 });
    return m;
  };
  mkFlame(r * 0.92, len, color, 0.7);
  mkFlame(r * 0.5, len * 0.62, core, 0.9);
}

function addGear(rig, parent, x, z, r = 0.32, w = 0.2) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14), rig.mats.tire);
  wheel.rotation.z = Math.PI / 2;
  const y = -GEAR + r;
  wheel.position.set(x, y, z);
  parent.add(wheel);
  const top = -0.3;
  const len = Math.max(0.12, top - y);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 8), rig.mats.metal);
  strut.position.set(x, y + len / 2, z);
  parent.add(strut);
}

function addNav(rig, parent, x, y, z, color) {
  const mat = new THREE.MeshBasicMaterial({ color });
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), mat);
  m.position.set(x, y, z);
  parent.add(m);
  rig.navLights.push({ mesh: m, phase: Math.random() * 6 });
}

function makeRig(id, livery) {
  const group = new THREE.Group();
  const mats = {
    body: std(livery.body, { roughness: livery.glow ? 0.32 : 0.42, metalness: livery.metal ? 0.55 : 0.25 }),
    accent: std(livery.accent, {
      roughness: 0.4,
      metalness: 0.3,
      emissive: livery.glow ? livery.accent : 0x000000,
      emissiveIntensity: livery.glow ? 0.85 : 1,
    }),
    secondary: std(livery.secondary, { roughness: 0.5 }),
    trim: std(livery.trim, { roughness: 0.6, metalness: 0.35 }),
    metal: std(livery.metal || '#b9c2cc', { roughness: 0.3, metalness: 0.85 }),
    glass: std(livery.glass || '#15324a', { roughness: 0.08, metalness: 0.85 }),
    tire: std('#111418', { roughness: 0.9, metalness: 0.05 }),
    blade: std('#1b1f26', { roughness: 0.5, metalness: 0.4 }),
  };
  return { id, kind: 'jet', group, mats, props: [], flames: [], navLights: [], propSpin: 0, flamePower: 0, livery };
}

/* ---------------------------- SKYHAWK ---------------------------- */
function buildSkyhawk(rig) {
  const g = rig.group;
  const len = 6.6;
  const profile = [[0, 0.06], [0.05, 0.26], [0.18, 0.5], [0.4, 0.64], [0.62, 0.66], [0.82, 0.56], [0.93, 0.4], [0.985, 0.22], [1, 0.02]];
  g.add(lathe(profile, len, rig.mats.body));
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.64, 1.05, 18, 1, true), rig.mats.accent);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 1.75;
  g.add(cowl);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.675, 0.675, 0.34, 18, 1, true), rig.mats.secondary);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = 0.1;
  g.add(stripe);

  const wings = addWings(g, rig.mats.body, { span: 4.9, root: 1.85, tip: 1.25, sweep: -0.1, thick: 0.16, y: 0.62, z: 0.75, dihedral: 0.02 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 0.6, root: 1.0, tip: 0.7, sweep: -0.16, thick: 0.18, x: 4.35, y: 0, z: 0.72 });
  }
  addWings(g, rig.mats.body, { span: 1.9, root: 0.95, tip: 0.6, sweep: -0.25, thick: 0.1, y: 0.28, z: -2.75 });
  addFin(g, rig.mats.accent, { height: 1.45, root: 1.5, tip: 0.65, sweep: -0.75, y: 0.3, z: -2.55 });
  addFin(g, rig.mats.secondary, { height: 0.26, root: 0.72, tip: 0.42, sweep: -0.38, y: 0.3 + 1.2, z: -2.55 - 0.62 });
  addCanopy(g, rig, [0, 0.5, 1.05], [0.42, 0.4, 0.95]);
  addProp(rig, g, len / 2 - 0.05, 1.35, 2, rig.mats.accent);
  addGear(rig, g, 0, 1.6, 0.26, 0.18);
  addGear(rig, g, 1.25, -0.3, 0.34, 0.22);
  addGear(rig, g, -1.25, -0.3, 0.34, 0.22);
  addNav(rig, g, -4.95, 0.72, 0.6, 0xff4b3e);
  addNav(rig, g, 4.95, 0.72, 0.6, 0x39e07a);
  addNav(rig, g, 0, 1.78, -3.0, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- SPARROW ---------------------------- */
function buildSparrow(rig) {
  const g = rig.group;
  const len = 6.0;
  const profile = [[0, 0.05], [0.05, 0.22], [0.18, 0.42], [0.4, 0.55], [0.62, 0.57], [0.82, 0.5], [0.93, 0.36], [0.985, 0.2], [1, 0.02]];
  g.add(lathe(profile, len, rig.mats.body));
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.585, 0.5, 0.9, 18, 1, true), rig.mats.accent);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 1.85;
  g.add(nose);
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.585, 0.585, 0.5, 18, 1, true), rig.mats.secondary);
  belly.rotation.x = Math.PI / 2;
  belly.position.z = -1.1;
  g.add(belly);

  const wings = addWings(g, rig.mats.body, { span: 4.5, root: 1.55, tip: 0.8, sweep: -0.55, thick: 0.13, y: -0.28, z: 0.5, dihedral: 0.05 });
  for (const w of wings) {
    addChildWing(w, rig.mats.secondary, { span: 0.8, root: 0.56, tip: 0.3, sweep: -0.32, thick: 0.08, x: 4.5, y: 0, z: -0.55, rz: Math.PI / 2 - 0.22 });
    addChildWing(w, rig.mats.accent, { span: 0.9, root: 0.5, tip: 0.3, sweep: -0.1, thick: 0.15, x: 2.4, y: 0.01, z: -0.18 });
  }
  addWings(g, rig.mats.body, { span: 1.75, root: 0.85, tip: 0.5, sweep: -0.3, thick: 0.1, y: 0.24, z: -2.5 });
  addFin(g, rig.mats.accent, { height: 1.3, root: 1.25, tip: 0.5, sweep: -0.8, y: 0.3, z: -2.25 });
  addFin(g, rig.mats.secondary, { height: 0.3, root: 0.56, tip: 0.3, sweep: -0.36, y: 1.48, z: -3.05 });
  addCanopy(g, rig, [0, 0.42, 0.85], [0.36, 0.36, 0.86]);
  addProp(rig, g, len / 2 - 0.05, 1.25, 3, rig.mats.accent);
  addGear(rig, g, 0, 1.35, 0.24, 0.16);
  addGear(rig, g, 1.15, -0.2, 0.3, 0.2);
  addGear(rig, g, -1.15, -0.2, 0.3, 0.2);
  addNav(rig, g, -4.55, -0.2, 0.25, 0xff4b3e);
  addNav(rig, g, 4.55, -0.2, 0.25, 0x39e07a);
  addNav(rig, g, 0, 1.6, -2.75, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- COMET ---------------------------- */
function buildComet(rig) {
  const g = rig.group;
  const len = 7.4;
  const profile = [[0, 0.1], [0.05, 0.34], [0.16, 0.58], [0.35, 0.68], [0.6, 0.68], [0.8, 0.56], [0.93, 0.4], [0.985, 0.24], [1, 0.03]];
  g.add(lathe(profile, len, rig.mats.body));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.69, 0.69, 0.5, 20, 1, true), rig.mats.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.25;
  g.add(band);
  const noseBand = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.36, 0.5, 18, 1, true), rig.mats.accent);
  noseBand.rotation.x = Math.PI / 2;
  noseBand.position.z = 2.95;
  g.add(noseBand);

  const wings = addWings(g, rig.mats.body, { span: 4.5, root: 2.4, tip: 0.9, sweep: -1.35, thick: 0.14, y: -0.25, z: 0.2, dihedral: -0.04 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 0.75, root: 0.66, tip: 0.3, sweep: -0.36, thick: 0.08, x: 4.5, y: 0, z: -1.35, rz: Math.PI / 2 - 0.25 });
    addChildWing(w, rig.mats.accent, { span: 0.5, root: 1.9, tip: 1.4, sweep: -0.14, thick: 0.155, x: 1.2, y: 0, z: -0.55, rz: 0 });
  }
  addWings(g, rig.mats.body, { span: 1.9, root: 1.1, tip: 0.45, sweep: -0.7, thick: 0.1, y: 0.22, z: -3.15 });
  addFin(g, rig.mats.body, { height: 2.1, root: 1.9, tip: 0.7, sweep: -1.1, y: 0.35, z: -2.55 });
  addFin(g, rig.mats.accent, { height: 0.55, root: 0.74, tip: 0.5, sweep: -0.3, y: 2.32, z: -3.58 });
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.22, 0.9), rig.mats.trim);
  intake.position.set(0, -0.34, 0.95);
  g.add(intake);
  addCanopy(g, rig, [0, 0.46, 1.35], [0.38, 0.36, 1.15]);
  addJet(g, rig, { x: 0, y: 0, z: -len / 2 + 0.1, r: 0.42, len: 2.6, color: 0xff9a2e, core: 0xfff1c4 });
  addGear(rig, g, 0, 1.9, 0.24, 0.16);
  addGear(rig, g, 1.15, -0.5, 0.34, 0.22);
  addGear(rig, g, -1.15, -0.5, 0.34, 0.22);
  addNav(rig, g, -4.55, -0.22, -0.5, 0xff4b3e);
  addNav(rig, g, 4.55, -0.22, -0.5, 0x39e07a);
  addNav(rig, g, 0, 2.5, -3.6, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- THUNDERBOLT ---------------------------- */
function buildThunderbolt(rig) {
  const g = rig.group;
  const len = 7.6;
  const profile = [[0, 0.08], [0.05, 0.32], [0.16, 0.58], [0.38, 0.76], [0.62, 0.78], [0.82, 0.64], [0.93, 0.44], [0.985, 0.26], [1, 0.03]];
  g.add(lathe(profile, len, rig.mats.body));
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.87, 0.8, 0.95, 20, 1, true), rig.mats.accent);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 2.95;
  g.add(cowl);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.795, 0.795, 0.55, 20, 1, true), rig.mats.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = -0.4;
  g.add(band);

  const wings = addWings(g, rig.mats.body, { span: 5.4, root: 2.1, tip: 1.25, sweep: -0.35, thick: 0.2, y: 0.05, z: 0.35, dihedral: 0.03 });
  for (const w of wings) {
    const tipWing = addChildWing(w, rig.mats.accent, { span: 1.0, root: 1.43, tip: 1.25, sweep: -0.07, thick: 0.21, x: 4.4, y: 0, z: 0.065, rz: 0 });
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.27, 1.5, 4, 10), rig.mats.trim);
    tank.rotation.x = Math.PI / 2;
    tank.position.set(1.25, 0.02, -0.3);
    tipWing.add(tank);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.275, 10, 8), rig.mats.accent);
    cap.position.set(1.25, 0.02, 1.0);
    tipWing.add(cap);
  }
  addWings(g, rig.mats.body, { span: 2.3, root: 1.05, tip: 0.65, sweep: -0.3, thick: 0.12, y: 0.3, z: -3.0 });
  addFin(g, rig.mats.accent, { height: 1.9, root: 1.75, tip: 0.95, sweep: -0.55, y: 0.38, z: -2.75 });
  addFin(g, rig.mats.secondary, { height: 0.3, root: 1.1, tip: 0.72, sweep: -0.12, y: 2.2, z: -3.24 });
  addCanopy(g, rig, [0, 0.56, 1.15], [0.46, 0.42, 1.15]);
  addProp(rig, g, len / 2 - 0.05, 1.7, 4, rig.mats.trim);
  addGear(rig, g, 0, 2.0, 0.3, 0.2);
  addGear(rig, g, 1.5, -0.4, 0.42, 0.3);
  addGear(rig, g, -1.5, -0.4, 0.42, 0.3);
  addNav(rig, g, -5.45, 0.2, -0.3, 0xff4b3e);
  addNav(rig, g, 5.45, 0.2, -0.3, 0x39e07a);
  addNav(rig, g, 0, 2.32, -3.2, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- PHANTOM X ---------------------------- */
function buildPhantom(rig) {
  const g = rig.group;
  const len = 8.0;
  const profile = [[0, 0.1], [0.04, 0.4], [0.14, 0.66], [0.34, 0.74], [0.6, 0.72], [0.82, 0.56], [0.94, 0.36], [1, 0.02]];
  g.add(lathe(profile, len, rig.mats.body));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.735, 0.735, 0.36, 20, 1, true), rig.mats.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.1;
  g.add(band);

  const wings = addWings(g, rig.mats.body, { span: 5.6, root: 3.8, tip: 0.5, sweep: -2.9, thick: 0.14, y: -0.12, z: -0.75, dihedral: -0.03 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 5.62, root: 0.32, tip: 0.2, sweep: -2.9, thick: 0.16, x: 0, y: 0, z: 0.99, rz: 0 });
  }
  addWings(g, rig.mats.body, { span: 1.6, root: 1.3, tip: 0.4, sweep: -0.65, thick: 0.08, y: -0.05, z: 1.9 });
  addFin(g, rig.mats.body, { height: 1.9, root: 1.8, tip: 0.6, sweep: -1.25, x: 1.05, y: 0.35, z: -2.2, cant: 0.32 });
  addFin(g, rig.mats.body, { height: 1.9, root: 1.8, tip: 0.6, sweep: -1.25, x: -1.05, y: 0.35, z: -2.2, cant: -0.32 });
  addFin(g, rig.mats.accent, { height: 0.34, root: 0.66, tip: 0.5, sweep: -0.28, x: 1.05 + 1.83 * Math.sin(0.32) + 0.02, y: 0.35 + 1.83 * Math.cos(0.32), z: -3.42, cant: 0.32 });
  addFin(g, rig.mats.accent, { height: 0.34, root: 0.66, tip: 0.5, sweep: -0.28, x: -1.05 - 1.83 * Math.sin(0.32) - 0.02, y: 0.35 + 1.83 * Math.cos(0.32), z: -3.42, cant: -0.32 });
  for (const sx of [1, -1]) {
    const glow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 3.4), rig.mats.accent);
    glow.position.set(sx * 0.655, 0.12, 0.1);
    g.add(glow);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.46, 1.7), rig.mats.secondary);
    intake.position.set(sx * 0.72, -0.06, 0.55);
    g.add(intake);
  }
  addCanopy(g, rig, [0, 0.5, 1.7], [0.4, 0.34, 1.25]);
  addJet(g, rig, { x: 0.42, y: -0.02, z: -len / 2 + 0.08, r: 0.34, len: 3.0, color: 0x4de6ff, core: 0xeaffff });
  addJet(g, rig, { x: -0.42, y: -0.02, z: -len / 2 + 0.08, r: 0.34, len: 3.0, color: 0x4de6ff, core: 0xeaffff });
  addGear(rig, g, 0, 2.2, 0.24, 0.16);
  addGear(rig, g, 1.25, -0.8, 0.36, 0.24);
  addGear(rig, g, -1.25, -0.8, 0.36, 0.24);
  addNav(rig, g, -5.65, -0.28, -2.9, 0xff4b3e);
  addNav(rig, g, 5.65, -0.28, -2.9, 0x39e07a);
  addNav(rig, g, 0, 2.36, -3.45, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- VORTEX ---------------------------- */
function buildVortex(rig) {
  const g = rig.group;
  const len = 6.4;
  const profile = [[0, 0.06], [0.04, 0.28], [0.16, 0.44], [0.38, 0.52], [0.6, 0.56], [0.8, 0.56], [0.93, 0.42], [1, 0.05]];
  g.add(lathe(profile, len, rig.mats.body));
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 0.85, 18, 1, true), rig.mats.secondary);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 1.8;
  g.add(cowl);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.565, 0.565, 0.34, 18, 1, true), rig.mats.accent);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = 0.05;
  g.add(stripe);
  const wings = addWings(g, rig.mats.body, { span: 4.2, root: 1.5, tip: 0.62, sweep: -0.25, thick: 0.13, y: -0.3, z: 0.3, dihedral: -0.05 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 0.55, root: 0.66, tip: 0.4, sweep: -0.24, thick: 0.14, x: 4.2, y: 0, z: -0.25 });
    addChildWing(w, rig.mats.secondary, { span: 0.5, root: 0.5, tip: 0.3, sweep: -0.12, thick: 0.08, x: 4.72, y: 0, z: -0.3, rz: Math.PI / 2 - 0.2 });
  }
  addWings(g, rig.mats.body, { span: 1.6, root: 0.8, tip: 0.45, sweep: -0.3, thick: 0.09, y: 0.22, z: -2.7 });
  addFin(g, rig.mats.accent, { height: 1.35, root: 1.3, tip: 0.55, sweep: -0.8, y: 0.3, z: -2.5 });
  const intake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.9), rig.mats.trim);
  intake.position.set(0, -0.5, 1.2);
  g.add(intake);
  addCanopy(g, rig, [0, 0.4, 0.7], [0.34, 0.34, 0.88]);
  addProp(rig, g, len / 2 - 0.05, 1.32, 4, rig.mats.accent);
  addGear(rig, g, 0, -2.5, 0.14, 0.1);
  addGear(rig, g, 1.05, 0.55, 0.28, 0.18);
  addGear(rig, g, -1.05, 0.55, 0.28, 0.18);
  addNav(rig, g, -4.2, -0.3, 0.0, 0xff4b3e);
  addNav(rig, g, 4.2, -0.3, 0.0, 0x39e07a);
  addNav(rig, g, 0, 1.45, -3.05, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- ALBATROSS ---------------------------- */
function buildAlbatross(rig) {
  const g = rig.group;
  const len = 7.0;
  const profile = [[0, 0.06], [0.04, 0.26], [0.15, 0.46], [0.36, 0.6], [0.58, 0.64], [0.8, 0.6], [0.93, 0.44], [1, 0.04]];
  g.add(lathe(profile, len, rig.mats.body));
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.6, 0.8, 18, 1, true), rig.mats.accent);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 2.0;
  g.add(cowl);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.615, 0.615, 0.3, 18, 1, true), rig.mats.secondary);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.3;
  g.add(band);
  const wings = addWings(g, rig.mats.body, { span: 5.5, root: 1.75, tip: 0.9, sweep: -0.15, thick: 0.15, y: 0.66, z: 0.8, dihedral: 0.03 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 0.85, root: 0.96, tip: 0.55, sweep: -0.18, thick: 0.16, x: 5.5, y: 0, z: -0.15 });
    addChildWing(w, rig.mats.secondary, { span: 0.5, root: 0.8, tip: 0.4, sweep: -0.1, thick: 0.17, x: 1.6, y: 0, z: -0.03 });
  }
  for (const sx of [1, -1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), rig.mats.metal);
    strut.position.set(sx * 1.55, 0.16, 0.55);
    strut.rotation.z = sx * 0.22;
    g.add(strut);
  }
  addWings(g, rig.mats.body, { span: 2.1, root: 1.0, tip: 0.55, sweep: -0.3, thick: 0.1, y: 0.32, z: -2.75 });
  addFin(g, rig.mats.accent, { height: 1.6, root: 1.5, tip: 0.65, sweep: -0.8, y: 0.36, z: -2.55 });
  addCanopy(g, rig, [0, 0.5, 1.3], [0.4, 0.36, 1.05]);
  addProp(rig, g, len / 2 - 0.05, 1.45, 3, rig.mats.accent);
  // twin floats resting on the ground line
  for (const sx of [1, -1]) {
    const float = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 4.6, 6, 12), rig.mats.secondary);
    float.rotation.x = Math.PI / 2;
    float.position.set(sx * 1.25, -GEAR + 0.4, 0.25);
    g.add(float);
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.7, 12), rig.mats.accent);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(sx * 1.25, -GEAR + 0.4, 3.05);
    g.add(nose);
    for (const sz of [1.3, -0.8]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), rig.mats.metal);
      strut.position.set(sx * 1.25, -0.82, sz);
      strut.rotation.x = sz > 0 ? 0.32 : -0.32;
      g.add(strut);
    }
  }
  addNav(rig, g, -5.5, 0.7, 0.6, 0xff4b3e);
  addNav(rig, g, 5.5, 0.7, 0.6, 0x39e07a);
  addNav(rig, g, 0, 1.95, -3.15, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- FIREFLY ---------------------------- */
function buildFirefly(rig) {
  const g = rig.group;
  const len = 5.4;
  const profile = [[0, 0.06], [0.05, 0.28], [0.2, 0.46], [0.45, 0.55], [0.7, 0.58], [0.88, 0.56], [1, 0.5]];
  g.add(lathe(profile, len, rig.mats.body));
  const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.58, 0.95, 18, 1, true), rig.mats.accent);
  cowl.rotation.x = Math.PI / 2;
  cowl.position.z = 1.9;
  g.add(cowl);
  const cowlFront = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.09, 8, 20), rig.mats.secondary);
  cowlFront.position.z = 2.38;
  g.add(cowlFront);
  const lower = addWings(g, rig.mats.body, { span: 3.8, root: 1.1, tip: 0.9, sweep: 0.0, thick: 0.14, y: -0.48, z: 0.45 });
  for (const w of lower) addChildWing(w, rig.mats.accent, { span: 0.55, root: 0.95, tip: 0.78, sweep: 0.0, thick: 0.155, x: 3.82, y: 0, z: 0 });
  const upper = addWings(g, rig.mats.body, { span: 3.9, root: 1.2, tip: 1.0, sweep: 0.0, thick: 0.15, y: 0.82, z: 0.72 });
  for (const w of upper) addChildWing(w, rig.mats.accent, { span: 0.55, root: 1.05, tip: 0.86, sweep: 0.0, thick: 0.165, x: 3.92, y: 0, z: 0 });
  for (const sx of [1, -1]) {
    for (const sz of [0.85, 0.12]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), rig.mats.metal);
      strut.position.set(sx * 1.45, 0.17, sz);
      g.add(strut);
    }
    const cabane = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 8), rig.mats.metal);
    cabane.position.set(sx * 0.42, 0.42, 0.72);
    cabane.rotation.z = sx * -0.42;
    g.add(cabane);
  }
  addWings(g, rig.mats.body, { span: 1.7, root: 0.86, tip: 0.55, sweep: -0.2, thick: 0.1, y: 0.2, z: -2.2 });
  addFin(g, rig.mats.accent, { height: 1.35, root: 1.25, tip: 0.6, sweep: -0.4, y: 0.28, z: -2.0 });
  addFin(g, rig.mats.secondary, { height: 0.26, root: 0.72, tip: 0.4, sweep: -0.25, y: 1.42, z: -2.45 });
  addCanopy(g, rig, [0, 0.3, 0.2], [0.3, 0.28, 0.62]);
  addProp(rig, g, len / 2 - 0.05, 1.38, 2, rig.mats.accent);
  addGear(rig, g, 0, -2.25, 0.15, 0.1);
  addGear(rig, g, 0.98, 0.55, 0.34, 0.22);
  addGear(rig, g, -0.98, 0.55, 0.34, 0.22);
  addNav(rig, g, -3.9, 0.84, 0.72, 0xff4b3e);
  addNav(rig, g, 3.9, 0.84, 0.72, 0x39e07a);
  addNav(rig, g, 0, 1.62, -2.5, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- TITAN ---------------------------- */
function buildTitan(rig) {
  const g = rig.group;
  const len = 11.0;
  const profile = [[0, 0.1], [0.03, 0.3], [0.1, 0.5], [0.26, 0.64], [0.45, 0.7], [0.68, 0.7], [0.84, 0.66], [0.94, 0.54], [1, 0.34]];
  g.add(lathe(profile, len, rig.mats.body));
  const noseCap = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), rig.mats.body);
  noseCap.position.z = len / 2 - 0.02;
  noseCap.scale.z = 1.25;
  g.add(noseCap);
  const tailCap = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), rig.mats.body);
  tailCap.position.z = -len / 2 + 0.02;
  g.add(tailCap);
  for (const z of [1.9, -0.9]) {
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.705, 0.705, 0.42, 22, 1, true), rig.mats.accent);
    band.rotation.x = Math.PI / 2;
    band.position.z = z;
    g.add(band);
  }
  const cock = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.24, 0.5), rig.mats.glass);
  cock.position.set(0, 0.34, len / 2 - 0.55);
  g.add(cock);
  const wings = addWings(g, rig.mats.body, { span: 6.6, root: 2.6, tip: 0.9, sweep: -1.5, thick: 0.2, y: -0.12, z: 0.35, dihedral: 0.04 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 0.6, root: 0.86, tip: 0.6, sweep: -0.22, thick: 0.19, x: 6.6, y: 0, z: -1.5 });
    addChildWing(w, rig.mats.secondary, { span: 0.8, root: 0.62, tip: 0.5, sweep: -0.14, thick: 0.2, x: 1.2, y: 0, z: -0.95 });
    for (const ex of [2.0, 4.15]) {
      const grp = new THREE.Group();
      grp.position.set(ex, -0.42, 0.35 + (-1.5 * ex) / 6.6 + 0.62);
      const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.3, 1.8, 14), rig.mats.accent);
      nac.rotation.x = Math.PI / 2;
      grp.add(nac);
      const lip = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 0.28, 14, 1, true), rig.mats.metal);
      lip.rotation.x = Math.PI / 2;
      lip.position.z = 0.8;
      grp.add(lip);
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 1.0), rig.mats.trim);
      pylon.position.set(0, 0.3, -0.25);
      grp.add(pylon);
      addProp(rig, grp, 0.9, 0.92, 4, rig.mats.metal);
      w.add(grp);
    }
  }
  addWings(g, rig.mats.body, { span: 2.5, root: 1.2, tip: 0.62, sweep: -0.55, thick: 0.12, y: 0.3, z: -4.75 });
  addFin(g, rig.mats.accent, { height: 2.5, root: 2.2, tip: 1.0, sweep: -1.0, y: 0.42, z: -4.45 });
  addFin(g, rig.mats.secondary, { height: 0.4, root: 1.1, tip: 0.7, sweep: -0.34, y: 2.7, z: -5.32 });
  addGear(rig, g, 0, 4.3, 0.26, 0.18);
  addGear(rig, g, 1.5, -0.5, 0.46, 0.34);
  addGear(rig, g, -1.5, -0.5, 0.46, 0.34);
  addNav(rig, g, -6.6, -0.06, -1.4, 0xff4b3e);
  addNav(rig, g, 6.6, -0.06, -1.4, 0x39e07a);
  addNav(rig, g, 0, 3.0, -5.45, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- NOVA ---------------------------- */
function buildNova(rig) {
  const g = rig.group;
  const len = 8.2;
  const profile = [[0, 0.07], [0.03, 0.28], [0.12, 0.48], [0.32, 0.6], [0.58, 0.64], [0.8, 0.58], [0.93, 0.44], [1, 0.06]];
  g.add(lathe(profile, len, rig.mats.body));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.645, 0.645, 0.4, 20, 1, true), rig.mats.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.2;
  g.add(band);
  const wings = addWings(g, rig.mats.body, { span: 4.4, root: 2.2, tip: 0.7, sweep: 1.05, thick: 0.13, y: -0.2, z: -0.35, dihedral: -0.04 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 4.42, root: 0.3, tip: 0.2, sweep: 1.05, thick: 0.15, x: 0, y: 0, z: 0.95 });
    addChildWing(w, rig.mats.secondary, { span: 0.6, root: 0.72, tip: 0.4, sweep: 1.05, thick: 0.14, x: 4.42, y: 0, z: 0 });
    addChildWing(w, rig.mats.accent, { span: 0.55, root: 0.5, tip: 0.28, sweep: 0.3, thick: 0.1, x: 4.42, y: 0, z: -0.1, rz: Math.PI / 2 - 0.35 });
  }
  const canards = addWings(g, rig.mats.body, { span: 1.35, root: 0.75, tip: 0.32, sweep: -0.18, thick: 0.08, y: 0.16, z: 2.35 });
  for (const w of canards) addChildWing(w, rig.mats.accent, { span: 0.3, root: 0.38, tip: 0.2, sweep: -0.18, thick: 0.09, x: 1.35, y: 0, z: 0 });
  for (const sx of [1, -1]) {
    addFin(g, rig.mats.body, { height: 1.75, root: 1.5, tip: 0.56, sweep: -0.9, x: sx * 0.92, y: 0.32, z: -2.55, cant: sx * 0.28 });
    addFin(g, rig.mats.accent, { height: 0.34, root: 0.6, tip: 0.44, sweep: -0.26, x: sx * (0.92 + 1.62 * Math.sin(0.28)), y: 0.32 + 1.62 * Math.cos(0.28), z: -3.43, cant: sx * 0.28 });
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.4), rig.mats.secondary);
    intake.position.set(sx * 0.68, -0.08, 0.9);
    g.add(intake);
  }
  addCanopy(g, rig, [0, 0.44, 1.5], [0.38, 0.34, 1.12]);
  addJet(g, rig, { x: 0.38, y: -0.02, z: -len / 2 + 0.1, r: 0.34, len: 2.9, color: 0xb07aff, core: 0xf3e6ff });
  addJet(g, rig, { x: -0.38, y: -0.02, z: -len / 2 + 0.1, r: 0.34, len: 2.9, color: 0xb07aff, core: 0xf3e6ff });
  addGear(rig, g, 0, 2.3, 0.24, 0.16);
  addGear(rig, g, 1.15, -0.7, 0.34, 0.24);
  addGear(rig, g, -1.15, -0.7, 0.34, 0.24);
  addNav(rig, g, -4.4, -0.18, 0.9, 0xff4b3e);
  addNav(rig, g, 4.4, -0.18, 0.9, 0x39e07a);
  addNav(rig, g, 0, 2.42, -3.8, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- RAVEN ---------------------------- */
function buildRaven(rig) {
  const g = rig.group;
  const len = 6.6;
  const body = lathe([[0, 0.05], [0.06, 0.36], [0.2, 0.78], [0.45, 0.95], [0.7, 0.86], [0.88, 0.58], [0.97, 0.3], [1, 0.04]], len, rig.mats.body);
  body.scale.y = 0.42;
  g.add(body);
  const wings = addWings(g, rig.mats.body, { span: 6.4, root: 5.0, tip: 0.5, sweep: -3.4, thick: 0.17, y: -0.02, z: -0.35, dihedral: -0.03 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 6.4, root: 0.42, tip: 0.22, sweep: -5.55, thick: 0.185, x: 0, y: 0, z: 2.29 });
    addChildWing(w, rig.mats.accent, { span: 0.6, root: 0.86, tip: 0.42, sweep: -0.28, thick: 0.09, x: 6.4, y: 0, z: -3.4, rz: Math.PI / 2 - 0.3 });
  }
  const spine = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 3.0), rig.mats.accent);
  spine.position.set(0, 0.36, 0.1);
  g.add(spine);
  addCanopy(g, rig, [0, 0.3, 1.5], [0.44, 0.2, 1.15]);
  addJet(g, rig, { x: 0.48, y: 0.0, z: -len / 2 + 0.15, r: 0.32, len: 2.6, color: 0x36f0e0, core: 0xeafffb });
  addJet(g, rig, { x: -0.48, y: 0.0, z: -len / 2 + 0.15, r: 0.32, len: 2.6, color: 0x36f0e0, core: 0xeafffb });
  addGear(rig, g, 0, 1.9, 0.24, 0.16);
  addGear(rig, g, 1.3, -0.8, 0.32, 0.22);
  addGear(rig, g, -1.3, -0.8, 0.32, 0.22);
  addNav(rig, g, -6.4, 0.0, -2.0, 0xff4b3e);
  addNav(rig, g, 6.4, 0.0, -2.0, 0x39e07a);
  addNav(rig, g, 0, 0.55, -0.9, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- AURORA ---------------------------- */
function buildAurora(rig) {
  const g = rig.group;
  const len = 7.2;
  const profile = [[0, 0.06], [0.04, 0.28], [0.15, 0.46], [0.38, 0.58], [0.62, 0.6], [0.82, 0.54], [0.94, 0.38], [1, 0.04]];
  g.add(lathe(profile, len, rig.mats.body));
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.605, 0.605, 0.4, 20, 1, true), rig.mats.accent);
  stripe.rotation.x = Math.PI / 2;
  stripe.position.z = 0.1;
  g.add(stripe);
  for (const sx of [1, -1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.2, 5.4, 12), rig.mats.body);
    boom.rotation.x = Math.PI / 2;
    boom.position.set(sx * 2.0, 0.06, -0.5);
    g.add(boom);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), rig.mats.accent);
    cap.position.set(sx * 2.0, 0.06, 2.2);
    g.add(cap);
  }
  const front = addWings(g, rig.mats.body, { span: 3.0, root: 1.25, tip: 0.5, sweep: -0.3, thick: 0.14, y: 0.2, z: 1.2, dihedral: 0.02 });
  for (const w of front) addChildWing(w, rig.mats.accent, { span: 0.55, root: 0.72, tip: 0.36, sweep: -0.34, thick: 0.15, x: 2.96, y: 0, z: -0.3 });
  const rear = addWings(g, rig.mats.body, { span: 3.0, root: 1.15, tip: 0.46, sweep: -0.55, thick: 0.13, y: 0.2, z: -2.15, dihedral: 0.02 });
  for (const w of rear) addChildWing(w, rig.mats.accent, { span: 0.5, root: 0.64, tip: 0.3, sweep: -0.6, thick: 0.14, x: 2.96, y: 0, z: -0.55 });
  for (const sx of [1, -1]) {
    addFin(g, rig.mats.accent, { height: 1.15, root: 1.2, tip: 0.5, sweep: -0.45, x: sx * 2.0, y: 0.2, z: -2.55 });
    addJet(g, rig, { x: sx * 2.0, y: 0.06, z: -3.05, r: 0.22, len: 2.2, color: 0xffc94d, core: 0xfff6d8 });
  }
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.34, 12, 34), rig.mats.accent);
  ring.scale.set(1.08, 0.66, 1);
  ring.position.set(0, 0.35, -0.35);
  g.add(ring);
  addCanopy(g, rig, [0, 0.4, 1.55], [0.36, 0.34, 1.0]);
  addProp(rig, g, len / 2 - 0.05, 1.2, 3, rig.mats.accent);
  addGear(rig, g, 0, 2.0, 0.24, 0.16);
  addGear(rig, g, 1.2, -0.4, 0.32, 0.22);
  addGear(rig, g, -1.2, -0.4, 0.32, 0.22);
  addGear(rig, g, 2.0, -2.0, 0.24, 0.18);
  addGear(rig, g, -2.0, -2.0, 0.24, 0.18);
  addNav(rig, g, -3.0, 0.24, 1.0, 0xff4b3e);
  addNav(rig, g, 3.0, 0.24, 1.0, 0x39e07a);
  addNav(rig, g, 0, 1.98, -0.35, 0xffffff);
  rig.kind = 'prop';
}

/* ---------------------------- ZEPHYR ---------------------------- */
function buildZephyr(rig) {
  const g = rig.group;
  const len = 8.2;
  const profile = [[0, 0.06], [0.05, 0.26], [0.16, 0.46], [0.38, 0.6], [0.62, 0.6], [0.82, 0.48], [0.94, 0.32], [1, 0.03]];
  g.add(lathe(profile, len, rig.mats.body));
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.605, 0.605, 0.42, 20, 1, true), rig.mats.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.2;
  g.add(band);
  const wings = addWings(g, rig.mats.body, { span: 5.8, root: 1.75, tip: 0.55, sweep: -0.9, thick: 0.12, y: 0.0, z: -0.35, dihedral: 0.08 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 5.8, root: 0.34, tip: 0.16, sweep: -2.42, thick: 0.14, x: 0, y: 0, z: 0.72 });
    addChildWing(w, rig.mats.accent, { span: 0.7, root: 0.6, tip: 0.3, sweep: -0.42, thick: 0.09, x: 5.8, y: 0, z: -0.9, rz: Math.PI / 2 - 0.3 });
  }
  const canards = addWings(g, rig.mats.accent, { span: 1.6, root: 0.8, tip: 0.34, sweep: -0.22, thick: 0.08, y: 0.14, z: 2.5 });
  for (const w of canards) addChildWing(w, rig.mats.accent, { span: 0.4, root: 0.36, tip: 0.2, sweep: -0.22, thick: 0.09, x: 1.6, y: 0, z: 0 });
  addFin(g, rig.mats.body, { height: 1.9, root: 1.6, tip: 0.56, sweep: -1.0, y: 0.34, z: -2.75 });
  addFin(g, rig.mats.accent, { height: 0.36, root: 0.62, tip: 0.46, sweep: -0.3, y: 2.2, z: -3.72 });
  addCanopy(g, rig, [0, 0.46, 1.7], [0.4, 0.36, 1.5]);
  addJet(g, rig, { x: 0, y: 0, z: -len / 2 + 0.1, r: 0.38, len: 2.7, color: 0x7df9ff, core: 0xf0ffff });
  addGear(rig, g, 0, 2.3, 0.24, 0.16);
  addGear(rig, g, 1.2, -0.6, 0.34, 0.22);
  addGear(rig, g, -1.2, -0.6, 0.34, 0.22);
  addNav(rig, g, -5.8, 0.0, 0.5, 0xff4b3e);
  addNav(rig, g, 5.8, 0.0, 0.5, 0x39e07a);
  addNav(rig, g, 0, 2.32, -3.7, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- TIGER SHARK ---------------------------- */
function buildTiger(rig) {
  const g = rig.group;
  const len = 8.4;
  const profile = [[0, 0.1], [0.05, 0.36], [0.15, 0.62], [0.36, 0.74], [0.6, 0.72], [0.8, 0.58], [0.93, 0.38], [0.985, 0.22], [1, 0.03]];
  g.add(lathe(profile, len, rig.mats.body));
  for (const z of [1.9, 1.1, 0.3, -0.5]) {
    const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.61, 0.63, 0.22, 20, 1, true), rig.mats.accent);
    stripe.rotation.x = Math.PI / 2;
    stripe.position.z = z;
    g.add(stripe);
  }
  const wings = addWings(g, rig.mats.body, { span: 4.8, root: 2.1, tip: 0.72, sweep: -1.0, thick: 0.14, y: -0.22, z: 0.1, dihedral: -0.03 });
  for (const w of wings) {
    for (const x of [1.3, 2.6]) addChildWing(w, rig.mats.accent, { span: 0.32, root: 1.5, tip: 1.0, sweep: -0.42, thick: 0.155, x, y: 0, z: 0 });
    addChildWing(w, rig.mats.trim, { span: 0.34, root: 0.7, tip: 0.4, sweep: -0.3, thick: 0.16, x: 4.8, y: 0, z: -1.0, rz: Math.PI / 2 - 0.28 });
  }
  addWings(g, rig.mats.body, { span: 1.9, root: 1.0, tip: 0.5, sweep: -0.6, thick: 0.1, y: 0.26, z: -3.3 });
  for (const sx of [1, -1]) {
    addFin(g, rig.mats.body, { height: 1.8, root: 1.55, tip: 0.56, sweep: -0.95, x: sx * 0.85, y: 0.32, z: -2.65, cant: sx * 0.24 });
    addFin(g, rig.mats.accent, { height: 0.34, root: 0.6, tip: 0.42, sweep: -0.28, x: sx * (0.85 + 1.66 * Math.sin(0.24)), y: 0.32 + 1.66 * Math.cos(0.24), z: -3.5, cant: sx * 0.24 });
  }
  addCanopy(g, rig, [0, 0.48, 1.85], [0.38, 0.35, 1.1]);
  addJet(g, rig, { x: 0.36, y: 0, z: -len / 2 + 0.1, r: 0.34, len: 3.0, color: 0xffa733, core: 0xfff0cc });
  addJet(g, rig, { x: -0.36, y: 0, z: -len / 2 + 0.1, r: 0.34, len: 3.0, color: 0xffa733, core: 0xfff0cc });
  addGear(rig, g, 0, 2.3, 0.24, 0.16);
  addGear(rig, g, 1.2, -0.7, 0.35, 0.24);
  addGear(rig, g, -1.2, -0.7, 0.35, 0.24);
  addNav(rig, g, -4.8, -0.2, -0.2, 0xff4b3e);
  addNav(rig, g, 4.8, -0.2, -0.2, 0x39e07a);
  addNav(rig, g, 0, 2.4, -3.6, 0xffffff);
  rig.kind = 'jet';
}

/* ---------------------------- STARDUST ---------------------------- */
function buildStardust(rig) {
  const g = rig.group;
  const len = 8.6;
  const profile = [[0, 0.04], [0.06, 0.24], [0.2, 0.42], [0.42, 0.56], [0.64, 0.58], [0.84, 0.46], [0.95, 0.28], [1, 0.03]];
  g.add(lathe(profile, len, rig.mats.body));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.3, 12), rig.mats.accent);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = len / 2 + 0.5;
  g.add(nose);
  const wings = addWings(g, rig.mats.body, { span: 6.0, root: 2.0, tip: 0.5, sweep: -1.9, thick: 0.13, y: -0.08, z: -0.5, dihedral: -0.05 });
  for (const w of wings) {
    addChildWing(w, rig.mats.accent, { span: 6.0, root: 0.3, tip: 0.14, sweep: -3.55, thick: 0.15, x: 0, y: 0, z: 1.32 });
    addChildWing(w, rig.mats.secondary, { span: 0.75, root: 0.56, tip: 0.28, sweep: -0.35, thick: 0.1, x: 6.0, y: 0, z: -1.9, rz: Math.PI / 2 - 0.3 });
  }
  addFin(g, rig.mats.body, { height: 2.0, root: 1.7, tip: 0.5, sweep: -1.15, y: 0.34, z: -2.9 });
  addFin(g, rig.mats.accent, { height: 0.4, root: 0.6, tip: 0.48, sweep: -0.34, y: 2.3, z: -4.0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.16, 12, 28), rig.mats.accent);
  ring.position.set(0, 0, -len / 2 + 0.05);
  g.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.1, 10, 24), rig.mats.secondary);
  ring2.position.set(0, 0, -len / 2 + 0.05);
  g.add(ring2);
  addCanopy(g, rig, [0, 0.42, 1.8], [0.36, 0.34, 1.25]);
  addJet(g, rig, { x: 0, y: 0, z: -len / 2 + 0.12, r: 0.42, len: 3.2, color: 0xff5cf4, core: 0xffe6ff });
  addGear(rig, g, 0, 2.4, 0.24, 0.16);
  addGear(rig, g, 1.25, -0.7, 0.34, 0.22);
  addGear(rig, g, -1.25, -0.7, 0.34, 0.22);
  addNav(rig, g, -6.0, -0.06, -2.4, 0xff4b3e);
  addNav(rig, g, 6.0, -0.06, -2.4, 0x39e07a);
  addNav(rig, g, 0, 2.42, -4.0, 0xffffff);
  rig.kind = 'jet';
}

const BUILDERS = {
  skyhawk: buildSkyhawk,
  sparrow: buildSparrow,
  comet: buildComet,
  thunderbolt: buildThunderbolt,
  phantom: buildPhantom,
  vortex: buildVortex,
  albatross: buildAlbatross,
  firefly: buildFirefly,
  titan: buildTitan,
  nova: buildNova,
  raven: buildRaven,
  aurora: buildAurora,
  zephyr: buildZephyr,
  tiger: buildTiger,
  stardust: buildStardust,
};

export function buildPlane(id, liveryOverride = null) {
  const base = PLANE_LIVERIES[id] || PLANE_LIVERIES.skyhawk;
  const livery = liveryOverride ? { ...base, ...liveryOverride } : base;
  const rig = makeRig(id, livery);
  (BUILDERS[id] || buildSkyhawk)(rig);
  rig.group.traverse((o) => {
    if (o.isMesh) {
      const m = o.material;
      o.castShadow = !(m && m.transparent && m.opacity < 0.6) && !(m && m.blending === THREE.AdditiveBlending);
      o.receiveShadow = false;
    }
  });
  return rig;
}

export function updatePlaneRig(rig, dt, time, power = 0, airborne = false) {
  const p = Math.max(0, Math.min(1, power));
  if (rig.props.length) {
    rig.propSpin += dt * (5 + p * 48) * (airborne ? 1 : 0.75);
    for (const prop of rig.props) {
      prop.group.rotation.z = rig.propSpin;
      const show = p > 0.08;
      if (prop.disc.visible !== show) prop.disc.visible = show;
      prop.discMat.opacity = 0.04 + p * 0.15;
    }
  }
  rig.flamePower = damp(rig.flamePower, p, 9, dt);
  for (const f of rig.flames) {
    const visible = rig.flamePower > 0.06;
    if (f.mesh.visible !== visible) f.mesh.visible = visible;
    if (visible) {
      const flicker = 0.92 + Math.sin(time * 42 + f.phase) * 0.08;
      const wide = 0.7 + rig.flamePower * 0.35;
      f.mesh.scale.set(wide, wide, (0.25 + rig.flamePower * 0.95) * flicker);
      f.mat.opacity = 0.25 + rig.flamePower * 0.6;
    }
  }
  for (const n of rig.navLights) {
    const s = 0.8 + Math.abs(Math.sin(time * 2.2 + n.phase)) * 0.55;
    n.mesh.scale.setScalar(s);
  }
}

export function disposeRig(rig) {
  if (!rig) return;
  rig.group.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
    }
  });
  Object.values(rig.mats).forEach((m) => m.dispose && m.dispose());
}
