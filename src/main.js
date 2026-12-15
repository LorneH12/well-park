// Well Park: a small park with a water well, three roads around it, cars and traffic lights.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ---------- renderer, camera, light ----------
const probe = document.createElement('canvas');
if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) {
  const m = document.createElement('div'); m.id = 'nogl';
  m.innerHTML = '<b>This browser has 3D graphics switched off.</b><br>In Chrome: Settings, System, turn on “Use graphics acceleration when available”, then Relaunch. Or open this page in another browser.';
  document.body.appendChild(m);
  throw new Error('WebGL unavailable');
}
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const SKY = new THREE.Color('#bfdcef');
scene.background = SKY;
scene.fog = new THREE.Fog(SKY, 110, 210);

const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.5, 600);
camera.position.set(58, 62, 78);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 0, 0);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.47;
controls.minDistance = 12; controls.maxDistance = 190;

scene.add(new THREE.HemisphereLight('#e8f4ff', '#6b7f4a', 1.15));
const sun = new THREE.DirectionalLight('#fff1d6', 2.4);
sun.position.set(50, 80, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -85, right: 85, top: 85, bottom: -85, near: 10, far: 220 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// ---------- helpers ----------
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const M = {
  grass: mat('#7fae55'), grassDark: mat('#6c9a47'), road: mat('#4a4d52', { roughness: 0.95 }),
  walk: mat('#cfc8b8'), line: mat('#f4f1e6'), yellow: mat('#f2c230'), path: mat('#d9c39a'),
  stone: mat('#9a948a'), stoneDark: mat('#7d776e'), wood: mat('#8a5a33'), woodDark: mat('#5e3b20'),
  roof: mat('#a2432f'), water: mat('#2f5f7a', { roughness: 0.15, metalness: 0.2 }),
  trunk: mat('#6b4a2e'), leaf: mat('#4f8a3a'), leaf2: mat('#5f9c40'), pole: mat('#3a3d40', { metalness: 0.4, roughness: 0.5 }),
  head: mat('#1f2224'), tyre: mat('#1b1b1b'), glass: mat('#2a3540', { roughness: 0.2, metalness: 0.3 }),
  bench: mat('#7a4f2c'), metal: mat('#55585c', { metalness: 0.5, roughness: 0.5 }),
};
function add(geo, m, x = 0, y = 0, z = 0, parent = scene, shadow = true) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z);
  o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
}
const v2 = (x, z) => new THREE.Vector2(x, z);
// flat polygon on the ground (points in x,z)
function flat(points, m, y) {
  const shape = new THREE.Shape(points.map(p => new THREE.Vector2(p.x, -p.y)));
  const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(g, m); o.position.y = y; o.receiveShadow = true; scene.add(o); return o;
}

// ---------- layout: three roads forming a triangle around the park ----------
const D = 24;            // distance from the well to each road's centre line
const HALF = 3.6;        // half road width (two lanes)
const LANE = 1.8;        // lane centre offset
const LEN = 120;         // roads run from s=-LEN to s=+LEN
const roads = [0, 1, 2].map(i => {
  const a = Math.PI / 2 + i * 2 * Math.PI / 3;          // outward normal angle
  const n = v2(Math.cos(a), Math.sin(a));
  const u = v2(-n.y, n.x);                               // road direction
  return { i, n, u, c: n.clone().multiplyScalar(D), stops: [] };
});
const at = (r, s, lat = 0) => r.c.clone().add(r.u.clone().multiplyScalar(s)).add(r.n.clone().multiplyScalar(lat));
// driver's right side for direction d along road r (as a lateral offset sign along n)
const rightSign = (r, d) => -d;     // lane for d=+1 sits on the inner side (-n), d=-1 on the outer side

