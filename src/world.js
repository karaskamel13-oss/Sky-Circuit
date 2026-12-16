import * as THREE from 'three';
import { RWY, WORLD } from './config.js';

const SUN_DIR = new THREE.Vector3(-0.35, 0.28, 0.9).normalize();
const HORIZON = 0xffd9b0;

/* ------------------------------ SKY ------------------------------ */
function makeSky(radius = 5200) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      topColor: { value: new THREE.Color('#0a2a62') },
      midColor: { value: new THREE.Color('#3f7fc9') },
      lowColor: { value: new THREE.Color('#9cc9ef') },
      horizonColor: { value: new THREE.Color('#ffd9b0') },
      sunDir: { value: SUN_DIR.clone() },
      sunColor: { value: new THREE.Color('#fff1c9') },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vDir;
      uniform vec3 topColor, midColor, lowColor, horizonColor, sunDir, sunColor;
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(horizonColor, lowColor, smoothstep(-0.02, 0.10, h));
        col = mix(col, midColor, smoothstep(0.08, 0.38, h));
        col = mix(col, topColor, smoothstep(0.34, 0.95, h));
        col = mix(vec3(0.62, 0.72, 0.82), col, smoothstep(-0.25, 0.0, h));
        float sun = max(dot(d, normalize(sunDir)), 0.0);
        float air = exp(-max(h, 0.0) * 11.0);
        col = mix(col, horizonColor, air * 0.18);
        col += sunColor * (pow(sun, 700.0) * 2.4 + pow(sun, 28.0) * 0.30 + pow(sun, 5.0) * 0.075);
        float wisps = sin(d.x * 118.0 + d.z * 31.0 + sin(d.z * 42.0) * 2.0) * 0.5 + 0.5;
        float cloudBand = smoothstep(0.10, 0.30, h) * (1.0 - smoothstep(0.40, 0.58, h));
        float cloudMask = smoothstep(0.76, 0.93, wisps) * cloudBand;
        col = mix(col, mix(horizonColor, vec3(0.96, 0.98, 1.0), smoothstep(0.0, 0.35, h)), cloudMask * 0.16);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 18), mat);
}

