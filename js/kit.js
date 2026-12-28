/* Shared kit: true-size block shapes (metres), the concrete material, and running-bond walls. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- sizes: nominal pitch includes the 10 mm joint. Change here if UniBrick's sizes differ ---------- */
export const SIZE = {
  block: { l: 0.4, h: 0.2, d: 0.2 },
  brick: { l: 0.23, h: 0.075, d: 0.11 },
  joint: 0.01,
};

/* ---------- textures ---------- */
const loader = new THREE.TextureLoader();
export const tex = {};
export async function loadTextures(onProgress) {
  const jobs = { concrete: 'concrete.webp', soil: 'soil.webp', soilN: 'soil_n.webp', grass: 'grass.webp' };
  let n = 0; const names = Object.entries(jobs);
  await Promise.all(names.map(async ([k, f]) => {
    const t = await loader.loadAsync('assets/' + f);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    if (k === 'soil' || k === 'grass') t.colorSpace = THREE.SRGBColorSpace;
    tex[k] = t; onProgress?.(++n / names.length);
  }));
  tex.stamp = stampTexture();
}

/* The UNI stamp that is pressed into the real bricks: height map, white = pressed in */
export function stampCanvas(w = 512, h = 246) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
  x.fillStyle = '#343434'; x.beginPath(); x.roundRect(w * 0.12, h * 0.16, w * 0.76, h * 0.68, h * 0.12); x.fill();
  // letters drawn as strokes, so they look the same whatever fonts the device has
  const t = h * 0.27, b = h * 0.73, k = h * 0.125, W = h * 0.34; x.strokeStyle = '#fff'; x.lineWidth = k; x.lineJoin = 'miter'; x.filter = `blur(${h * 0.006}px)`; x.beginPath();
  let l = w * 0.235; x.moveTo(l, t); x.lineTo(l, b - W / 2 + k / 2); x.arc(l + W / 2, b - W / 2 - k / 2 + k / 2, W / 2, Math.PI, 0, true); x.lineTo(l + W, t);
  l = w * 0.485; x.moveTo(l, b + k / 2); x.lineTo(l, t); x.moveTo(l + W, b + k / 2); x.lineTo(l + W, t); x.moveTo(w * 0.755, t); x.lineTo(w * 0.755, b + k / 2); x.stroke();
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(l - k / 2, t); x.lineTo(l + k * 0.62, t); x.lineTo(l + W + k / 2, b + k / 2); x.lineTo(l + W - k * 0.62, b + k / 2); x.fill();
  return c;
}
function stampTexture() { const t = new THREE.CanvasTexture(stampCanvas()); t.anisotropy = 8; return t; }

/* ---------- concrete ---------- */
const VERT_HEAD = `
attribute float aT; attribute float aSeed; varying vec3 vLP; varying vec3 vLN; varying float vSeed;
uniform float uBuild, uSpan, uDrop;
mat3 kitRot(float a, float b){ float c=cos(a),s=sin(a),d=cos(b),e=sin(b); return mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,d,e, 0.,-e,d); }
float kitK(){ return uDrop <= 0. ? 1. : clamp((uBuild*(1.+uSpan)-aT)/uSpan,0.,1.); }
`;
const VERT_NORMAL = `
vLN = objectNormal; float kK = kitK(); float kE = 1.-pow(1.-kK,3.); 
mat3 kR = kitRot((1.-kE)*(aSeed-.5)*3., (1.-kE)*(fract(aSeed*13.7)-.5)*2.4);
objectNormal = kR*objectNormal;`;
const VERT_MOVE = `
vLP = position; vSeed = aSeed;
transformed = kR*transformed*smoothstep(0.,.3,kK);
transformed.y += (1.-kE)*uDrop*(.7+.6*fract(aSeed*5.3));
transformed.x += (1.-kE)*(fract(aSeed*7.3)-.5)*uDrop*.6;
transformed.z += (1.-kE)*(fract(aSeed*3.1)-.5)*uDrop*.6;`;
const DEPTH_MOVE = `
float kK = kitK(); float kE = 1.-pow(1.-kK,3.); mat3 kR = kitRot((1.-kE)*(aSeed-.5)*3., (1.-kE)*(fract(aSeed*13.7)-.5)*2.4);` + VERT_MOVE;

const NOISE = `
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }`;

/**
 * Concrete, textured from the block's own space so every block is different.
 * o: color, half [x,y,z] for darker joints, vary (tint spread), bump, stamp ('y'), drop (>0 = builds in),
 *    wet / crumble (adds those uniforms), hollow (darkens the cores)
 */