// ground
const ground = new THREE.Mesh(new THREE.CircleGeometry(260, 64), M.grassDark);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// intersections: where road a meets road b
const SQ3 = Math.sqrt(3);
const inters = [];
for (let k = 0; k < 3; k++) {
  const a = roads[k], b = roads[(k + 1) % 3];
  // solve a.c + a.u*s = b.c + b.u*t
  const dx = b.c.x - a.c.x, dz = b.c.y - a.c.y;
  const det = a.u.x * -b.u.y - a.u.y * -b.u.x;
  const s = (dx * -b.u.y - dz * -b.u.x) / det;
  const t = (a.u.x * dz - a.u.y * dx) / det;
  const p = at(a, s);
  inters.push({ k, p, legs: [{ road: a, s }, { road: b, s: t }], phase: 0, time: k * 4.5, state: ['G', 'R'] });
}
const STOP = HALF / Math.sin(Math.PI / 3) + 1.6;   // stop line distance from the crossing point

// road surfaces, centre dashes, stop lines
roads.forEach((r, i) => {
  const y = 0.02 + i * 0.002;
  const g = new THREE.PlaneGeometry(LEN * 2, HALF * 2); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, M.road); m.receiveShadow = true;
  m.position.set(r.c.x, y, r.c.y); m.rotation.y = -Math.atan2(r.u.y, r.u.x); scene.add(m);
  // sidewalks either side
  for (const side of [-1, 1]) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(LEN * 2, 0.16, 2.2), M.walk);
    const p = at(r, 0, side * (HALF + 1.1)); w.position.set(p.x, 0.08, p.y);
    w.rotation.y = -Math.atan2(r.u.y, r.u.x); w.receiveShadow = true; scene.add(w);
  }
});
// clear sidewalks out of the crossings by drawing asphalt patches over them
inters.forEach(I => {
  const pts = [];
  const [A, B] = I.legs;
  const r = 2 * (HALF + 2.3) / Math.sin(Math.PI / 3) * 0.62;
  for (const [L, sgn] of [[A, 1], [B, 1], [A, -1], [B, -1]]) {
    const p = I.p.clone().add(L.road.u.clone().multiplyScalar(sgn * r)); pts.push(p);
  }
  const g = new THREE.CircleGeometry(HALF + 2.6 + 3.2, 24); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, M.road); m.position.set(I.p.x, 0.17, I.p.y); m.receiveShadow = true; scene.add(m);
});
const crossingNear = (r, s) => inters.some(I => I.legs.some(L => L.road === r && Math.abs(L.s - s) < STOP + 4.5));
roads.forEach(r => {
  for (let s = -LEN + 2; s < LEN; s += 6) {
    if (crossingNear(r, s)) continue;
    const d = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18).rotateX(-Math.PI / 2), M.yellow);
    const p = at(r, s); d.position.set(p.x, 0.2, p.y); d.rotation.y = -Math.atan2(r.u.y, r.u.x); scene.add(d);
  }
});

// ---------- the park (inside the triangle) ----------
const inner = D - HALF - 2.2;                     // inner edge of the inner sidewalk
const tri = rIn => [0, 1, 2].map(i => {
  const a = -Math.PI / 2 + i * 2 * Math.PI / 3;  // corners sit opposite each road's normal
  return v2(Math.cos(a) * rIn * 2, Math.sin(a) * rIn * 2);
});
flat(tri(inner + 0.01), M.walk, 0.03);
const parkCorners = tri(inner - 1.2);
flat(parkCorners, M.grass, 0.17);
// kerb
const kerbShape = tri(inner - 1.2);
for (let i = 0; i < 3; i++) {
  const a = kerbShape[i], b = kerbShape[(i + 1) % 3];
  const len = a.distanceTo(b), mid = a.clone().add(b).multiplyScalar(0.5);
  const k = add(new THREE.BoxGeometry(len, 0.32, 0.35), M.stoneDark, mid.x, 0.16, mid.y);
  k.rotation.y = -Math.atan2(b.y - a.y, b.x - a.x);
}
// paths from the well to each road (towards each side's middle) and a ring around the well
roads.forEach(r => {
  const len = inner - 1.2;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.2).rotateX(-Math.PI / 2), M.path);
  const mid = r.n.clone().multiplyScalar(len / 2);
  p.position.set(mid.x, 0.19, mid.y); p.rotation.y = -Math.atan2(r.n.y, r.n.x); p.receiveShadow = true; scene.add(p);
});
const ring = new THREE.Mesh(new THREE.RingGeometry(4.2, 6.4, 48).rotateX(-Math.PI / 2), M.path);
ring.position.y = 0.195; ring.receiveShadow = true; scene.add(ring);
const plaza = new THREE.Mesh(new THREE.CircleGeometry(4.2, 48).rotateX(-Math.PI / 2), M.walk);
plaza.position.y = 0.2; plaza.receiveShadow = true; scene.add(plaza);