/* ------------------------------ SEA ------------------------------ */
function makeSea() {
  const geo = new THREE.PlaneGeometry(7000, 7000, 64, 64);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      deep: { value: new THREE.Color('#06466f') },
      shallow: { value: new THREE.Color('#1ba7b8') },
      foam: { value: new THREE.Color('#e8fbff') },
      horizon: { value: new THREE.Color(HORIZON) },
      sunDir: { value: SUN_DIR.clone() },
      sunColor: { value: new THREE.Color('#fff1c9') },
    },
    vertexShader: `
      uniform float time;
      varying vec3 vW;
      varying vec3 vNormal;
      varying float vWave;
      void main() {
        vec3 p = position;
        float a = p.x * 0.018 + p.z * 0.013 + time * 0.52;
        float b = -p.x * 0.012 + p.z * 0.026 - time * 0.37;
        float c = p.x * 0.041 + p.z * 0.034 + time * 0.72;
        float wa = sin(a) * 0.78;
        float wb = sin(b) * 0.40;
        float wc = sin(c) * 0.12;
        float w = wa + wb + wc;
        float dx = cos(a) * 0.78 * 0.018 - cos(b) * 0.40 * 0.012 + cos(c) * 0.12 * 0.041;
        float dz = cos(a) * 0.78 * 0.013 + cos(b) * 0.40 * 0.026 + cos(c) * 0.12 * 0.034;
        p.y += w;
        vWave = w;
        vW = p;
        vNormal = normalize(vec3(-dx, 1.0, -dz));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      uniform vec3 deep, shallow, foam, horizon, sunDir, sunColor;
      varying vec3 vW;
      varying vec3 vNormal;
      varying float vWave;
      void main() {
        vec3 nrm = normalize(vNormal);
        float broad = sin(vW.x * 0.018 + vW.z * 0.013 + time * 0.52);
        float cross = sin(-vW.x * 0.012 + vW.z * 0.026 - time * 0.37);
        float ripple = sin(vW.x * 0.19 + vW.z * 0.13 + time * 1.35) * 0.035;
        float ripple2 = sin(-vW.x * 0.11 + vW.z * 0.23 - time * 1.08) * 0.025;
        vec3 detailNormal = normalize(nrm + vec3(-ripple * 0.19 + ripple2 * 0.11, 0.0, -ripple * 0.13 - ripple2 * 0.23));
        float light = clamp((broad + cross + 2.0) * 0.25, 0.0, 1.0);
        vec3 col = mix(deep, shallow, smoothstep(0.08, 0.92, light));
        float shoreRange = length(vec2(vW.x * 0.92, (vW.z + 24.0) * 0.60));
        float lagoon = 1.0 - smoothstep(245.0, 535.0, shoreRange);
        col = mix(col, shallow, lagoon * 0.62);
        col = mix(col * 0.90, col * 1.12, smoothstep(-0.2, 1.1, vWave));
        vec3 viewDir = normalize(cameraPosition - vW);
        vec3 halfVec = normalize(viewDir + normalize(sunDir));
        float facingSun = max(dot(detailNormal, halfVec), 0.0);
        float spec = pow(facingSun, 100.0) * 0.55;
        float glint = pow(facingSun, 320.0) * (0.25 + 0.75 * smoothstep(-0.15, 0.8, ripple + ripple2));
        col += sunColor * (spec + glint * 1.4);
        float crest = smoothstep(0.88, 1.18, vWave + ripple * 4.0);
        col = mix(col, foam, crest * 0.10);
        float fresnel = pow(1.0 - max(dot(detailNormal, viewDir), 0.0), 4.0);
        vec3 reflectedSky = mix(shallow, horizon, smoothstep(0.02, 0.65, reflect(-viewDir, detailNormal).y));
        col = mix(col, reflectedSky, fresnel * 0.34);
        float dist = length(cameraPosition - vW);
        float f = smoothstep(1400.0, 3600.0, dist);
        col = mix(col, horizon, f * 0.94);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  return new THREE.Mesh(geo, mat);
}

/* ---------------------------- RUNWAY ---------------------------- */
function runwayTexture() {
  const W = 512, H = 4096;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d');
  const zToY = (z) => ((z - RWY.zMin) / (RWY.zMax - RWY.zMin)) * H;
  const mToPxY = H / (RWY.zMax - RWY.zMin);
  const mToPxX = W / (RWY.halfW * 2);

  c.fillStyle = '#2c3138';
  c.fillRect(0, 0, W, H);
  // asphalt grain
  for (let i = 0; i < 9000; i++) {
    const g = 38 + Math.floor(Math.random() * 26);
    c.fillStyle = `rgba(${g},${g + 3},${g + 7},${0.25 + Math.random() * 0.25})`;
    const s = 1 + Math.random() * 3;
    c.fillRect(Math.random() * W, Math.random() * H, s, s * (2 + Math.random() * 5));
  }
  // darker shoulders
  c.fillStyle = 'rgba(15,18,22,0.55)';
  c.fillRect(0, 0, 0.05 * W, H);
  c.fillRect(0.95 * W, 0, 0.05 * W, H);
  // edge lines
  c.fillStyle = '#f3f1e8';
  c.fillRect(0.07 * W, 0, 0.014 * W, H);
  c.fillRect(0.916 * W, 0, 0.014 * W, H);

  // centerline dashes (skip the landing zone stretch near the top)
  for (let z = RWY.zMin + 12; z < RWY.zMax - 10; z += 30) {
    c.fillRect(W / 2 - 0.011 * W, zToY(z), 0.022 * W, 16 * mToPxY);
  }

  // threshold piano keys at both ends
  const keyW = 0.028 * W, keyGap = 0.022 * W, keyStartX = W / 2 - (4 * keyW + 3 * keyGap) / 2;
  for (const end of [RWY.zMin, RWY.zMax]) {
    const dir = end === RWY.zMin ? 1 : -1;
    for (let i = 0; i < 4; i++) {
      const x = keyStartX + i * (keyW + keyGap);
      const y0 = zToY(end + dir * 4);
      c.fillRect(x, Math.min(y0, y0 + dir * 15 * mToPxY), keyW, 15 * mToPxY);
    }
  }
  // runway numbers (18 at the north end where landing starts, 36 at the south end)
  const drawNumber = (text, z, flip) => {
    c.save();
    c.translate(W / 2, zToY(z));
    if (flip) c.rotate(Math.PI);
    c.fillStyle = '#f3f1e8';
    c.font = `900 ${Math.floor(0.32 * W)}px "Barlow Condensed", Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, 0);
    c.restore();
  };
  drawNumber('18', RWY.zMin + 42, false);
  drawNumber('36', RWY.zMax - 46, true);

  // touchdown zone markers on the landing half
  c.fillStyle = '#f3f1e8';
  for (const z of [-322, -292, -262]) {
    for (const sx of [-1, 1]) {
      c.fillRect(W / 2 + sx * 0.11 * W - 0.018 * W, zToY(z), 0.036 * W, 13 * mToPxY);
      c.fillRect(W / 2 + sx * 0.2 * W - 0.018 * W, zToY(z), 0.036 * W, 13 * mToPxY);
    }
  }
  // aiming point blocks
  for (const sx of [-1, 1]) {
    c.fillRect(W / 2 + sx * 0.14 * W - 0.024 * W, zToY(-333), 0.048 * W, 26 * mToPxY);
  }
  // yellow taxi lines near the far end
  c.strokeStyle = 'rgba(255,200,40,0.85)';
  c.lineWidth = 0.012 * W;
  c.beginPath();
  c.moveTo(0.5 * W, zToY(165));
  c.lineTo(0.5 * W, zToY(165) + 30);
  c.moveTo(0.5 * W, zToY(165));
  c.lineTo(0.5 * W + 0.36 * W, zToY(165) - 26 * mToPxY);
  c.stroke();

  // start / finish checkered band
  const fy = zToY(RWY.finishZ);
  const bandH = 5 * mToPxY;
  const cols = 16, rows = 2;
  const x0 = 0.07 * W, x1 = 0.93 * W;
  const cw = (x1 - x0) / cols, ch = bandH / rows;
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      c.fillStyle = (r + k) % 2 === 0 ? '#f5f3ec' : '#16191d';
      c.fillRect(x0 + k * cw, fy - bandH / 2 + r * ch, cw + 0.5, ch + 0.5);
    }
  }
  // lettering
  const drawText = (text, z, size, color) => {
    c.save();
    c.translate(W / 2, zToY(z));
    c.rotate(-Math.PI / 2);
    c.fillStyle = color;
    c.font = `800 ${size}px "Barlow Condensed", Arial, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, 0, 0);
    c.restore();
  };
  drawText('SKY CIRCUIT', 40, 0.34 * W, 'rgba(245,243,236,0.85)');
  drawText('LANDING ZONE', -320, 0.13 * W, 'rgba(245,243,236,0.35)');

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function makeRunway() {
  const len = RWY.zMax - RWY.zMin;
  const geo = new THREE.PlaneGeometry(RWY.halfW * 2, len);
  geo.rotateX(-Math.PI / 2);
  const tex = runwayTexture();
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0.02 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, WORLD.RUNWAY_Y, (RWY.zMin + RWY.zMax) / 2);
  mesh.receiveShadow = true;
  return mesh;
}

/* ---------------------------- ISLAND ---------------------------- */
function polyShape(poly, scale, cx, cz) {
  const s = new THREE.Shape();
  poly.forEach(([x, z], i) => {
    const X = cx + (x - cx) * scale;
    const Z = cz + (z - cz) * scale;
    if (i === 0) s.moveTo(X, -Z);
    else s.lineTo(X, -Z);
  });
  s.closePath();
  return s;
}

function extrudeIsland(poly, scale, depth) {
  const geo = new THREE.ExtrudeGeometry(polyShape(poly, scale, 20, -20), { depth, bevelEnabled: false, curveSegments: 1 });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

function makeIsland(map) {
  const group = new THREE.Group();
  const beachMat = new THREE.MeshStandardMaterial({ color: map.beach, roughness: 1 });
  const beach = new THREE.Mesh(extrudeIsland(map.poly, 1.06, WORLD.ISLAND_Y - 1.1), beachMat);
  beach.receiveShadow = true;
  group.add(beach);
  const topMat = new THREE.MeshStandardMaterial({ color: map.grass, roughness: 1 });
  const sideMat = new THREE.MeshStandardMaterial({ color: map.side, roughness: 1 });
  const main = new THREE.Mesh(extrudeIsland(map.poly, 1.0, WORLD.ISLAND_Y), [topMat, sideMat]);
  main.receiveShadow = true;
  group.add(main);

  // hills around the airfield
  const hillMat = new THREE.MeshStandardMaterial({ color: map.hill, roughness: 1 });
  const hillMat2 = new THREE.MeshStandardMaterial({ color: map.hill2, roughness: 1 });
  const hillGeo = new THREE.SphereGeometry(1, 18, 12);
  map.hills.forEach(([x, z, r, h], i) => {
    const m = new THREE.Mesh(hillGeo, i % 2 ? hillMat : hillMat2);
    m.scale.set(r, h, r * 0.85);
    m.position.set(x, WORLD.ISLAND_Y - 0.6, z);
    m.receiveShadow = true;
    group.add(m);
  });

  // runway pad (slight sand border around strip)
  const pad = new THREE.Mesh(
    new THREE.PlaneGeometry(RWY.halfW * 2 + 9, RWY.zMax - RWY.zMin + 18),
    new THREE.MeshStandardMaterial({ color: map.pad, roughness: 1 })
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(0, WORLD.ISLAND_Y + 0.02, (RWY.zMin + RWY.zMax) / 2);
  pad.receiveShadow = true;
  group.add(pad);

  group.add(makeRunway());
  group.add(makeRunwayLights());
  group.add(makeBuildings());
  group.add(makePalms());
  return group;
}

function disposeGroup(group) {
  group.traverse((o) => {
    if (o.isMesh) {
      if (o.geometry) o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if (m.map) m.map.dispose();
        m.dispose();
      }
    }
  });
}

function makeRunwayLights() {
  const group = new THREE.Group();
  const geo = new THREE.SphereGeometry(0.26, 8, 6);
  const white = new THREE.MeshBasicMaterial({ color: 0xfff6d8 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xffb84a });
  const red = new THREE.MeshBasicMaterial({ color: 0xff5040 });
  const y = WORLD.RUNWAY_Y + 0.35;
  for (let z = RWY.zMin; z <= RWY.zMax; z += 26) {
    for (const sx of [-1, 1]) {
      const m = new THREE.Mesh(geo, (Math.round((z - RWY.zMin) / 26) % 2) ? white : amber);
      m.position.set(sx * (RWY.halfW + 0.9), y, z);
      group.add(m);
    }
  }
  // approach lighting north of the landing threshold
  for (let i = 0; i < 6; i++) {
    const z = RWY.zMin - 12 - i * 12;
    const m = new THREE.Mesh(geo, i === 5 ? red : white);
    m.position.set(0, WORLD.RUNWAY_Y + 0.6, z);
    group.add(m);
    if (i % 2 === 0) {
      for (const sx of [-1, 1]) {
        const w = new THREE.Mesh(geo, white);
        w.position.set(sx * 5.5, WORLD.RUNWAY_Y + 0.6, z);
        group.add(w);
      }
    }
  }
  // finish gantry posts at the start / finish line
  const postMat = new THREE.MeshStandardMaterial({ color: '#e9eef5', roughness: 0.5, metalness: 0.4 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.5 });
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 9, 10), postMat);
    post.position.set(sx * (RWY.halfW + 1.4), WORLD.RUNWAY_Y + 4.5, RWY.finishZ);
    post.castShadow = true;
    group.add(post);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), stripeMat);
    cap.position.set(sx * (RWY.halfW + 1.4), WORLD.RUNWAY_Y + 9.2, RWY.finishZ);
    group.add(cap);
  }
  return group;
}

function makeBuildings() {
  const group = new THREE.Group();
  const base = WORLD.ISLAND_Y;
  const wallMat = new THREE.MeshStandardMaterial({ color: '#d5dce4', roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#27455f', roughness: 0.6 });
  const doorMat = new THREE.MeshStandardMaterial({ color: '#ff8a1f', roughness: 0.55, metalness: 0.2 });
  const darkDoor = new THREE.MeshStandardMaterial({ color: '#182430', roughness: 0.8 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#14344f', roughness: 0.1, metalness: 0.8 });

  // hangars (right of the runway, south of the start line)
  for (let i = 0; i < 3; i++) {
    const z = -330 + i * 36;
    const body = new THREE.Mesh(new THREE.BoxGeometry(22, 9.5, 28), wallMat);
    body.position.set(52, base + 4.75, z);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(23.5, 1.6, 29.5), roofMat);
    roof.position.set(52, base + 10.2, z);
    roof.castShadow = true;
    group.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(18, 7.2), i === 1 ? doorMat : darkDoor);
    door.rotation.y = -Math.PI / 2;
    door.position.set(52 - 11.06, base + 3.8, z);
    group.add(door);
  }
  // terminal
  const term = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 30), wallMat);
  term.position.set(58, base + 2.7, -192);
  term.castShadow = true;
  term.receiveShadow = true;
  group.add(term);
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.9, 31.5), roofMat);
  termRoof.position.set(58, base + 5.7, -192);
  group.add(termRoof);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(24, 2.6), glassMat);
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(50.95, base + 3.0, -192);
  group.add(glass);

  // control tower
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(7, 13, 7), wallMat);
  towerBase.position.set(46, base + 6.5, -152);
  towerBase.castShadow = true;
  group.add(towerBase);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 4.6, 5, 16), glassMat);
  cab.position.set(46, base + 15.5, -152);
  cab.castShadow = true;
  group.add(cab);
  const cabRoof = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 0.9, 16), roofMat);
  cabRoof.position.set(46, base + 18.4, -152);
  group.add(cabRoof);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 6, 8), roofMat);
  mast.position.set(46, base + 21.8, -152);
  group.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff5040 }));
  beacon.position.set(46, base + 24.9, -152);
  group.add(beacon);
  return group;
}

function makePalm(x, z, s, rot) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: '#8a6238', roughness: 1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: '#3f8a4e', roughness: 1, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: '#54a55e', roughness: 1, flatShading: true });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22 * s, 0.42 * s, 5.4 * s, 7), trunkMat);
  trunk.position.y = 2.7 * s;
  trunk.rotation.z = 0.08;
  trunk.castShadow = true;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.set(-0.25 * s, 5.4 * s, 0);
  const leafGeo = new THREE.ConeGeometry(0.85 * s, 4.2 * s, 5);
  for (let i = 0; i < 6; i++) {
    const leaf = new THREE.Mesh(leafGeo, i % 2 ? leafMat : leafMat2);
    leaf.rotation.z = Math.PI / 2 - 0.42;
    leaf.rotation.y = (i * Math.PI * 2) / 6;
    leaf.position.set(Math.cos(-(i * Math.PI * 2) / 6) * 1.7 * s, 0.1 * s, Math.sin(-(i * Math.PI * 2) / 6) * 1.7 * s);
    leaf.scale.set(0.55, 1, 0.55);
    leaf.castShadow = true;
    crown.add(leaf);
  }
  const nut = new THREE.Mesh(new THREE.SphereGeometry(0.42 * s, 8, 6), trunkMat);
  nut.position.y = -0.1 * s;
  crown.add(nut);
  g.add(crown);
  g.position.set(x, WORLD.ISLAND_Y, z);
  g.rotation.y = rot;
  return g;
}

function makePalms() {
  const group = new THREE.Group();
  const spots = [
    [35, -320, 1.1], [40, -276, 1.0], [38, -238, 1.15], [36, -190, 1.0], [66, -168, 1.1],
    [36, -128, 1.0], [64, -140, 1.2], [34, -70, 1.0], [36, 10, 1.1], [60, 30, 1.15],
    [-34, -300, 1.0], [-40, -215, 1.15], [-34, -130, 1.05], [-42, -30, 1.1], [-38, 70, 1.0],
    [-42, 170, 1.12], [-32, 260, 1.0], [38, 120, 1.1], [36, 230, 1.05], [70, 90, 1.15],
  ];
  spots.forEach(([x, z, s], i) => group.add(makePalm(x, z, s, i * 1.3)));
  return group;
}

/* -------------------------- SCENERY -------------------------- */
function makeCloud(x, y, z, s, mat = null, shadeMat = null) {
  const g = new THREE.Group();
  const topMaterial = mat || new THREE.MeshLambertMaterial({ color: 0xf8fbff });
  const lowerMaterial = shadeMat || new THREE.MeshLambertMaterial({ color: 0xcbd8e3 });
  const geo = new THREE.SphereGeometry(1, 18, 12);
  const upperPuffs = [
    [0, 1.0, 0, 8.5], [9, 0.2, 1, 7.0], [-9, 0.0, -1, 6.8],
    [4, 3.2, -3, 6.1], [-4, 2.8, 4, 5.8], [15, 1.2, -3, 4.8], [-15, 0.8, 2, 4.6],
    [1, 4.0, 1, 4.2], [10, 2.4, 4, 4.4], [-10, 2.0, -5, 4.1],
  ];
  const underPuffs = [[-7, -1.8, 0, 5.6], [2, -2.2, -1, 6.7], [10, -1.8, 2, 5.0], [0, -1.3, 5, 4.6]];
  for (const [px, py, pz, r] of upperPuffs) {
    const m = new THREE.Mesh(geo, topMaterial);
    m.position.set(px, py, pz);
    m.scale.set(r, r * 0.54, r * 0.82);
    g.add(m);
  }
  for (const [px, py, pz, r] of underPuffs) {
    const m = new THREE.Mesh(geo, lowerMaterial);
    m.position.set(px, py, pz);
    m.scale.set(r, r * 0.42, r * 0.78);
    g.add(m);
  }
  g.position.set(x, y, z);
  g.scale.setScalar(s);
  return g;
}

function makeBalloon(x, y, z, color, color2) {
  const g = new THREE.Group();
  const env = new THREE.Mesh(new THREE.SphereGeometry(7, 18, 14), new THREE.MeshStandardMaterial({ color, roughness: 0.7 }));
  env.scale.set(1, 1.16, 1);
  env.position.y = 6;
  g.add(env);
  const band = new THREE.Mesh(new THREE.TorusGeometry(7.04, 0.45, 8, 26), new THREE.MeshStandardMaterial({ color: color2, roughness: 0.7 }));
  band.rotation.x = Math.PI / 2;
  band.position.y = 6;
  g.add(band);
  const top = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.4, 14), new THREE.MeshStandardMaterial({ color: color2, roughness: 0.7 }));
  top.position.y = 14;
  g.add(top);
  const basket = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), new THREE.MeshStandardMaterial({ color: '#7a5632', roughness: 0.9 }));
  basket.position.y = 0;
  g.add(basket);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.4, 5), new THREE.MeshStandardMaterial({ color: '#3a2c1e' }));
    rope.position.set(sx * 0.9, 2.1, sz * 0.9);
    g.add(rope);
  }
  g.position.set(x, y - 6, z);
  return g;
}

function makeMountainGeometry(radius, height, seed, baseColor) {
  const segments = 24;
  const ringScales = [1.0, 0.82, 0.62, 0.40, 0.18];
  const ringHeights = [0.0, 0.14, 0.32, 0.56, 0.80];
  const positions = [];
  const colors = [];
  const indices = [];
  const base = new THREE.Color(baseColor);
  const rock = new THREE.Color('#586e72');
  const summit = new THREE.Color(height > 175 ? '#b7c5c5' : '#617477');
  const pushVertex = (x, y, z, elevation) => {
    positions.push(x, y, z);
    const col = base.clone().lerp(rock, THREE.MathUtils.smoothstep(elevation, 0.18, 0.68));
    if (height > 175) col.lerp(summit, THREE.MathUtils.smoothstep(elevation, 0.82, 0.99));
    colors.push(col.r, col.g, col.b);
  };

  for (let ring = 0; ring < ringScales.length; ring++) {
    for (let i = 0; i < segments; i++) {
      const a = (i / segments) * Math.PI * 2;
      const ridge = 0.5 + 0.5 * Math.sin(a * (2 + seed % 3) + seed * 1.7);
      const rough = 0.96 + 0.04 * Math.sin(a * 5 + seed) + 0.02 * Math.sin(a * 9 + seed * 2);
      const peak = ring === 4 ? (ridge - 0.5) * 0.15 : 0;
      const rr = radius * ringScales[ring] * rough;
      const elev = ringHeights[ring] + peak;
      pushVertex(Math.cos(a) * rr, height * elev, Math.sin(a) * rr * 0.78, elev);
    }
  }

  for (let ring = 0; ring < ringScales.length - 1; ring++) {
    for (let i = 0; i < segments; i++) {
      const a = ring * segments + i;
      const b = ring * segments + (i + 1) % segments;
      const c = (ring + 1) * segments + i;
      const d = (ring + 1) * segments + (i + 1) % segments;
      indices.push(a, c, b, b, c, d);
    }
  }
  const centerIndex = positions.length / 3;
  pushVertex(0, height * 0.78, 0, 0.78);
  for (let i = 0; i < segments; i++) indices.push(segments * 4 + i, centerIndex, segments * 4 + (i + 1) % segments);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeDistantIsland(x, z, r, h, color) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false });
  const seed = Math.round((Math.abs(x) + Math.abs(z)) % 17);
  const mountain = new THREE.Mesh(makeMountainGeometry(r, h, seed, color), mat);
  mountain.position.y = -4;
  mountain.castShadow = true;
  mountain.receiveShadow = true;
  g.add(mountain);
  const ridgeColor = new THREE.Color(color).multiplyScalar(0.88);
  const ridges = [
    [-0.42, 0.22, 0.48, 0.56], [0.40, -0.18, 0.52, 0.68], [0.05, 0.40, 0.34, 0.50],
  ];
  ridges.forEach(([ox, oz, scale, rise], i) => {
    const ridge = new THREE.Mesh(makeMountainGeometry(r * scale, h * rise, seed + i + 1, ridgeColor), mat);
    ridge.position.set(r * ox, -4, r * oz * 0.78);
    ridge.castShadow = true;
    ridge.receiveShadow = true;
    g.add(ridge);
  });
  const skirt = new THREE.Mesh(new THREE.SphereGeometry(r * 1.15, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3d7d6e', roughness: 1 }));
  skirt.scale.set(1, 0.16, 0.78);
  g.add(skirt);
  g.position.set(x, 0, z);
  return g;
}

function makeBoat(x, z, rot, color) {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 7.2), new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
  hull.position.y = 0.7;
  g.add(hull);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 8, 6), new THREE.MeshStandardMaterial({ color: '#d9c8a6' }));
  mast.position.set(0, 4.8, 0.4);
  g.add(mast);
  const sailGeo = new THREE.BufferGeometry();
  sailGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 1.4, 0.7, 0, 8.4, 0.7, 0, 1.4, -3.2], 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, new THREE.MeshStandardMaterial({ color: '#f7f3e8', roughness: 0.8, side: THREE.DoubleSide }));
  g.add(sail);
  g.position.set(x, 0.1, z);
  g.rotation.y = rot;
  return g;
}

/* ---------------------------- RACE WORLD ---------------------------- */
export function buildRaceWorld() {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc7d8e6, 700, 3200);

  const sky = makeSky();
  scene.add(sky);
  const sea = makeSea();
  scene.add(sea);
  let island = null;
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xf8fbff, emissive: 0x34485b, emissiveIntensity: 0.20 });
  const cloudShadeMat = new THREE.MeshLambertMaterial({ color: 0xd5e0e8, emissive: 0x405468, emissiveIntensity: 0.14 });

  // clouds around the course
  const clouds = [];
  const cloudSpots = [
    [260, 150, 120, 2.4], [-320, 165, 180, 2.8], [-640, 175, -120, 2.6], [-260, 160, -720, 2.5],
    [260, 175, -560, 2.7], [520, 170, -180, 2.4], [-820, 185, 360, 2.9], [140, 190, 480, 2.5],
    [-560, 200, 620, 3.0], [640, 190, 420, 2.6], [-80, 205, -880, 2.9], [860, 200, -520, 2.8],
  ];
  cloudSpots.forEach(([x, y, z, s], i) => {
    const c = makeCloud(x, y, z, s, cloudMat, cloudShadeMat);
    c.userData.baseX = x;
    c.userData.phase = i;
    clouds.push(c);
    scene.add(c);
  });

  // hot air balloons
  const balloons = [
    makeBalloon(150, 92, 170, '#ff8a1f', '#fff0d6'),
    makeBalloon(-230, 112, -160, '#2aa7b8', '#f4fbff'),
    makeBalloon(240, 122, -330, '#e23b3b', '#ffe7c2'),
    makeBalloon(-320, 88, 320, '#7b5cd6', '#ffe27a'),
    makeBalloon(-650, 128, 120, '#f4c430', '#1c3f6e'),
  ];
  balloons.forEach((b, i) => { b.userData.baseY = b.position.y; b.userData.phase = i; scene.add(b); });

  // distant islands / volcanoes
  const farIslands = [
    [-1000, -1350, 260, 180, '#4f7d72'], [1250, -900, 280, 150, '#567f6d'], [900, 1050, 220, 115, '#5b8a6b'],
    [-820, 1150, 200, 95, '#5f8c72'], [-1550, 250, 240, 135, '#50796f'], [1450, -350, 200, 190, '#4b7570'],
    [250, -1650, 230, 110, '#5a8874'],
  ];
  farIslands.forEach(([x, z, r, h, col]) => scene.add(makeDistantIsland(x, z, r, h, col)));

  // sailboats
  const boats = [
    makeBoat(150, 40, 0.5, '#1d3f6b'), makeBoat(-170, -60, -0.8, '#c9452e'), makeBoat(90, -200, 0.2, '#f0e9d8'),
    makeBoat(-120, 170, 1.2, '#2a7f8f'), makeBoat(260, -70, -0.4, '#d98c2b'), makeBoat(-360, -90, 0.9, '#e8e3d6'),
  ];
  boats.forEach((b, i) => { b.userData.phase = i; scene.add(b); });

  const hemi = new THREE.HemisphereLight(0xd6ecff, 0x2f6f7d, 1.15);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d4, 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 520;
  sun.shadow.camera.left = -90;
  sun.shadow.camera.right = 90;
  sun.shadow.camera.top = 90;
  sun.shadow.camera.bottom = -90;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.5;
  scene.add(sun);
  scene.add(sun.target);

  function setMap(map) {
    SUN_DIR.set(map.sunDir[0], map.sunDir[1], map.sunDir[2]).normalize();
    const su = sky.material.uniforms;
    su.topColor.value.set(map.sky.top);
    su.midColor.value.set(map.sky.mid);
    su.lowColor.value.set(map.sky.low);
    su.horizonColor.value.set(map.sky.horizon);
    su.sunColor.value.set(map.sky.sun);
    su.sunDir.value.copy(SUN_DIR);
    const eu = sea.material.uniforms;
    eu.deep.value.set(map.sea.deep);
    eu.shallow.value.set(map.sea.shallow);
    eu.foam.value.set(map.sea.foam);
    eu.horizon.value.set(map.sea.horizon);
    eu.sunColor.value.set(map.sunColor);
    eu.sunDir.value.copy(SUN_DIR);
    scene.fog.color.set(map.fog.color);
    scene.fog.near = map.fog.near;
    scene.fog.far = map.fog.far;
    hemi.color.set(map.hemiSky);
    hemi.groundColor.set(map.hemiGround);
    hemi.intensity = map.hemiInt;
    sun.color.set(map.sunColor);
    sun.intensity = map.sunInt;
    cloudMat.color.set(map.cloud);
    cloudShadeMat.color.copy(cloudMat.color).multiplyScalar(0.74);
    cloudMat.emissive.copy(cloudMat.color).multiplyScalar(0.10);
    cloudShadeMat.emissive.copy(cloudMat.color).multiplyScalar(0.13);
    if (island) {
      scene.remove(island);
      disposeGroup(island);
    }
    island = makeIsland(map);
    scene.add(island);
  }

  function update(dt, time, focus) {
    sea.material.uniforms.time.value = time;
    if (focus) {
      sun.position.set(focus.x + SUN_DIR.x * 260, focus.y + SUN_DIR.y * 260 + 120, focus.z + SUN_DIR.z * 260);
      sun.target.position.set(focus.x, focus.y, focus.z);
      sun.target.updateMatrixWorld();
    }
    for (const c of clouds) {
      c.position.x = c.userData.baseX + Math.sin(time * 0.05 + c.userData.phase) * 14;
    }
    for (const b of balloons) {
      b.position.y = b.userData.baseY + Math.sin(time * 0.45 + b.userData.phase) * 1.6;
    }
    for (const b of boats) {
      b.position.y = 0.1 + Math.sin(time * 0.9 + b.userData.phase) * 0.25;
      b.rotation.z = Math.sin(time * 0.8 + b.userData.phase) * 0.04;
    }
  }

  return { scene, sun, update, setMap };
}

/* ---------------------------- SHOWCASE ---------------------------- */
export function buildShowcase() {
  const scene = new THREE.Scene();
  scene.add(makeSky(2200));
  const sea = makeSea();
  sea.material.uniforms.horizon.value.set('#ffd2a6');
  scene.add(sea);

  const hemi = new THREE.HemisphereLight(0xd6ecff, 0x285a70, 1.1);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff1dc, 2.6);
  key.position.set(18, 26, 22);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -18;
  key.shadow.camera.right = 18;
  key.shadow.camera.top = 18;
  key.shadow.camera.bottom = -18;
  key.shadow.camera.far = 80;
  scene.add(key);
  const rimA = new THREE.PointLight(0x54d7ff, 160, 60);
  rimA.position.set(-12, 6, -10);
  scene.add(rimA);
  const rimB = new THREE.PointLight(0xffa53a, 140, 60);
  rimB.position.set(13, 5, -8);
  scene.add(rimB);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(14, 15.5, 0.9, 48),
    new THREE.MeshStandardMaterial({ color: '#1a2636', roughness: 0.6, metalness: 0.4 })
  );
  pad.position.y = -0.45;
  pad.receiveShadow = true;
  scene.add(pad);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffb21f });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(14.2, 0.16, 8, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  scene.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: 0x54d7ff, transparent: true, opacity: 0.7 }));
  ring2.rotation.x = Math.PI / 2;
  ring2.position.y = 0.02;
  scene.add(ring2);
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(13.6, 48),
    new THREE.MeshBasicMaterial({ color: 0xffb21f, transparent: true, opacity: 0.07, depthWrite: false })
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  scene.add(glow);

  // distant silhouettes for depth
  const far = [
    [70, -120, 34, 22, '#4b7a6f'], [-90, -150, 42, 28, '#557f6d'], [130, -20, 26, 15, '#5a8872'], [-60, -260, 60, 36, '#4b7570'],
  ];
  far.forEach(([x, z, r, h, col]) => scene.add(makeDistantIsland(x, z, r, h, col)));
  const cloudA = makeCloud(-62, 43, -145, 1.35);
  const cloudB = makeCloud(72, 50, -190, 1.55);
  scene.add(cloudA, cloudB);

  const planeHolder = new THREE.Group();
  planeHolder.position.y = 0.9 + WORLD.GEAR + 0.12;
  scene.add(planeHolder);

  let rig = null;

  function setPlane(newRig) {
    if (rig) planeHolder.remove(rig.group);
    rig = newRig;
    planeHolder.add(rig.group);
    // make sure the model rests with wheels on the pad
    rig.group.position.set(0, -0.02, 0);
  }

  function update(dt, time) {
    sea.material.uniforms.time.value = time;
    planeHolder.rotation.y = time * 0.32 + 0.6;
    ring.rotation.z = time * 0.12;
    ring2.rotation.z = -time * 0.2;
    glow.material.opacity = 0.06 + Math.sin(time * 1.6) * 0.02;
    cloudA.position.x = -46 + Math.sin(time * 0.08) * 4;
    cloudB.position.x = 55 + Math.sin(time * 0.06 + 2) * 5;
  }

  return { scene, planeHolder, setPlane, update };
}
