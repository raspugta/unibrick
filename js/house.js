/* The house: one UNI brick on a bare plot, then every wall, parapet, boundary, paver and kerb laid at true size. */
import * as THREE from 'three';
import { clamp, mix, smooth, rng, concrete, shape, instances, bond, skyEnv, sun, tex, PAVER } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
const H = { x0: -4.92, x1: 2.05, z0: -4.7, z1: 0.63, courses: 14 }; // footprint
const HB = V(-1.05, 0.0375, 2.45); // where the first brick lands

/* p camera, t target, s screen shift of the subject (x right, y up), m = portrait: pull-back factor and shift */
const SHOTS = [
  { p: V(-1.4, 0.45, 2.98), t: V(-1.05, 0.035, 2.43), s: [0.245, 0.0], m: [1.5, 0, 0.2] },   // hero
  { p: V(6.5, 7.6, 12.6), t: V(-0.4, 0.4, 0.2), s: [0.13, 0], m: [1.75, 0, 0.12] },             // empty plot
  { p: V(7.6, 5.4, 9.8), t: V(-1.3, 1.3, -1.4), s: [0.17, 0], m: [1.75, 0, 0.14] },             // solid blocks
  { p: V(-7.6, 7.2, 6.6), t: V(-1.5, 2.6, -1.9), s: [0.17, 0.02], m: [1.65, 0, 0.12] },         // bricks on the parapet
  { p: V(-7.4, 3.5, 11.6), t: V(-1.4, 0.7, 1.6), s: [0.17, 0], m: [1.7, 0, 0.14] },             // hollow boundary wall
  { p: V(4.6, 8.2, 9.8), t: V(2.6, 0, 1.6), s: [0.17, 0.02], m: [1.5, 0, 0.14] },              // pavers
  { p: V(-6.0, 3.6, 10.4), t: V(-1.2, 0.1, 4.6), s: [0.15, 0.02], m: [1.5, 0, 0.14] },           // kerbs
  { p: V(10.4, 6.0, 14.6), t: V(-0.1, 1.2, 0.4), s: [0.14, -0.02], m: [1.7, 0, 0.06] },         // finished
];
[1, 1.42, 1.5, 1.5, 1.56, 1.42, 1.62, 1.5].forEach((k, i) => { const o = SHOTS[i]; o.p.sub(o.t).multiplyScalar(k).add(o.t); if (i) { o.s = [[0, 0.17, 0.19, 0.2, 0.2, 0.2, 0.17, 0.2][i], i === 1 ? 0 : -0.01]; o.m = [1.42, 0, 0.17]; } });
/* a day on site: sun position, colours, light levels, page colour */
const DAY = [
  { sun: [-7, 5.2, 3.4], c: '#ffd9a8', k: 3.4, env: 0.55, bg: '#dfe2dc' },
  { sun: [-7, 7, 6], c: '#ffe6c4', k: 3.3, env: 0.7, bg: '#dfe2dc' },
  { sun: [-4, 10, 7], c: '#fff3e0', k: 3.2, env: 0.8, bg: '#d9e2e1' },
  { sun: [-3, 10, 7], c: '#fff6e8', k: 3.2, env: 0.85, bg: '#d3e0e2' },
  { sun: [-1, 9, 8], c: '#fff3de', k: 3.2, env: 0.8, bg: '#dbe2dc' },
  { sun: [5, 8, 8], c: '#ffeac8', k: 3.3, env: 0.75, bg: '#e6e2d2' },
  { sun: [8, 5.5, 7], c: '#ffe3ba', k: 3.4, env: 0.72, bg: '#eadfc8' },
  { sun: [9, 4, 6], c: '#ffd6a2', k: 3.5, env: 0.66, bg: '#ecdcc0' },
  { sun: [9, 5, 5], c: '#9db4d8', k: 0.55, env: 0.22, bg: '#1d2a33' }, // evening, for the last section
].map((d) => ({ ...d, sun: V(...d.sun), c: C(d.c), bg: C(d.bg) }));