// ---------- the well ----------
const well = new THREE.Group(); scene.add(well);
// stone wall: ring of blocks in two courses
for (let course = 0; course < 3; course++) {
  const n = 18;
  for (let i = 0; i < n; i++) {
    const a = (i + (course % 2) * 0.5) / n * Math.PI * 2;
    const b = add(new THREE.BoxGeometry(0.62, 0.36, 0.5), course % 2 ? M.stone : M.stoneDark,
      Math.cos(a) * 1.55, 0.38 + course * 0.37, Math.sin(a) * 1.55, well);
    b.rotation.y = -a;
  }
}
add(new THREE.TorusGeometry(1.55, 0.2, 8, 36).rotateX(Math.PI / 2), M.stone, 0, 1.42, 0, well);
add(new THREE.CircleGeometry(1.3, 32).rotateX(-Math.PI / 2), M.water, 0, 0.9, 0, well, false);
// posts and roof
for (const sx of [-1, 1]) add(new THREE.BoxGeometry(0.22, 3.4, 0.22), M.wood, sx * 1.55, 2.0, 0, well);
const roofG = new THREE.Group(); roofG.position.y = 3.75; well.add(roofG);
for (const sz of [-1, 1]) {
  const p = add(new THREE.BoxGeometry(4.0, 0.12, 1.65), M.roof, 0, 0, sz * 0.6, roofG);
  p.rotation.x = sz * 0.62;
}
add(new THREE.BoxGeometry(4.1, 0.16, 0.16), M.woodDark, 0, 0.47, 0, roofG);
// crank axle, handle, rope, bucket
const axle = new THREE.Group(); axle.position.set(0, 2.7, 0); well.add(axle);
add(new THREE.CylinderGeometry(0.16, 0.16, 3.1, 12).rotateZ(Math.PI / 2), M.woodDark, 0, 0, 0, axle);
const crank = new THREE.Group(); crank.position.x = 1.75; axle.add(crank);
add(new THREE.BoxGeometry(0.08, 0.6, 0.08), M.metal, 0, 0.3, 0, crank);
add(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 8).rotateZ(Math.PI / 2), M.wood, 0.2, 0.6, 0, crank);
const rope = add(new THREE.CylinderGeometry(0.025, 0.025, 1, 6), mat('#c8b07a'), 0, 0, 0, well, false);
const bucket = new THREE.Group(); well.add(bucket);
add(new THREE.CylinderGeometry(0.32, 0.26, 0.46, 14), M.wood, 0, 0, 0, bucket);
add(new THREE.TorusGeometry(0.32, 0.03, 6, 16).rotateX(Math.PI / 2), M.metal, 0, 0.2, 0, bucket);
add(new THREE.TorusGeometry(0.3, 0.02, 6, 16, Math.PI), M.metal, 0, 0.23, 0, bucket);