export function concrete(o = {}) {
  const u = {
    uDet: { value: tex.concrete }, uTex: { value: o.tex ?? 1.6 }, uAmt: { value: o.amt ?? 0.9 }, uVar: { value: o.vary ?? 0.16 }, uBump: { value: o.bump ?? 0.004 },
    uHalf: { value: new THREE.Vector3(...(o.half ?? [9, 9, 9])) }, uEdge: { value: o.edge ?? 0.62 },
    uBuild: { value: 1 }, uSpan: { value: o.span ?? 0.12 }, uDrop: { value: o.drop ?? 0 },
    uStamp: { value: tex.stamp }, uWet: { value: 0 }, uDry: { value: 0 }, uGone: { value: 0 },
  };
  const m = new THREE.MeshStandardMaterial({ color: o.color ?? '#b9b7b0', roughness: o.rough ?? 0.92, metalness: 0 });
  const defs = `${o.stamp ? `#define STAMP\n${o.stamp === 'z' ? '#define STAMPZ\n' : ''}` : ''}${o.wet ? '#define WET\n' : ''}${o.crumble ? '#define CRUMBLE\n' : ''}${o.hollow ? '#define HOLLOW\n' : ''}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>' + VERT_NORMAL)
      .replace('#include <begin_vertex>', '#include <begin_vertex>' + VERT_MOVE);
    s.fragmentShader = defs + s.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vLP; varying vec3 vLN; varying float vSeed;
uniform sampler2D uDet, uStamp; uniform float uTex,uAmt,uVar,uBump,uEdge,uWet,uDry,uGone; uniform vec3 uHalf; ${NOISE}`)
      .replace('#include <map_fragment>', `
vec3 an = abs(vLN); bool isY = an.y>an.x && an.y>an.z;
vec2 q = (isY ? vLP.xz : an.x>an.z ? vLP.zy : vLP.xy)*uTex + vec2(vSeed*7.13, vSeed*3.71);
float det = texture2D(uDet,q).r*.62 + texture2D(uDet,q*3.7+.31).r*.38;
diffuseColor.rgb *= mix(1., clamp(det*2.,0.,1.7), uAmt)*(1.+(vSeed-.5)*uVar);
vec3 eq = max(uHalf-abs(vLP),0.); float emn=min(eq.x,min(eq.y,eq.z)), emx=max(eq.x,max(eq.y,eq.z)), emd=eq.x+eq.y+eq.z-emn-emx;
diffuseColor.rgb *= mix(uEdge,1.,smoothstep(0.,.011,emd));
float bh = det*uBump; float kRough = 1.;
#ifdef STAMP
 #ifdef STAMPZ
 bool onS = !isY && an.z>an.x; vec2 suv = vec2(vLP.x*sign(vLN.z), vLP.y)/(uHalf.xy*2.)+.5;
 #else
 bool onS = isY; vec2 suv = vec2(vLP.x, -vLP.z*sign(vLN.y))/(uHalf.xz*2.)+.5;
 #endif
 if(onS){ float st = texture2D(uStamp, suv).r; bh -= st*.006; diffuseColor.rgb *= 1.-st*.3; }
#endif
#ifdef HOLLOW
 if(!isY && eq.x>.015 && eq.z>.015) diffuseColor.rgb *= mix(.28,.8,smoothstep(-uHalf.y,uHalf.y,vLP.y));
#endif
#ifdef WET
 { float n = vn(vLP*26.)*.6+vn(vLP*70.)*.4; float lv = uWet*1.45-.2+n*.14; float lvl = 1.-smoothstep(lv-.05, lv, 1.-(vLP.y+uHalf.y)/(2.*uHalf.y)); 
   float df = uDry*1.35; float dry = uDry<=0. ? 1. : smoothstep(df-.3, df, n); float w = lvl*dry*step(.001,uWet);
   diffuseColor.rgb *= mix(1.,.46,w); diffuseColor.rgb *= 1.+.16*uDry*(1.-w); kRough = mix(1.,.3,w); }
#endif
#ifdef CRUMBLE
 { float n = vn(vLP*22.)*.55 + vn(vLP*61.)*.3 + (vLP.y+uHalf.y)/(2.*uHalf.y)*-.25+.25; if(n < uGone*1.12) discard; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62,.47,.3), clamp(1.-(n-uGone*1.12)*9.,0.,1.)*step(.001,uGone)*.8); }