export function createHouse(renderer, { lite }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.05, 80);
  scene.environment = skyEnv(renderer, '#bcd3e6', '#f3efe4', '#8d7a63');
  const light = sun(scene, { map: lite ? 1024 : 2048, size: 10 });
  const r = rng(11);
  const count = {};
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const add = (geo, mat, x, y, z, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; };
  const B = (l, h, d) => new THREE.BoxGeometry(l, h, d);

  /* ---------- the plot: a slab of Punjab soil ---------- */
  {
    const w = 13, d = 13.6, soilT = tex.soil, soilN = tex.soilN; soilT.repeat.set(9, 9.4); soilN.repeat.copy(soilT.repeat);
    const topM = std({ map: soilT, normalMap: soilN, normalScale: new THREE.Vector2(0.55, 0.55), roughness: 1, color: C('#efd0a8').multiplyScalar(2.7) });
    topM.onBeforeCompile = (s) => { // break the tiling with a slow tone drift
      s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        vec3 big = texture2D(map, vMapUv*.13+.2).rgb; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb,vec3(.33)))*vec3(1.14,1.,.82), .62) * (.6 + big.g*3.) + vec3(.05,.036,.022);`);
    };
    const top = add(new THREE.PlaneGeometry(w, d), topM, 0, 0, 1.2, false); top.rotation.x = -Math.PI / 2;
    const side = std({ color: '#8a6a4b', roughness: 1 }), low = std({ color: '#6d533c', roughness: 1 });
    add(B(w, 0.34, d), side, 0, -0.175, 1.2); add(B(w, 0.2, d), low, 0, -0.44, 1.2);
    const fl = add(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: '#1c2422', opacity: 0.2 }), 0, -0.545, 1.2, false); fl.rotation.x = -Math.PI / 2;
    add(B(w - 0.02, 0.05, 1.7), std({ color: '#4b4d4e', roughness: 0.95 }), 0, 0.0, 7.1, false); // road
    for (let i = 0; i < 5; i++) add(B(1.1, 0.004, 0.09), std({ color: '#e9e6da', roughness: 0.9 }), -5 + i * 2.5, 0.027, 7.1, false);
  }

  /* ---------- chuna: the lime lines a mason marks before anything else ---------- */
  const lime = [];
  {
    const m = std({ color: '#f7f5ee', roughness: 1, transparent: true });
    m.onBeforeCompile = (s) => { s.uniforms.d = { value: tex.concrete }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP;').replace('#include <project_vertex>', '#include <project_vertex>\nwP=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 wP; uniform sampler2D d;').replace('#include <map_fragment>', 'float n=texture2D(d,wP.xz*2.3).r*.5+texture2D(d,wP.xz*9.).r*.5; diffuseColor.a = smoothstep(.36,.52,n+.03);'); };
    m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2;
    const line = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(1, 0.055); g.translate(0.5, 0, 0); g.rotateX(-Math.PI / 2); const o = add(g, m, x0, 0.004, z0, false); o.rotation.y = -Math.atan2(z1 - z0, x1 - x0); o.userData.l = l; lime.push(o); };
    const { x0, x1, z0, z1 } = H; line(x0, z1, x1, z1); line(x1, z1, x1, z0); line(x1, z0, x0, z0); line(x0, z0, x0, z1);
    line(-1.6, z0, -1.6, z1); line(x0, -2.1, x1, -2.1); line(2.32, 5.4, 2.32, -1.5); line(-5.9, 5.4, 2.2, 5.4); line(-5.9, 5.4, -5.9, -5.3);
  }

  /* ---------- concrete parts ---------- */
  const mat = {
    solid: concrete({ color: '#a3a39f', half: [0.204, 0.104, 0.1], drop: 2.4, vary: 0.26 }),
    mumty: concrete({ color: '#a3a39f', half: [0.204, 0.104, 0.1], drop: 2.0, vary: 0.26, span: 0.3 }),
    brick: concrete({ color: '#8f8f8b', half: [0.119, 0.0415, 0.055], drop: 1.6, vary: 0.34, tex: 2.4 }),
    hollow: concrete({ color: '#b0b0ab', half: [0.204, 0.104, 0.1], drop: 1.8, vary: 0.24, hollow: true }),
    paver: concrete({ color: '#b7a58d', drop: 0.7, vary: 0.5, tex: 2.4, span: 0.1 }),
    kerb: concrete({ color: '#d2d0c8', drop: 1.4, vary: 0.14, span: 0.4 }),
    pallet: concrete({ color: '#949490', half: [0.115, 0.055, 0.0375], stamp: 'z', vary: 0.3, tex: 2.4, drop: 1.2, span: 0.4 }),
    cast: concrete({ color: '#b9b9b4', vary: 0, amt: 0.6, tex: 0.7 }),
  };

  // four walls, corners lapped course by course
  function ring(x0, x1, z0, z1, courses, y0, op = {}, o = {}) {
    const d = o.d ?? 0.2, h = o.h ?? 0.21, l = o.l ?? 0.41, list = [];
    const put = (pcs, fn) => pcs.forEach((p) => list.push({ ...fn(p), y: y0 + p.v + h / 2 - 0.003, sx: p.w / l, c: p.c }));
    for (const par of [0, 1]) {
      const a = par ? d : 0, only = (p) => p.filter((q) => q.c % 2 === par), b = par ? 0 : d, sh = (arr = [], k) => arr.map(([u, v, m, n]) => [u - k, v - k, m, n]);
      const lx = x1 - x0, lz = z1 - z0, S = { l, h };
      put(only(bond(lx - 2 * a, courses, { ...S, openings: sh(op.front, a) })), (p) => ({ x: x0 + a + p.u, z: z1 - d / 2 }));
      put(only(bond(lx - 2 * a, courses, { ...S })), (p) => ({ x: x0 + a + p.u, z: z0 + d / 2 }));
      put(only(bond(lz - 2 * b, courses, { ...S, openings: sh(op.right, b) })), (p) => ({ x: x1 - d / 2, z: z0 + b + p.u, ry: Math.PI / 2 }));
      put(only(bond(lz - 2 * b, courses, { ...S, openings: sh(op.left, b) })), (p) => ({ x: x0 + d / 2, z: z0 + b + p.u, ry: Math.PI / 2 }));
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    list.forEach((b) => (b.t = (b.c + ((Math.atan2(b.z - cz, b.x - cx) / Math.PI + 1) / 2) * 0.92 + r() * 0.08) / courses));
    return list;
  }
  const put = (name, geo, list, m = mat[name]) => { count[name] = (count[name] ?? 0) + list.length; const o = instances(geo, m, list, { seed: list.length }); scene.add(o); return o; };

  const OP = { // [from, to, sill, head] in metres along the wall
    front: [[0.75, 2.35, 0.84, 2.1], [3.55, 4.75, 0.84, 2.1], [5.6, 6.55, 0, 2.1]],
    right: [[0.9, 2.1, 0.84, 2.1], [3.0, 4.2, 0.84, 2.1]], left: [[1.2, 2.6, 0.84, 2.1]],
  };
  const Hh = H.courses * 0.21;
  put('solid', shape.solid(), [...ring(H.x0, H.x1, H.z0, H.z1, H.courses, 0, OP), ...bond(H.x1 - H.x0 - 0.4, H.courses, { openings: [[2.6, 3.5, 0, 2.1]] }).map((p) => ({ x: H.x0 + 0.2 + p.u, y: p.v + 0.102, z: -2.1, sx: p.w / 0.41, t: (p.c + p.u / 7) / H.courses }))]);
  const roofY = Hh, roofT = 0.15;
  const slab = add(B(H.x1 - H.x0 + 0.5, roofT, H.z1 - H.z0 + 0.5), mat.cast, (H.x0 + H.x1) / 2, roofY + roofT / 2, (H.z0 + H.z1) / 2); slab.customDepthMaterial = mat.cast.depth;
  const M = { x0: -4.92, x1: -2.46, z0: -4.7, z1: -2.24 }, top = roofY + roofT;
  { const list = ring(M.x0, M.x1, M.z0, M.z1, 10, top, { right: [[0.9, 1.75, 0, 2.05]] }); count.solid += list.length; scene.add(instances(shape.solid(), mat.mumty, list, { seed: 5 })); }
  const mSlab = add(B(M.x1 - M.x0 + 0.36, 0.12, M.z1 - M.z0 + 0.36), mat.cast, (M.x0 + M.x1) / 2, top + 2.1 + 0.06, (M.z0 + M.z1) / 2);
  const lintels = [];
  const chajja = (x, y, z, l, ry) => { const m = add(B(l, 0.07, 0.42), mat.cast, x, y, z); m.rotation.y = ry; lintels.push(m); };
  chajja(H.x0 + 1.55, 2.16, H.z1 + 0.2, 2.0, 0); chajja(H.x0 + 5.1, 2.16, H.z1 + 0.24, 3.5, 0); chajja(H.x1 + 0.2, 2.16, H.z0 + 2.55, 3.9, Math.PI / 2);

  // parapet and gate pillars in stamped bricks
  const PX = [H.x0 - 0.25, H.x1 + 0.25, H.z0 - 0.25, H.z1 + 0.25], brickS = { l: 0.24, h: 0.085, d: 0.11 };
  const parapet = ring(PX[0], PX[1], PX[2], PX[3], 7, top, {}, brickS);
  const pillar = (x, z) => { const o = []; for (let c = 0; c < 19; c++) for (let k = 0; k < 2; k++) { const odd = c % 2, a = k ? 0.061 : -0.061; o.push({ x: x + (odd ? a : 0), z: z + (odd ? 0 : a), ry: odd ? Math.PI / 2 : 0, y: c * 0.085 + 0.04, t: 0.55 + (c / 19) * 0.42 }); } return o; };
  put('brick', shape.brick(), [...parapet.map((p) => ({ ...p, t: p.t * 0.6 })), ...pillar(2.12, 5.4), ...pillar(5.76, 5.4)]);

  // boundary wall in hollow blocks, cores up
  {
    const list = [], w = (len, c, fn, k) => bond(len, c).forEach((p) => list.push({ ...fn(p), y: p.v + 0.102, sx: p.w / 0.41, t: clamp((p.c + p.u / len) / c * 0.6 + k) }));
    w(7.8, 5, (p) => ({ x: -5.98 + p.u, z: 5.4 }), 0.32); w(10.6, 7, (p) => ({ x: -5.9, z: 5.3 - p.u, ry: Math.PI / 2 }), 0.12);
    w(11.6, 7, (p) => ({ x: -5.8 + p.u, z: -5.3 }), 0); w(10.6, 7, (p) => ({ x: 5.9, z: -5.2 + p.u, ry: Math.PI / 2 }), 0.2);
    put('hollow', shape.hollow(), list);
  }

  // driveway and path in interlocking pavers, with a border
  {
    const list = [], cols = [], { l, d } = PAVER, field = (x0, x1, z0, z1, k) => { const R = Math.floor((z1 - z0) / d), K = Math.floor((x1 - x0) / l); for (let i = 0; i < R; i++) for (let j = 0; j < K + (i % 2); j++) { const end = i % 2 && (j === 0 || j === K), x = x0 + (i % 2 ? (j === 0 ? 0.25 : j === K ? K - 0.25 : j) : j + 0.5) * l; list.push({ x, sx: end ? 0.5 : 1, y: PAVER.h / 2 + 0.005, z: z1 - (i + 0.5) * d, t: clamp(k + (i / R) * 0.7 + (j / K) * 0.12 + r() * 0.06) }); const b = j < 2 || j > K - 3 || i < 3; cols.push(k ? 1 : b ? 0.52 : Math.floor(i / 6) % 4 === 3 && j > 3 && j < K - 4 ? 0.6 : 1); } };
    field(2.42, 5.7, -1.6, 5.95, 0); field(0.55, 2.4, 0.75, 1.9, 0.14);
    const m = put('paver', shape.paver(), list); const c = C('#fff'); cols.forEach((v, i) => m.setColorAt(i, c.setRGB(v, v * 0.98, v * 0.96))); m.instanceColor.needsUpdate = true;
  }
  // kerbs: along the road and around the lawn
  {
    const list = []; for (let i = 0; i < 21; i++) list.push({ x: -6.1 + i * 0.61, y: 0.06, z: 6.16, ry: Math.PI, t: i / 24 });
    for (let i = 0; i < 5; i++) list.push({ x: 2.32, y: -0.03, z: 2.35 + i * 0.61, ry: Math.PI / 2, t: 0.25 + i / 12 });
    for (let i = 0; i < 12; i++) list.push({ x: -5.42 + i * 0.61, y: -0.03, z: 2.0, ry: 0, t: 0.4 + i / 24 }); 
    put('kerb', shape.kerb(), list);
  }

  /* ---------- the finishing: doors, glass, gate, tank, lawn, neem ---------- */
  const finish = [];
  const fin = (o, t) => { o.userData.t = t; finish.push(o); return o; };
  const wood = std({ color: '#5a3a24', roughness: 0.6 }), steel = std({ color: '#2a2f31', roughness: 0.5, metalness: 0.6 }), frame = std({ color: '#f1efe8', roughness: 0.6 });
  const glass = std({ color: '#30424a', roughness: 0.08, metalness: 0.2, emissive: '#ffb45e', emissiveIntensity: 0, envMapIntensity: 1.6 });
  const win = (x, z, w, ry, y = 0.84, h = 1.26) => {
    const g = new THREE.Group(); g.position.set(x, y + h / 2, z); g.rotation.y = ry; const a = (l, hh, d, px, py, m = frame) => { const o = new THREE.Mesh(B(l, hh, d), m); o.position.set(px, py, 0); o.castShadow = true; o.receiveShadow = true; g.add(o); };
    a(w, 0.05, 0.1, 0, h / 2 - 0.025); a(w, 0.05, 0.1, 0, -h / 2 + 0.025); [-w / 2 + 0.025, 0, w / 2 - 0.025].forEach((p) => a(0.05, h, 0.1, p, 0)); a(w, h, 0.02, 0, 0, glass);
    for (let k = 1; k < 6; k++) a(w, 0.012, 0.02, 0, -h / 2 + (k * h) / 6, steel); scene.add(g); return fin(g, 0.1 + r() * 0.3);
  };
  const fz = H.z1 - 0.1; win(H.x0 + 1.55, fz, 1.6, 0); win(H.x0 + 4.15, fz, 1.2, 0); win(H.x1 - 0.1, H.z0 + 1.5, 1.2, Math.PI / 2); win(H.x1 - 0.1, H.z0 + 3.6, 1.2, Math.PI / 2); win(H.x0 + 0.1, H.z0 + 1.9, 1.4, Math.PI / 2);
  { const g = new THREE.Group(); g.position.set(H.x0 + 6.075, 1.05, fz); const p = new THREE.Mesh(B(0.95, 2.1, 0.06), wood); p.castShadow = true; g.add(p); [-0.5, 0.5].forEach((y) => [-0.22, 0.22].forEach((x) => { const q = new THREE.Mesh(B(0.34, 0.78, 0.03), std({ color: '#6b4830', roughness: 0.55 })); q.position.set(x, y, 0.035); g.add(q); })); const k = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), std({ color: '#d8b468', metalness: 1, roughness: 0.3 })); k.position.set(0.38, -0.05, 0.08); g.add(k); scene.add(g); fin(g, 0.2); add(B(1.3, 0.1, 0.5), mat.cast, H.x0 + 6.075, 0.05, H.z1 + 0.2); lintels.push(scene.children.at(-1)); }
  { const d = add(B(0.05, 2.05, 0.85), wood, M.x1 - 0.1, top + 1.02, M.z0 + 1.32); fin(d, 0.3); }
  { // sliding gate, left half open
    const g = new THREE.Group(); g.position.set(4.55, 0.75, 5.62); const a = (l, h, x, y) => { const o = new THREE.Mesh(B(l, h, 0.04), steel); o.position.set(x, y, 0); o.castShadow = true; g.add(o); };
    a(2.1, 0.06, 0, 0.62); a(2.1, 0.06, 0, -0.62); a(2.1, 0.04, 0, 0.2); for (let i = 0; i < 15; i++) a(0.03, 1.24, -1.03 + i * 0.147, 0); scene.add(g); fin(g, 0.05);
  }
  { // the rooftop water tank every house here has
    const g = new THREE.Group(); g.position.set(-3.7, top + 2.22, -3.5); const m = std({ color: '#1d1f20', roughness: 0.55 }); const pr = [[0.02, 0]]; for (let i = 0; i <= 8; i++) { const y = i * 0.13; pr.push([0.6, y], [0.6, y + 0.07], [0.57, y + 0.085], [0.57, y + 0.115]); } pr.push([0.52, 1.24], [0.24, 1.36], [0.24, 1.44], [0.0, 1.45]);
    const t = new THREE.Mesh(new THREE.LatheGeometry(pr.map((p) => new THREE.Vector2(...p)), 36), m); t.castShadow = true; g.add(t); scene.add(g); fin(g, 0.35);
  }
  const grassT = tex.grass; grassT.repeat.set(3.6, 1.6);
  const lawn = add(new THREE.PlaneGeometry(7.3, 3.1), std({ map: grassT, color: '#d3f29a', roughness: 1 }), -1.9, 0.012, 3.72, false); lawn.rotation.x = -Math.PI / 2;
  const leafMat = (o) => { const m = concrete({ color: o.color, vary: 0.7, amt: 0, edge: 1, drop: o.drop, span: 0.5, rough: 0.8, bump: 0 }); m.side = THREE.DoubleSide; return m; };
  const gm = leafMat({ color: '#93c052', drop: 0.01 });
  { const g = new THREE.BufferGeometry(), v = []; for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * 0.022, z = Math.sin(a) * 0.022, nx = Math.cos(a + 1.5) * 0.007, nz = Math.sin(a + 1.5) * 0.007; v.push(x - nx, 0, z - nz, x + nx, 0, z + nz, x * 2.6, 0.085, z * 2.6); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(v.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
    const list = Array.from({ length: lite ? 1600 : 4200 }, () => ({ x: mix(-5.45, 1.65, r()), y: 0.01, z: mix(2.2, 5.2, r()), ry: r() * 6, sx: 1, t: r() })); scene.add(instances(g, gm, list, { cast: false })); }
  // neem: a leaning trunk with a loose crown
  const lm = leafMat({ color: '#86b84c', drop: 0.6 }), trunk = new THREE.Group(); trunk.position.set(-4.5, 0, 3.9); scene.add(trunk);
  {
    const bark = std({ color: '#5d4a38', roughness: 1 }), tube = (pts, a) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), 12, a, 7), bark); o.castShadow = true; trunk.add(o); };
    tube([[0, 0, 0], [0.06, 0.8, 0.02], [-0.03, 1.6, 0.05], [0.05, 2.4, 0]], 0.085); tube([[0, 1.5, 0.04], [0.35, 2.1, 0.2], [0.75, 2.6, 0.3]], 0.045); tube([[0, 1.6, 0.04], [-0.4, 2.2, -0.1], [-0.7, 2.7, -0.3]], 0.045); tube([[0, 1.9, 0], [0.1, 2.5, -0.35], [0.15, 3.0, -0.6]], 0.04);
    const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.055, 0.07, 0, 0.19); s.quadraticCurveTo(-0.055, 0.07, 0, 0); const parts = new THREE.ShapeGeometry(s, 3); parts.deleteAttribute('uv'); parts.rotateX(-0.9);
    const list = [], blobs = [[0, 3.0, 0, 0.75], [0.7, 2.75, 0.3, 0.55], [-0.7, 2.85, -0.3, 0.6], [0.15, 3.35, -0.5, 0.55], [0.1, 2.7, 0.6, 0.45]];
    for (let i = 0; i < (lite ? 900 : 2200); i++) { const b = blobs[i % 5], a = r() * 6.28, u = r() * 2 - 1, q = Math.sqrt(1 - u * u), R = b[3] * (0.55 + 0.45 * Math.cbrt(r())); list.push({ x: -4.5 + b[0] + Math.cos(a) * q * R, y: b[1] + u * R * 0.75, z: 3.9 + b[2] + Math.sin(a) * q * R, ry: r() * 6.28, t: r() }); }
    scene.add(instances(parts, lm, list, { receive: true }));
  }

  /* ---------- strapped pallet of stamped bricks, as they leave the plant ---------- */
  const pallet = new THREE.Group(); pallet.position.set(-3.6, 0, 3.6); pallet.rotation.y = 0.25; scene.add(pallet);
  { const list = [], nx = 4, nz = 7, ny = 9; const g = shape.brick().clone(); g.rotateX(Math.PI / 2); // on edge, stamp facing out
    const gm2 = mat.pallet;
    for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) if (x === 0 || x === nx - 1 || z === 0 || z === nz - 1 || y === ny - 1) list.push({ x: (x - 1.5) * 0.236, y: 0.16 + y * 0.114, z: (z - 3) * 0.084, t: y / ny + r() * 0.05 });
    pallet.add(instances(g, gm2, list)); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(B(0.95, 0.09, 0.1), wood); b.position.set(0, 0.05, -0.24 + i * 0.24); b.castShadow = true; pallet.add(b); }
    const st = std({ color: '#4da32c', roughness: 0.45 }); [-0.24, 0.24].forEach((x) => { const s = new THREE.Mesh(B(0.022, 1.045, 0.604), st); s.position.set(x, 0.615, 0); pallet.add(s); }); }

  /* ---------- the first brick ---------- */
  const heroMat = concrete({ color: '#a9a8a3', vary: 0, amt: 0.75, edge: 1, tex: 5, bump: 0.0011 }); heroMat.vertexColors = true;
  const hero = new THREE.Mesh(shape.heroBrick(), heroMat); hero.castShadow = hero.receiveShadow = true; hero.position.copy(HB); scene.add(hero);
  const hb = { y: 1, vy: 0, spin: 0, landed: false, bounce: 0, tx: 0, tz: 0 };
  /* dust ring when it lands */
  const D = 70, dustG = new THREE.BufferGeometry(), dp = new Float32Array(D * 3), dv = Array.from({ length: D }, () => { const a = r() * 6.28, s = 0.16 + r() * 0.34; return [Math.cos(a) * s * 1.2, 0.05 + r() * 0.12, Math.sin(a) * s, r()]; });
  dustG.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 0 }, s: { value: 1 } }, vertexShader: 'uniform float s; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=s/-m.z; }', fragmentShader: 'uniform float a; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(.86,.74,.58,a*smoothstep(.5,0.,d)*.22); }' }));
  dust.position.set(HB.x, 0.01, HB.z); dust.frustumCulled = false; scene.add(dust); let dustT = 9;

  const lamp = new THREE.PointLight('#ffb066', 0, 6, 1.6); lamp.position.set(1.15, 1.95, 1.15); scene.add(lamp);

  /* ---------- per frame ---------- */
  const cp = V(0, 0, 0), ct = V(0, 0, 0), col = C('#fff'), bg = C('#fff'), e5 = (t) => t * t * t * (t * (6 * t - 15) + 10);
  let W = 1, Hh2 = 1, lastKey = '', shake = 0;
  const api = {
    scene, camera, count, bg, bgCss: '#dfe2dc', shadowDirty: true, hero: hb,
    total: Object.values(count).reduce((a, b) => a + b, 0),
    drop() { hb.y = 0.75; hb.vy = 0; hb.landed = false; hb.bounce = 0; hb.tx = (Math.random() - 0.5) * 1.1; hb.tz = (Math.random() - 0.5) * 0.9; hb.spin = (Math.random() - 0.5) * 1.4; },
    hop() { if (hb.landed && hb.y < 0.001) { hb.vy = 1.25; hb.landed = false; hb.bounce = 1; hb.spin = Math.PI * 2; } },
    settle() { hb.y = 0; hb.landed = true; hb.tx = hb.tz = hb.spin = 0; },
    resize(w, h) { W = w; Hh2 = h; camera.aspect = w / h; },
    /** s: 0 hero, 1 empty plot, 2..6 each product finished, 7 done, 8 evening */
    update(dt, t, s, ptr, calm, drift = 0) {
      const eve = s >= 7.5, ss = eve ? 7 : clamp(s, 0, 7);
      // camera
      const i = Math.min(6, Math.floor(ss)), f = e5(clamp((ss - i) / 0.82)), a = SHOTS[i], b = SHOTS[i + 1], port = W / Hh2 < 0.9;
      if (i === 0) { // pull back on a curve: rise first, then travel
        const k = f, k2 = k ** 2.6; cp.lerpVectors(a.p, b.p, k2); cp.y = mix(a.p.y, b.p.y, k ** 2.0); ct.lerpVectors(a.t, b.t, k2);
      } else { cp.lerpVectors(a.p, b.p, f); ct.lerpVectors(a.t, b.t, f); const arc = Math.sin(f * Math.PI); cp.x *= 1 + arc * 0.08; cp.z += arc * (a.p.x * b.p.x < 0 ? 3.2 : 0.3); }
      const ka = a.m[0], kb = b.m[0], pull = (port ? mix(ka, kb, f) : W / Hh2 < 1.3 ? 1.22 : 1) * (eve ? (W <= 900 ? 0.95 : 1.22) : 1);
      cp.sub(ct).multiplyScalar(pull);
      const ang = (calm ? 0 : Math.sin(t * 0.17) * 0.018) + ptr.x * (ss < 0.5 ? 0.12 : 0.07) + drift; cp.applyAxisAngle(V(0, 1, 0), ang); cp.y += ptr.y * cp.length() * 0.03; cp.add(ct);
      shake *= Math.pow(0.0008, dt); if (!calm) cp.y += (Math.random() - 0.5) * shake;
      camera.position.copy(cp); camera.lookAt(ct); camera.fov = 30; 
      const sx = port ? mix(a.m[1], b.m[1], f) : mix(a.s[0], b.s[0], f), sy = port ? mix(a.m[2], b.m[2], f) : mix(a.s[1], b.s[1], f), ex = eve ? (W <= 900 ? 0 : -0.17) : sx, ey = eve ? (W <= 900 ? 0 : -0.21) : sy;
      camera.setViewOffset(W, Hh2, -ex * W, ey * Hh2, W, Hh2); camera.updateProjectionMatrix();

      // builds
      const step = (n, a = 0, b = 1) => clamp((ss - n - a) / (b - a));
      lime.forEach((l, k) => { const v = clamp(smooth(0.25, 0.95, ss) * 1.6 - k * 0.07); l.scale.x = Math.max(0.0001, l.userData.l * v); l.visible = v > 0 && ss < 6.2; });
      mat.solid.u.uBuild.value = step(1, 0.06, 0.66); const sl = smooth(0.62, 0.76, ss - 1); slab.visible = sl > 0; slab.position.y = roofY + roofT / 2 + (1 - sl) * 3; slab.scale.setScalar(mix(0.92, 1, sl));
      mat.mumty.u.uBuild.value = step(1, 0.72, 0.94); const ms = smooth(0.9, 1, ss - 1); mSlab.visible = ms > 0; mSlab.position.y = top + 2.16 + (1 - ms) * 2; lintels.forEach((l) => { const k = smooth(0.5, 0.64, ss - 1); l.visible = k > 0; l.scale.setScalar(Math.max(0.001, k)); });
      mat.brick.u.uBuild.value = step(2, 0.1, 0.92); mat.hollow.u.uBuild.value = step(3, 0.1, 0.92); mat.paver.u.uBuild.value = step(4, 0.08, 0.94); mat.kerb.u.uBuild.value = step(5, 0.1, 0.85);
      const fi = step(6, 0, 0.62); finish.forEach((o) => { const k = smooth(o.userData.t, o.userData.t + 0.35, fi * 1.1); o.visible = k > 0; o.scale.setScalar(Math.max(0.001, k)); });
      const gr = step(5, 0.45, 1) ; gm.u.uBuild.value = gr; lawn.visible = gr > 0; lawn.scale.x = Math.max(0.001, smooth(0, 0.7, gr)); lm.u.uBuild.value = step(6, 0.1, 0.7); const tk = smooth(0, 0.3, step(6, 0, 0.6)); trunk.visible = tk > 0; trunk.scale.setScalar(Math.max(0.001, tk));
      const pk = smooth(0.35, 0.9, ss) * (1 - smooth(5.0, 5.3, ss)); pallet.visible = pk > 0; mat.pallet.u.uBuild.value = clamp((ss - 0.35) / 0.55); pallet.scale.setScalar(Math.max(0.001, 1 - smooth(5.0, 5.3, ss)));

      // first brick
      hero.visible = ss < 1.5;
      if (hero.visible) {
        if (!hb.landed) { hb.vy -= 5.4 * dt; hb.y += hb.vy * dt; const k = clamp(hb.y / 0.4); hero.rotation.set(hb.tx * k, 0.42 + hb.spin * k, hb.tz * k);
          if (hb.y <= 0 && hb.vy < 0) { hb.y = 0; if (hb.bounce < 1 && Math.abs(hb.vy) > 1) { hb.vy = -hb.vy * 0.16; hb.bounce = 1; hb.tx *= 0.15; hb.tz *= 0.15; hb.spin = 0; dustT = 0; if (ss < 0.4) shake = 0.02; } else { hb.vy = 0; hb.landed = true; hb.spin = 0; if (dustT > 0.6) { dustT = 0; if (ss < 0.4) shake = 0.012; } hero.rotation.set(0, 0.42, 0); } } }
        else hero.rotation.set(0, 0.42, 0);
        hero.position.set(HB.x, HB.y + hb.y, HB.z); hero.scale.setScalar(1 - smooth(1.05, 1.4, ss)); api.shadowDirty ||= !hb.landed;
      }
      dustT += dt; dust.visible = dustT < 1.6; if (dust.visible) { const k = 1 - Math.exp(-dustT * 3.2); dv.forEach((v, n) => { dp[n * 3] = v[0] * k; dp[n * 3 + 1] = v[1] * k * (1 - dustT * 0.25); dp[n * 3 + 2] = v[2] * k; }); dustG.attributes.position.needsUpdate = true; dust.material.uniforms.a.value = 1 - dustT / 1.6; dust.material.uniforms.s.value = Hh2 * 0.17; }

      // light: morning to evening
      const d0 = eve ? DAY[8] : DAY[i], d1 = eve ? DAY[8] : DAY[i + 1], g = eve ? 0 : clamp(ss - i);
      light.color.lerpColors(d0.c, d1.c, g); light.intensity = mix(d0.k, d1.k, g); scene.environmentIntensity = mix(d0.env, d1.env, g); bg.lerpColors(d0.bg, d1.bg, g); api.bgCss = '#' + bg.getHexString();
      const sz = mix(0.55, 10.5, smooth(0, 0.7, ss)), cx = mix(HB.x, 0, smooth(0, 0.7, ss)), cz = mix(HB.z, 1, smooth(0, 0.7, ss));
      const sp = col && V(0, 0, 0).lerpVectors(d0.sun, d1.sun, g).normalize().multiplyScalar(18); light.position.set(cx + sp.x, sp.y, cz + sp.z); light.target.position.set(cx, 0, cz);
      const sc = light.shadow.camera; if (Math.abs(sc.right - sz) > 0.001) { sc.left = -sz; sc.right = sz; sc.top = sz; sc.bottom = -sz; sc.updateProjectionMatrix(); light.shadow.normalBias = mix(0.0008, 0.02, sz / 10.5); }
      glass.emissiveIntensity = eve ? 1.5 : 0; lamp.intensity = eve ? 9 : 0;
      const key = `${ss.toFixed(4)}${eve}`; if (key !== lastKey) { api.shadowDirty = true; lastKey = key; }
    },
  };
  return api;
}