// ---------- trees, benches, lamps, flowers ----------
const rand = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
function tree(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0.17, z); g.scale.setScalar(s); scene.add(g);
  add(new THREE.CylinderGeometry(0.22, 0.32, 2.2, 8), M.trunk, 0, 1.1, 0, g);
  const k = rand() < 0.5 ? M.leaf : M.leaf2;
  add(new THREE.IcosahedronGeometry(1.7, 0), k, 0, 3.2, 0, g);
  add(new THREE.IcosahedronGeometry(1.25, 0), k, 0.7, 2.6, 0.4, g);
  add(new THREE.IcosahedronGeometry(1.1, 0), k, -0.6, 2.8, -0.5, g);
  g.rotation.y = rand() * 6;
}
// is a point inside the park and clear of paths and the plaza?
const inPark = p => roads.every(r => p.dot(r.n) < inner - 3.2);
const onPath = p => p.length() < 8 || roads.some(r => { const along = p.dot(r.n); const off = Math.abs(p.x * -r.n.y + p.y * r.n.x); return along > 0 && off < 2.6; });
let placed = 0;
for (let tries = 0; placed < 26 && tries < 2000; tries++) {
  const p = v2((rand() - 0.5) * 2 * inner * 2, (rand() - 0.5) * 2 * inner * 2);
  if (!inPark(p) || onPath(p)) continue;
  tree(p.x, p.y, 0.8 + rand() * 0.5); placed++;
}
function bench(x, z, rot) {
  const g = new THREE.Group(); g.position.set(x, 0.2, z); g.rotation.y = rot; scene.add(g);
  add(new THREE.BoxGeometry(1.8, 0.08, 0.5), M.bench, 0, 0.45, 0, g);
  add(new THREE.BoxGeometry(1.8, 0.45, 0.07), M.bench, 0, 0.75, -0.24, g);
  for (const sx of [-0.75, 0.75]) add(new THREE.BoxGeometry(0.07, 0.45, 0.5), M.metal, sx, 0.22, 0, g);
}
roads.forEach(r => {
  const a = Math.atan2(r.n.y, r.n.x);
  for (const off of [0.55, -0.55]) {
    const ang = a + off; bench(Math.cos(ang) * 7.4, Math.sin(ang) * 7.4, -ang - Math.PI / 2);
  }
});
function lamp(x, z) {
  add(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), M.pole, x, 1.9, z);
  add(new THREE.SphereGeometry(0.28, 12, 8), mat('#fff6d8', { emissive: '#ffe9a8', emissiveIntensity: 0.4 }), x, 3.7, z);
}
roads.forEach(r => { const a = Math.atan2(r.n.y, r.n.x) + Math.PI / 3; lamp(Math.cos(a) * 6.9, Math.sin(a) * 6.9); });
// flower beds around the plaza ring
const petals = ['#e85d75', '#f2c230', '#f4f1e6', '#b25fd0'].map(c => mat(c));
for (let i = 0; i < 70; i++) {
  const a = rand() * Math.PI * 2, rr = 6.7 + rand() * 0.9, p = v2(Math.cos(a) * rr, Math.sin(a) * rr);
  if (onPath(v2(p.x * 0.99, p.y * 0.99)) && p.length() > 8) continue;
  if (roads.some(r => Math.abs(p.x * -r.n.y + p.y * r.n.x) < 1.6 && p.dot(r.n) > 0)) continue;
  add(new THREE.SphereGeometry(0.16, 6, 4), petals[i % 4], p.x, 0.32, p.y, scene, false);
}

// ---------- outside the triangle: a few houses and trees ----------
const houseCols = ['#e9dcc3', '#d7b892', '#c9d6df', '#e7c9b8', '#d9d2a8'];
function house(x, z, rot, w, d) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rot; scene.add(g);
  const h = 3 + rand() * 2.2;
  add(new THREE.BoxGeometry(w, h, d), mat(houseCols[Math.floor(rand() * 5)]), 0, h / 2, 0, g);
  const roof = add(new THREE.CylinderGeometry(0.01, d * 0.78, 2.2, 4, 1).rotateY(Math.PI / 4), M.roof, 0, h + 1.1, 0, g);
  roof.scale.set(w / d, 1, 1);
  add(new THREE.BoxGeometry(0.9, 1.7, 0.08), M.woodDark, 0, 0.85, d / 2 + 0.02, g);
  for (const sx of [-w / 3, w / 3]) add(new THREE.BoxGeometry(0.9, 0.8, 0.06), M.glass, sx, h * 0.6, d / 2 + 0.03, g);
}
roads.forEach(r => {
  for (let s = -84; s <= 84; s += 12) {
    if (inters.some(I => I.legs.some(L => L.road === r && Math.abs(L.s - s) < 18))) continue;
    if (Math.abs(s) < SQ3 * D + 14) continue;         // the park side between crossings stays open
    for (const side of [1]) {
      const p = at(r, s + (rand() - 0.5) * 3, side * (HALF + 9));
      const outside = roads.filter(q => q !== r).every(q => p.dot(q.n) > D + HALF + 8 || p.dot(q.n) < D - HALF - 8);
      if (!outside || roads.some(q => q !== r && Math.abs(p.dot(q.n) - D) < HALF + 9)) continue;
      house(p.x, p.y, -Math.atan2(r.u.y, r.u.x) + Math.PI, 7 + rand() * 3, 6 + rand() * 2);
    }
  }
  // outer verge trees opposite the park
  for (let s = -SQ3 * D + 12; s < SQ3 * D - 11; s += 9) {
    const p = at(r, s, HALF + 8 + rand() * 4); tree(p.x, p.y, 0.9 + rand() * 0.4);
  }
});