#endif`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= kRough;')
      .replace('#include <normal_fragment_maps>', `
{ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); vec3 r1=cross(py,normal), r2=cross(normal,px); float fd=dot(px,r1)*faceDirection;
  vec3 g = sign(fd)*(dFdx(bh)*r1+dFdy(bh)*r2); normal = normalize(abs(fd)*normal-g); }`);
  };
  m.customProgramCacheKey = () => 'concrete' + defs;
  m.u = u;
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_HEAD).replace('#include <begin_vertex>', '#include <begin_vertex>' + DEPTH_MOVE);
    if (o.crumble) s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uGone;`).replace('#include <map_fragment>', 'if(uGone>.6) discard;');
  };
  d.customProgramCacheKey = () => 'concreteD' + defs;
  m.depth = d;
  return m;
}

/* ---------- shapes ---------- */
const g = {};
const once = (k, f) => (g[k] ??= f());
const box = (l, h, d, r = 0.006, s = 1) => new RoundedBoxGeometry(l, h, d, s, r);
function extrude(shape, h, b = 0.005, curve = 3) { // shape in x/z, height along y, centred on y
  const e = new THREE.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: curve });
  e.rotateX(-Math.PI / 2); e.translate(0, -h / 2 + b, 0); e.deleteAttribute('uv'); return e;
}
const rr = (P, x, y, w, h, r) => { const p = new P(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return p; };
export const PAVER = { l: 0.225, d: 0.1125, h: 0.06, a: 0.016 };
export const shape = {
  solid: () => once('solid', () => box(0.408, 0.208, 0.2)),
  brick: () => once('brick', () => box(0.238, 0.083, 0.11, 0.004)),
  hollow: () => once('hollow', () => {
    const s = new THREE.Shape([[-0.204, -0.1], [0.204, -0.1], [0.204, 0.1], [-0.204, 0.1]].map((p) => new THREE.Vector2(...p)));
    s.holes.push(rr(THREE.Path, -0.166, -0.064, 0.147, 0.128, 0.022), rr(THREE.Path, 0.019, -0.064, 0.147, 0.128, 0.022));
    return extrude(s, 0.208, 0.004);
  }),
  // zig-zag interlocking paver: each long edge is the same wave, so rows lock when shifted by half
  paver: () => once('paver', () => {
    const { l, d, h, a } = PAVER, f = [[0, 0], [1 / 8, -a], [3 / 8, a], [1 / 2, 0], [5 / 8, -a], [7 / 8, a], [1, 0]], k = 0.0012;
    const lo = f.map(([u, v]) => new THREE.Vector2(mix(-l / 2 + k, l / 2 - k, u), v - d / 2 + k)), hi = f.map(([u, v]) => new THREE.Vector2(mix(-l / 2 + k, l / 2 - k, u), v + d / 2 - k)).reverse();
    return extrude(new THREE.Shape([...lo, ...hi]), h, 0.005);
  }),
  kerb: () => once('kerb', () => {
    const s = new THREE.Shape([[-0.075, -0.15], [0.075, -0.15], [0.075, 0.08], [0.045, 0.15], [-0.075, 0.15]].map((p) => new THREE.Vector2(...p)));
    const e = new THREE.ExtrudeGeometry(s, { depth: 0.59, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelOffset: -0.004, bevelSegments: 1 });
    e.rotateY(Math.PI / 2); e.translate(-0.295, 0, 0); e.deleteAttribute('uv'); return e; // length on x, face on -z
  }),
  /* close-up brick: dense mesh, stamp and worn edges pushed into the geometry */
  heroBrick: () => once('hero', () => {
    const L = 0.23, H = 0.075, D = 0.11, N = [150, 36, 76];
    const faces = [];
    const plane = (w, h, sw, sh, rx, ry, off) => { const p = new THREE.PlaneGeometry(w, h, sw, sh); p.rotateX(rx); p.rotateY(ry); p.translate(...off); faces.push(p); };
    plane(L, D, 300, 144, -Math.PI / 2, 0, [0, H / 2, 0]); plane(L, D, 40, 20, Math.PI / 2, 0, [0, -H / 2, 0]);
    plane(L, H, N[0], N[1], 0, 0, [0, 0, D / 2]); plane(L, H, N[0], N[1], 0, Math.PI, [0, 0, -D / 2]);
    plane(D, H, N[2], N[1], 0, Math.PI / 2, [L / 2, 0, 0]); plane(D, H, N[2], N[1], 0, -Math.PI / 2, [-L / 2, 0, 0]);
    const m = mergeGeometries(faces); const p = m.attributes.position, nrm = m.attributes.normal;
    const c = stampCanvas(460, 220), px = c.getContext('2d').getImageData(0, 0, 460, 220).data;
    const st = (x, z) => { const i = Math.round(clamp(x / L + 0.5) * 459), j = Math.round(clamp(z / D + 0.5) * 219); return px[(j * 460 + i) * 4] / 255; };
    const h3 = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = (t) => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z);
      const a = (i, j) => mix(h3(X, Y + i, Z + j), h3(X + 1, Y + i, Z + j), u); return mix(mix(a(0, 0), a(1, 0), v), mix(a(0, 1), a(1, 1), v), w); };
    const col = new Float32Array(p.count * 3), hv = [L / 2, H / 2, D / 2], r = 0.0045;
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], n0 = [nrm.getX(i), nrm.getY(i), nrm.getZ(i)];
      const chip = r * (0.55 + 1.5 * vn(v[0] * 60, v[1] * 60, v[2] * 60) ** 2);
      // rounded, chipped edges: pull the point back to a rounded box surface
      const inner = v.map((k, a) => clamp(k, -hv[a] + chip, hv[a] - chip)), dlt = v.map((k, a) => k - inner[a]), len = Math.hypot(...dlt);
      let q = len > 1e-6 ? inner.map((k, a) => k + (dlt[a] / len) * Math.min(chip, len)) : v;
      const rough = (vn(v[0] * 140, v[1] * 140, v[2] * 140) - 0.5) * 0.0009 + (vn(v[0] * 420, v[1] * 420, v[2] * 420) - 0.5) * 0.0005;
      const pore = Math.max(0, vn(v[0] * 260 + 9, v[1] * 260, v[2] * 260) - 0.86) * 0.009;
      const s = n0[1] > 0.5 ? st(v[0], v[2]) : 0, edge = smooth(0.0002, 0.007, Math.min(...v.map((k, a) => (n0[a] ? 1 : hv[a] - Math.abs(k))))), push = (rough - pore) * edge - s * 0.0072;
      q = q.map((k, a) => k + n0[a] * push);
      p.setXYZ(i, ...q);
      const sh = 1 - s * 0.6 - pore * 90 * edge + (len > 1e-6 ? 0.08 : 0); col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = clamp(sh, 0.35, 1.15);
    }
    m.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.deleteAttribute('uv');
    m.computeVertexNormals(); return m;
  }),
};

/* ---------- instances ----------
   items: {x,y,z, ry, sx, t (0..1 order)}. Returns an InstancedMesh whose blocks fly in with material.u.uBuild. */
const M4 = new THREE.Matrix4(), Qn = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), PP = new THREE.Vector3(), SS = new THREE.Vector3();
export function instances(geometry, material, items, { max = items.length, cast = true, receive = true, seed = 1 } = {}) {
  const geo = geometry.clone(), r = rng(seed);
  geo.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(max), 1));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: max }, r), 1));
  const m = new THREE.InstancedMesh(geo, material, max);
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.customDepthMaterial = material.depth;
  m.fill = (list) => {
    const n = Math.min(list.length, max), at = geo.attributes.aT;
    for (let i = 0; i < n; i++) { const o = list[i]; m.setMatrixAt(i, M4.compose(PP.set(o.x, o.y, o.z), Qn.setFromAxisAngle(UP, o.ry ?? 0), SS.set(o.sx ?? 1, 1, 1))); at.setX(i, o.t ?? i / Math.max(1, n)); }
    m.count = n; m.instanceMatrix.needsUpdate = true; at.needsUpdate = true; return m;
  };
  return m.fill(items);
}

/* Running bond along +u. openings: [u0,u1,v0,v1]. Returns pieces as {u, v, w} (centre u, bottom v, width). */
export function bond(len, courses, { l = 0.41, h = 0.21, openings = [], shift = 0 } = {}) {
  const out = [];
  for (let c = 0; c < courses; c++) {
    const v = c * h, off = (c + shift) % 2 ? -l / 2 : 0;
    for (let a = off; a < len - 0.02; a += l) {
      let parts = [[Math.max(0, a), Math.min(len, a + l)]];
      for (const [u0, u1, v0, v1] of openings) if (v + h * 0.5 > v0 && v + h * 0.5 < v1) parts = parts.flatMap(([p, q]) => (q <= u0 || p >= u1 ? [[p, q]] : [[p, Math.min(q, u0)], [Math.max(p, u1), q]].filter(([m, n]) => n - m > 0.05)));
      for (const [p, q] of parts) if (q - p > 0.05) out.push({ u: (p + q) / 2, v, w: q - p, c });
    }
  }
  return out;
}

/* sky light without an HDRI file: a small gradient room, prefiltered */
export function skyEnv(renderer, top, horizon, ground) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 24, 16), p = geo.attributes.position, c = new Float32Array(p.count * 3);
  const T = new THREE.Color(top), H = new THREE.Color(horizon), G = new THREE.Color(ground), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; k.copy(H).lerp(y > 0 ? T : G, Math.pow(Math.abs(y), 0.6)); k.toArray(c, i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.02).texture; pm.dispose(); geo.dispose(); return t;
}
export function sun(scene, { color = '#fff0da', power = 3, pos = [-5, 8, 5], size = 8, map = 2048, far = 40, target = [0, 0, 0] } = {}) {
  const l = new THREE.DirectionalLight(color, power); l.position.set(...pos); l.target.position.set(...target); l.castShadow = true; l.shadow.mapSize.setScalar(map);
  Object.assign(l.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 0.1, far }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.02; l.shadow.radius = 4;
  scene.add(l, l.target); return l;
}