// ---------- traffic lights ----------
// each approach (road, intersection, direction) gets a signal head on the driver's right
const LIT = { R: '#ff3b2f', Y: '#ffc21a', G: '#3ddc6a' };
const OFF = '#2a2a2a';
const heads = [];
inters.forEach(I => I.legs.forEach((L, li) => {
  for (const d of [1, -1]) {
    const stopS = L.s - d * STOP;
    L.road.stops.push({ I, li, d, s: stopS });
    // white stop line across the lane
    const sl = new THREE.Mesh(new THREE.PlaneGeometry(0.45, HALF - 0.2).rotateX(-Math.PI / 2), M.line);
    const sp = at(L.road, stopS, rightSign(L.road, d) * HALF / 2);
    sl.position.set(sp.x, 0.21, sp.y); sl.rotation.y = -Math.atan2(L.road.u.y, L.road.u.x); scene.add(sl);
    // pole on the right kerb, head facing the approaching cars
    const pp = at(L.road, stopS + d * 0.6, rightSign(L.road, d) * (HALF + 0.9));
    const g = new THREE.Group(); g.position.set(pp.x, 0, pp.y); scene.add(g);
    g.rotation.y = -Math.atan2(-d * L.road.u.y, -d * L.road.u.x) + Math.PI / 2;
    add(new THREE.CylinderGeometry(0.1, 0.12, 4.2, 8), M.pole, 0, 2.1, 0, g);
    add(new THREE.BoxGeometry(0.55, 1.6, 0.45), M.head, 0, 4.4, 0, g);
    const lamps = {};
    ['R', 'Y', 'G'].forEach((c, k) => {
      const m = new THREE.MeshStandardMaterial({ color: OFF, emissive: LIT[c], emissiveIntensity: 0, roughness: 0.4 });
      lamps[c] = add(new THREE.SphereGeometry(0.17, 12, 8), m, 0, 4.9 - k * 0.5, 0.24, g, false);
      add(new THREE.BoxGeometry(0.46, 0.06, 0.22), M.head, 0, 5.08 - k * 0.5, 0.33, g, false);  // visor
    });
    heads.push({ I, li, lamps });
  }
}));
// phases: leg 0 green -> yellow -> all red -> leg 1 green -> yellow -> all red
const PH = [{ d: 11, s: ['G', 'R'] }, { d: 3, s: ['Y', 'R'] }, { d: 2, s: ['R', 'R'] },
            { d: 11, s: ['R', 'G'] }, { d: 3, s: ['R', 'Y'] }, { d: 2, s: ['R', 'R'] }];
function stepSignals(dt) {
  inters.forEach(I => {
    I.time += dt;
    while (I.time >= PH[I.phase].d) { I.time -= PH[I.phase].d; I.phase = (I.phase + 1) % PH.length; }
    I.state = PH[I.phase].s;
  });
  heads.forEach(h => {
    const st = h.I.state[h.li];
    for (const c of ['R', 'Y', 'G']) {
      const on = c === st;
      h.lamps[c].material.emissiveIntensity = on ? 2.2 : 0;
      h.lamps[c].material.color.set(on ? LIT[c] : OFF);
    }
  });
}

// ---------- cars ----------
const CAR_COLS = ['#d1453b', '#2f6fb3', '#f1f1ee', '#2c2f33', '#e0a92e', '#3f8f5a', '#8a4fb0', '#9aa3ab', '#e07a2e'];
const carGeo = {
  body: new THREE.BoxGeometry(4.0, 0.8, 1.8), cab: new THREE.BoxGeometry(2.1, 0.7, 1.6),
  wheel: new THREE.CylinderGeometry(0.36, 0.36, 0.3, 12).rotateX(Math.PI / 2),
  light: new THREE.BoxGeometry(0.06, 0.18, 0.4),
};
const tailMat = new THREE.MeshStandardMaterial({ color: '#7a1010', emissive: '#ff2a1a', emissiveIntensity: 0.25 });
const headMat = new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff3c0', emissiveIntensity: 0.3 });
function makeCar() {
  const g = new THREE.Group();
  const col = CAR_COLS[Math.floor(Math.random() * CAR_COLS.length)];
  const van = Math.random() < 0.18;
  const body = add(carGeo.body, mat(col, { roughness: 0.4, metalness: 0.3 }), 0, 0.75, 0, g);
  if (van) { body.scale.set(1.12, 1, 1.02); add(new THREE.BoxGeometry(3.2, 1.1, 1.75), body.material, -0.35, 1.7, 0, g); }
  else add(carGeo.cab, M.glass, -0.25, 1.48, 0, g);
  for (const [x, z] of [[1.3, 0.85], [-1.3, 0.85], [1.3, -0.85], [-1.3, -0.85]]) add(carGeo.wheel, M.tyre, x, 0.36, z, g);
  for (const z of [0.6, -0.6]) {
    add(carGeo.light, headMat, 2.02, 0.85, z, g, false);
    g.userData.tail = add(carGeo.light, tailMat.clone(), -2.02, 0.85, z, g, false);
  }
  g.userData.len = van ? 4.5 : 4.0;
  scene.add(g); return g;
}
const cars = [];
const VMAX = 11, ACC = 3.5, BRAKE = 7;
const lanes = [];
roads.forEach(r => [1, -1].forEach(d => lanes.push({ r, d, next: Math.random() * 3 })));

function spawn(lane) {
  const s0 = -lane.d * LEN;
  const blocked = cars.some(c => c.lane === lane && Math.abs(c.s - s0) < 14);
  if (blocked) return false;
  const obj = makeCar();
  cars.push({ lane, s: s0, v: VMAX * (0.7 + Math.random() * 0.3), vmax: VMAX * (0.85 + Math.random() * 0.3), obj });
  return true;
}
function stepCars(dt) {
  lanes.forEach(l => { l.next -= dt; if (l.next <= 0 && spawn(l)) l.next = 5 + Math.random() * 7; });
  for (const c of cars) {
    const { r, d } = c.lane;
    const half = c.obj.userData.len / 2, front = c.s + d * half;
    let gap = Infinity;
    // car ahead in the same lane
    for (const o of cars) {
      if (o === c || o.lane !== c.lane) continue;
      const ds = d * (o.s - c.s);
      if (ds > 0) gap = Math.min(gap, ds - half - o.obj.userData.len / 2 - 2.2);
    }
    // next stop line ahead
    let stopFor = null, sd = Infinity;
    for (const st of r.stops) {
      if (st.d !== d) continue;
      const dist = d * (st.s - front);
      if (dist > -0.2 && dist < sd) { sd = dist; stopFor = st; }
    }
    c.braking = false;
    if (stopFor) {
      const light = stopFor.I.state[stopFor.li];
      const canStop = sd > (c.v * c.v) / (2 * BRAKE) + 0.4;
      if (light === 'R' || (light === 'Y' && canStop)) gap = Math.min(gap, sd - 0.3);
    }
    const target = Math.min(c.vmax, Math.sqrt(2 * (BRAKE * 0.75) * Math.max(0, gap)));
    if (target < c.v) { c.v = Math.max(target, c.v - BRAKE * 1.6 * dt); c.braking = true; }
    else c.v = Math.min(target, c.v + ACC * dt);
    c.s += d * c.v * dt;
    const p = at(r, c.s, rightSign(r, d) * LANE);
    c.obj.position.set(p.x, 0.17, p.y);
    c.obj.rotation.y = -Math.atan2(d * r.u.y, d * r.u.x);
    const glow = c.braking || c.v < 0.3 ? 1.6 : 0.25;
    c.obj.children.forEach(m => { if (m.material && m.material.emissive && m.material.emissive.r > 0.9 && m.material.emissive.g < 0.3) m.material.emissiveIntensity = glow; });
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const c = cars[i];
    if (c.lane.d * c.s > LEN + 3) {
      scene.remove(c.obj); c.obj.traverse(o => { if (o.material && o.material !== M.glass && o.material !== M.tyre) o.material.dispose?.(); });
      cars.splice(i, 1);
    }
  }
}

// ---------- people strolling around the well ----------
const walkers = [];
const skin = ['#f1c9a5', '#c68e64', '#8d5a3b', '#e0b08a'];
const shirt = ['#3b6fb6', '#d1453b', '#f2c230', '#4f8a3a', '#7d4fb0', '#e07a2e'];
for (let i = 0; i < 7; i++) {
  const g = new THREE.Group(); scene.add(g);
  add(new THREE.CapsuleGeometry(0.26, 0.75, 4, 8), mat(shirt[i % 6]), 0, 0.85, 0, g);
  add(new THREE.SphereGeometry(0.2, 10, 8), mat(skin[i % 4]), 0, 1.6, 0, g);
  walkers.push({ g, a: (i / 7) * Math.PI * 2, r: 5.0 + (i % 2) * 0.8, w: (i % 2 ? -1 : 1) * (0.16 + rand() * 0.06), ph: rand() * 6 });
}

// ---------- loop, UI ----------
let paused = false, speed = 1, follow = null, t = 0;
const clock = new THREE.Clock();
for (let i = 0; i < 60 * 20; i++) { stepSignals(0.05); stepCars(0.05); } // warm up so cars are on the roads
const CAPTURE = location.hash === '#capture';
function frame(fixed) {
  const dt = (fixed ?? Math.min(clock.getDelta(), 0.05)) * (paused ? 0 : speed);
  t += dt;
  stepSignals(dt); stepCars(dt);
  // bucket goes down and up, crank turns with it
  const cyc = (Math.sin(t * 0.35) + 1) / 2, depth = 0.4 + cyc * 1.6;
  crank.rotation.x = -t * 0.35 * 2; axle.rotation.x = 0;
  bucket.position.set(0, 2.55 - depth, 0);
  rope.scale.y = depth - 0.12; rope.position.set(0, 2.6 - (depth - 0.12) / 2, 0);
  walkers.forEach(w => {
    w.a += w.w * dt; const x = Math.cos(w.a) * w.r, z = Math.sin(w.a) * w.r;
    w.g.position.set(x, 0.2 + Math.abs(Math.sin(t * 6 + w.ph)) * 0.06, z);
    w.g.rotation.y = -w.a + (w.w > 0 ? 0 : Math.PI);
  });
  if (follow) {
    if (!cars.includes(follow)) follow = cars[Math.floor(Math.random() * cars.length)];
    const p = follow.obj.position, d = follow.lane.d, u = follow.lane.r.u;
    const back = new THREE.Vector3(p.x - d * u.x * 15, 8.5, p.z - d * u.y * 15);
    camera.position.lerp(back, 0.08); controls.target.lerp(p, 0.15);
  }
  controls.update();
  renderer.render(scene, camera);
  if (!CAPTURE) requestAnimationFrame(() => frame());
}
frame(CAPTURE ? 0 : undefined);
window.__tick = (dt, az) => { if (az !== undefined) { const r = Math.hypot(camera.position.x, camera.position.z); camera.position.x = Math.sin(az) * r; camera.position.z = Math.cos(az) * r; } frame(dt); };

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight);
});
const $ = id => document.getElementById(id);
$('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '▶ Play' : '❚❚ Pause'; };
$('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 0.5 : 1; $('speed').textContent = speed + '×'; };
$('follow').onclick = () => {
  follow = follow ? null : cars[Math.floor(Math.random() * cars.length)];
  $('follow').textContent = follow ? 'Free camera' : 'Ride with a car';
  if (!follow) { controls.target.set(0, 0, 0); camera.position.set(58, 62, 78); }
};
$('well').onclick = () => { follow = null; $('follow').textContent = 'Ride with a car'; controls.target.set(0, 1.5, 0); camera.position.set(10, 7, 13); };
window.__scene = { cars, inters, get t() { return t; } };

if (CAPTURE) document.getElementById('ui').style.display = 'none';
