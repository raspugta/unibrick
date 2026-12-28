/* The smaller 3D sets: the 4 checks, the sasta-block wall, the calculator wall and the paver studio. */
import * as THREE from 'three';
import { clamp, mix, smooth, rng, concrete, shape, instances, bond, skyEnv, sun, tex, PAVER, SIZE } from './kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const floor = (scene, o = 0.22, c = '#1c2422', y = 0) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: c, opacity: o })); f.rotation.x = -Math.PI / 2; f.position.y = y; f.receiveShadow = true; scene.add(f); return f; };
const frame = (cam, w, h, sx, sy) => { cam.aspect = w / h; cam.setViewOffset(w, h, -sx * w, sy * h, w, h); cam.updateProjectionMatrix(); };
let env; const useEnv = (r) => (env ??= skyEnv(r, '#cfdde6', '#f6f3ea', '#a59a88'));

/* ============ 4 checks: loose grains -> pressed -> wetted -> cured ============ */
export function createChecks(renderer, { lite }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, 0.05, 20); scene.environment = useEnv(renderer); scene.environmentIntensity = 0.75;
  sun(scene, { size: 0.75, pos: [-2.2, 3.4, 2.2], power: 3, map: 1024, far: 10 }); floor(scene, 0.24);
  const L = 0.4, H = 0.2, D = 0.2, N = lite ? 9000 : 24000, r = rng(4), G = () => (r() + r() + r() - 1.5) / 1.5;
  const block = new THREE.Mesh(shape.hollow(), concrete({ color: '#aeaea9', half: [0.204, 0.104, 0.1], hollow: true, wet: true, crumble: true, edge: 0.86, tex: 2.6, amt: 0.95, bump: 0.0022 }));
  block.castShadow = block.receiveShadow = true; block.position.y = H / 2 + 0.02; block.customDepthMaterial = block.material.depth; scene.add(block);
  // grains: three heaps (cement, sand, stone dust), then loose in the mould, then packed
  const heap = new Float32Array(N * 3), loose = new Float32Array(N * 3), pack = new Float32Array(N * 3), col = new Float32Array(N * 3), rnd = new Float32Array(N * 2);
  const HEAPS = [[-0.31, 0.02, 0.12, '#8f979a'], [0.02, -0.12, 0.155, '#c9a368'], [0.33, 0.05, 0.13, '#6b6a68']], C = HEAPS.map((h) => new THREE.Color(h[3])), c = new THREE.Color();
  const solid = (x, z) => !((x > -0.166 && x < -0.019 && Math.abs(z) < 0.064) || (x > 0.019 && x < 0.166 && Math.abs(z) < 0.064));
  for (let i = 0; i < N; i++) {
    const k = r() < 0.24 ? 0 : r() < 0.55 ? 1 : 2, h = HEAPS[k], a = r() * 6.283, q = Math.sqrt(r()), R = h[2] * q; heap.set([h[0] + Math.cos(a) * R + G() * 0.012, Math.max(0.003, (h[2] * 0.72) * (1 - q) * (0.75 + 0.25 * r()) + r() * 0.006), h[1] + Math.sin(a) * R + G() * 0.012], i * 3);
    let x, z; do { x = (r() - 0.5) * L; z = (r() - 0.5) * D; } while (!solid(x, z));
    const face = r(); if (face < 0.3) z = Math.sign(z) * D / 2; else if (face < 0.45) x = Math.sign(x) * L / 2; let y = face > 0.45 && face < 0.75 ? 1 : r();
    pack.set([x, 0.02 + y * H, z], i * 3); loose.set([x + G() * 0.012, 0.02 + y * H * 1.5 + (y > 0.96 ? Math.abs(G()) * 0.05 : 0), z + G() * 0.012], i * 3);
    c.copy(C[k]).multiplyScalar(0.75 + r() * 0.5); c.toArray(col, i * 3); rnd.set([r(), r()], i * 2);
  }
  const cones = HEAPS.map((h) => { const o = new THREE.Mesh(new THREE.ConeGeometry(h[2] * 0.97, h[2] * 0.6, 40), new THREE.MeshStandardMaterial({ color: new THREE.Color(h[3]).multiplyScalar(0.55), roughness: 1 })); o.position.set(h[0], h[2] * 0.3, h[1]); o.castShadow = o.receiveShadow = true; scene.add(o); return o; });
  const g = new THREE.BufferGeometry(); for (const [k, v, n] of [['position', heap, 3], ['aLoose', loose, 3], ['aPack', pack, 3], ['aCol', col, 3], ['aR', rnd, 2]]) g.setAttribute(k, new THREE.BufferAttribute(v, n));
  const u = { uS: { value: 0 }, uT: { value: 0 }, uPx: { value: 1 }, uA: { value: 1 }, uM: { value: new THREE.Vector3(9, 9, 9) } };
  const grains = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: `
    attribute vec3 aLoose,aPack,aCol; attribute vec2 aR; uniform float uS,uT,uPx,uA; uniform vec3 uM; varying vec3 vC;
    void main(){ float a=smoothstep(aR.x*.45,aR.x*.45+.55,smoothstep(.55,1.05,uS)); float b=smoothstep(1.12,1.72,uS);
      vec3 p=mix(position,aLoose,a); p.y+=sin(a*3.1416)*(.28+.3*aR.y); float sw=sin(a*3.1416); p.x+=sw*sin(aR.y*40.)*.07; p.z+=sw*cos(aR.x*40.)*.07;
      p=mix(p,aPack,b); float vib=smoothstep(1.05,1.15,uS)*(1.-smoothstep(1.62,1.8,uS)); p+=vib*.0035*vec3(sin(uT*90.+aR.x*50.),sin(uT*110.+aR.y*50.),sin(uT*100.+aR.x*90.));
      vec3 d=p-uM; float l=length(d); p+=normalize(d+1e-4)*.09*smoothstep(.13,0.,l)*(1.-b); p.y=max(p.y,.003);
      vec4 m=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; float sz=mix(.0042,.0085,aR.y*aR.y); gl_PointSize=uPx*sz*uA/-m.z; vC=mix(aCol,vec3(dot(aCol,vec3(.33)))*1.02,b*.8); }`,
    fragmentShader: `varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; vec3 n=vec3(q.x,-q.y,sqrt(1.-d)); float l=.42+.75*max(0.,dot(n,normalize(vec3(-.5,.75,.5)))); gl_FragColor=vec4(vC*l,1.); #include <colorspace_fragment>
    }`.replace('#include', '\n#include') }));
  grains.frustumCulled = false; scene.add(grains);
  // press: tray, side plates, tamper head
  const steel = new THREE.MeshStandardMaterial({ color: '#3a4043', metalness: 0.75, roughness: 0.38 }), green = new THREE.MeshStandardMaterial({ color: '#5faf30', roughness: 0.45 }), B = (l, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; };
  const tray = B(0.56, 0.018, 0.34, steel, 0, 0.009, 0); scene.add(tray);
  const mould = new THREE.Group(); mould.add(B(0.02, 0.3, 0.24, green, -0.215, 0.15, 0), B(0.02, 0.3, 0.24, green, 0.215, 0.15, 0), B(0.45, 0.3, 0.02, green, 0, 0.15, -0.115), B(0.45, 0.03, 0.02, green, 0, 0.035, 0.115)); scene.add(mould);
  const head = new THREE.Group(); head.add(B(0.396, 0.035, 0.196, steel, 0, 0.018, 0), B(0.24, 0.05, 0.12, green, 0, 0.06, 0), B(0.05, 0.7, 0.05, steel, -0.08, 0.42, 0), B(0.05, 0.7, 0.05, steel, 0.08, 0.42, 0)); scene.add(head);
  // falling water
  const W = 240, wp = new Float32Array(W * 3), ws = Array.from({ length: W }, () => [(r() - 0.5) * 0.44, r(), (r() - 0.5) * 0.24, 0.8 + r() * 0.6]), wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(wp, 3));
  const drops = new THREE.Points(wg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { p: u.uPx, a: { value: 0 } }, vertexShader: 'uniform float p; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=p*.014/-m.z; }', fragmentShader: 'uniform float a; void main(){ vec2 q=gl_PointCoord*2.-1.; q.x*=4.; float d=dot(q,q); if(d>1.) discard; gl_FragColor=vec4(.45,.62,.7,a*.85*(1.-d*.4)); }' })); drops.frustumCulled = false; scene.add(drops);
  const ray = new THREE.Raycaster(), pl = new THREE.Plane(UP, -0.06), hit = V(9, 9, 9); let w0 = 1, h0 = 1;
  return {
    scene, camera, shadowDirty: true, resize(w, h, px) { w0 = w; h0 = h; u.uPx.value = (lite ? 1.4 : 1) * h * px / (2 * Math.tan(Math.PI * 14 / 180)); },
    update(dt, t, s, ptr, calm) { // s: 0..4, one unit per check
      u.uS.value = s; u.uT.value = calm ? 0 : t;
      const solidK = smooth(1.74, 1.96, s); block.visible = solidK > 0; block.material.u.uGone.value = 1 - solidK; grains.visible = solidK < 1; u.uA.value = 1 - smooth(1.88, 1.98, s) * 0.9;
      block.material.u.uWet.value = smooth(2.05, 2.75, s); block.material.u.uDry.value = smooth(3.05, 3.75, s);
      cones.forEach((o, i) => { const q = 1 - smooth(0.5, 0.78, s); o.visible = q > 0.01; o.scale.setScalar(Math.max(0.01, q)); o.position.y = HEAPS[i][2] * 0.3 * q; });
      const mk = smooth(0.35, 0.6, s) * (1 - smooth(1.86, 2.08, s)); mould.visible = mk > 0; mould.position.y = 0.018 + (1 - mk) * (s > 1.5 ? 0.75 : 0.9); mould.scale.setScalar(mix(0.7, 1, smooth(0, 0.4, mk))); 
      const press = smooth(1.02, 1.3, s), vib = press * (1 - smooth(1.6, 1.75, s)), lift = smooth(1.78, 2.08, s); head.position.y = mix(mix(1.1, 0.33, press), 0.222, smooth(1.3, 1.7, s)) + lift * 1.1 + (calm ? 0 : vib * Math.sin(t * 95) * 0.003); head.visible = s > 0.7 && lift < 1;
      const rain = smooth(2.04, 2.2, s) * (1 - smooth(2.7, 2.95, s)); drops.visible = rain > 0; drops.material.uniforms.a.value = rain;
      if (drops.visible) { ws.forEach((w, i) => { const y = 0.72 - ((t * w[3] * 0.9 + w[1]) % 1) * 0.72; wp[i * 3] = w[0]; wp[i * 3 + 1] = Math.max(y, 0.215 + 0.004); wp[i * 3 + 2] = w[2]; }); wg.attributes.position.needsUpdate = true; }
      const port = w0 / h0 < 0.9, a = 0.55 - s * 0.32 + ptr.x * 0.16 + (calm ? 0 : Math.sin(t * 0.25) * 0.03), R = (port ? 3.05 : 1.85) * mix(port ? 1.3 : 1.12, 1, smooth(0.6, 1.2, s)) * (w0 / h0 < 1.3 && !port ? 1.2 : 1), el = 0.5 - ptr.y * 0.08;
      camera.position.set(Math.sin(a) * Math.cos(el) * R, Math.sin(el) * R + 0.05, Math.cos(a) * Math.cos(el) * R); camera.lookAt(0, 0.12, 0); frame(camera, w0, h0, port ? 0 : 0.2, port ? 0.13 : -0.02);
      if (ptr.on && s < 1) { ray.setFromCamera(ptr, camera); if (ray.ray.intersectPlane(pl, hit)) u.uM.value.lerp(hit, 0.25); } else u.uM.value.set(9, 9, 9);
      this.shadowDirty = true;
    },
  };
}

/* ============ one sasta block ============ */
export function createSasta(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 40); scene.environment = useEnv(renderer); scene.environmentIntensity = 0.5;
  sun(scene, { size: 3, pos: [-4, 5, 5], power: 3.2, map: 2048, far: 16, target: [0, 1, 0] }); floor(scene, 0.4, '#05080a');
  const m = concrete({ color: '#9d9d99', half: [0.204, 0.104, 0.1], vary: 0.3 }), bad = concrete({ color: '#c79f66', half: [0.204, 0.104, 0.1], crumble: true, amt: 1.2 }), good = concrete({ color: '#b4b4af', half: [0.204, 0.104, 0.1] });
  const BA = new THREE.Color('#9d9d99'), BB = new THREE.Color('#c79f66');
  const rows = 10, len = 0.41 * 7, items = bond(len, rows).map((p) => ({ x: p.u - len / 2, y: p.v + 0.102, z: 0, sx: p.w / 0.41, c: p.c }));
  const key = items.find((p) => p.c === 2 && Math.abs(p.x) < 0.1), rest = items.filter((p) => p !== key), wall = instances(shape.solid(), m, rest); scene.add(wall);
  const mk = (mt) => { const o = new THREE.Mesh(shape.solid(), mt); o.castShadow = o.receiveShadow = true; o.customDepthMaterial = mt.depth; scene.add(o); return o; }, badM = mk(bad), goodM = mk(good);
  const beam = [-1, 1].map((s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(len / 2 + 0.12, 0.16, 0.34), concrete({ color: '#c9c7bf', amt: 0.6 })); o.geometry.translate(-s * (len / 4 + 0.06), 0, 0); o.castShadow = o.receiveShadow = true; o.userData.s = s; scene.add(o); return o; });
  const r = rng(9), fx = rest.map((p) => { const dx = p.x - key.x, dy = p.c - 2, half = dy * 0.115 + 0.16, inC = dy > 0 && Math.abs(dx) < half + 0.1; return { drop: inC ? 0.13 * (1 - Math.abs(dx) / (half + 0.16)) * (1 - dy * 0.04) : 0, rot: inC ? -Math.sign(dx || r() - 0.5) * (0.05 + r() * 0.09) * Math.min(1, Math.abs(dx) * 3 + 0.3) : 0, out: inC ? r() * 0.035 : 0, d: dy * 0.05 }; });
  // dust from the crumbling block
  const N = 420, dp = new Float32Array(N * 3), dv = Array.from({ length: N }, () => [(r() - 0.5) * 0.4, (r() - 0.5) * 0.2, 0.08 + r() * 0.05, (r() - 0.5) * 0.5, r() * 0.5, r()]), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dm = new THREE.ShaderMaterial({ transparent: true, uniforms: { p: { value: 1 }, a: { value: 1 } }, vertexShader: 'uniform float p; void main(){ vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=p*.02/-m.z; }', fragmentShader: 'uniform float a; void main(){ vec2 q=gl_PointCoord*2.-1.; float d=dot(q,q); if(d>1.) discard; gl_FragColor=vec4(vec3(.74,.58,.38)*(1.1-d*.5),a); }' }), dust = new THREE.Points(dg, dm); dust.frustumCulled = false; scene.add(dust);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = V(0, 0, 1), P = V(0, 0, 0), S = V(1, 1, 1); let w0 = 1, h0 = 1, fix = 0;
  return {
    scene, camera, shadowDirty: true, fixed: false, resize(w, h, px) { w0 = w; h0 = h; dm.uniforms.p.value = h * px / 0.46; },
    update(dt, t, s, ptr, calm) { // s: 0..1
      fix += ((this.fixed ? 1 : 0) - fix) * (1 - Math.exp(-dt * 3.4)); const c = smooth(0.2, 0.62, s), back = smooth(0, 0.6, fix), fall = smooth(0.34, 0.78, s) * (1 - back);
      rest.forEach((p, i) => { const f = fx[i], k = smooth(f.d, f.d + 0.6, fall * 1.4); wall.setMatrixAt(i, M.compose(P.set(p.x, p.y - f.drop * k, p.z + f.out * k), Q.setFromAxisAngle(Z, f.rot * k), S.set(p.sx, 1, 1))); }); wall.instanceMatrix.needsUpdate = true;
      bad.u.uGone.value = c * 0.92; bad.color.lerpColors(BA, BB, smooth(0.1, 0.24, s)); badM.visible = fix < 0.35 && c < 0.995; badM.position.set(key.x, key.y, 0.002); 
      const gk = smooth(0.35, 0.95, fix); goodM.visible = gk > 0; goodM.position.set(key.x, key.y, (1 - gk) * 1.1); goodM.rotation.y = (1 - gk) * 0.5;
      const bk = smooth(0.3, 1, fall); beam.forEach((b) => { const s2 = b.userData.s; b.position.set(s2 * (len / 2 + 0.12), rows * 0.21 + 0.08, 0); b.rotation.z = s2 * 0.038 * bk; });
      dust.visible = c > 0.02 && fix < 0.6; if (dust.visible) { dv.forEach((v, i) => { const l = clamp(c * 1.6 - v[5] * 0.6), gY = 0.02 + v[4] * 0.05; dp[i * 3] = key.x + v[0] + v[3] * l * 0.5; dp[i * 3 + 1] = Math.max(gY, key.y + v[1] + v[4] * l * 0.3 - l * l * 1.4); dp[i * 3 + 2] = v[2] * (l > 0 ? 1 : 0) + l * (0.1 + v[4] * 0.4); }); dg.attributes.position.needsUpdate = true; dm.uniforms.a.value = 1 - smooth(0.2, 0.6, fix); }
      const port = w0 / h0 < 0.9, a = 0.42 - s * 0.35 + ptr.x * 0.12, R = port ? 11 : w0 / h0 < 1.3 ? 9.4 : 7.9; camera.position.set(Math.sin(a) * R, 1.5 + ptr.y * 0.3, Math.cos(a) * R); camera.lookAt(0, 1.0, 0); frame(camera, w0, h0, port ? 0 : 0.21, port ? 0.2 : 0); this.shadowDirty = true;
    },
  };
}

/* ============ calculator: the wall you typed, at true size ============ */
export const CALC = {
  solid: { t: 'Solid block', w: SIZE.block.l, h: SIZE.block.h, d: SIZE.block.d, unit: 'blocks', col: '#a3a39f' },
  hollow: { t: 'Hollow block', w: SIZE.block.l, h: SIZE.block.h, d: SIZE.block.d, unit: 'blocks', col: '#b0b0ab' },
  brick: { t: 'Fly-ash brick', w: SIZE.brick.l, h: SIZE.brick.h, d: SIZE.brick.d, unit: 'bricks', col: '#8f8f8b' },
};
const FT = 0.3048;
export function createCalc(renderer, { lite }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.1, 400); scene.environment = useEnv(renderer); scene.environmentIntensity = 0.75; const light = sun(scene, { size: 10, pos: [-6, 10, 8], power: 3 }), fl = floor(scene, 0.22);
  const CAP = lite ? 3000 : 9000, mats = {}, ms = {};
  for (const k of ['solid', 'hollow', 'brick']) { const s = CALC[k], half = k === 'brick' ? [0.119, 0.0415, 0.055] : [0.204, 0.104, 0.1]; mats[k] = concrete({ color: s.col, half, drop: 1.6, vary: 0.28, hollow: k === 'hollow', tex: k === 'brick' ? 2.4 : 1.6 }); ms[k] = instances(shape[k](), mats[k], [], { max: CAP }); ms[k].visible = false; scene.add(ms[k]); }
  // 1.7 m scale figure, a flat card like the ones in architects' models
  const c = document.createElement('canvas'); c.width = 170; c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#2c3331'; x.lineCap = 'round'; x.lineJoin = 'round'; x.strokeStyle = '#2c3331';
  x.beginPath(); x.ellipse(86, 36, 23, 30, 0, 0, 7); x.fill(); x.fillRect(77, 60, 18, 26);
  x.beginPath(); x.moveTo(46, 98); x.quadraticCurveTo(86, 74, 126, 98); x.quadraticCurveTo(132, 170, 118, 262); x.lineTo(52, 262); x.quadraticCurveTo(38, 170, 46, 98); x.fill(); // kurta
  x.beginPath(); x.moveTo(50, 240); x.lineTo(120, 240); x.lineTo(126, 318); x.lineTo(44, 318); x.fill(); x.lineWidth = 27; x.beginPath(); x.moveTo(68, 300); x.lineTo(60, 484); x.moveTo(102, 300); x.lineTo(116, 484); x.stroke(); x.lineWidth = 15; x.beginPath(); x.moveTo(56, 498); x.lineTo(40, 503); x.moveTo(118, 498); x.lineTo(138, 503); x.stroke();
  x.lineWidth = 21; x.beginPath(); x.moveTo(50, 108); x.lineTo(28, 186); x.lineTo(34, 268); x.moveTo(122, 108); x.lineTo(148, 180); x.lineTo(124, 236); x.stroke();
  const man = new THREE.Mesh(new THREE.PlaneGeometry(0.567, 1.7), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(c), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 })); man.material.map.colorSpace = THREE.SRGBColorSpace; man.castShadow = true; scene.add(man);
  let w0 = 1, h0 = 1, R = 10, R1 = 10, ty = 1, az = 0.55, az1 = 0.55, el = 0.3, el1 = 0.3, build = 0, cur = 'solid', L = 1, first = true;
  return {
    scene, camera, shadowDirty: true, capped: false, resize(w, h) { w0 = w; h0 = h; },
    orbit(dx, dy) { az1 -= dx * 0.006; el1 = clamp(el1 + dy * 0.004, 0.06, 1.1); },
    /** o: {product, mode: 'wall'|'room', len, wid, hgt, open} in feet */
    set(o, rebuild = true) {
      const s = CALC[o.product], j = SIZE.joint, l = s.w + j, h = s.h + j, A = Math.max(0.3, o.len * FT), Bz = Math.max(0.6, o.wid * FT), Hm = Math.max(0.2, o.hgt * FT); cur = o.product; L = A;
      let courses = Math.max(1, Math.round(Hm / h)), len = A; const per = o.mode === 'room' ? 2 * (A + Bz) : A; this.capped = false;
      if ((per / l) * courses > CAP) { this.capped = true; const k = CAP / ((per / l) * courses); len = Math.max(4, A * k * 0.96); if ((len / l) * courses > CAP) courses = Math.floor(CAP / (len / l)); }
      // openings: a door first, then windows
      const ops = []; let area = o.open * FT * FT; if (area > 0.05) { const top = courses * h; const dh = Math.min(2.1, top * 0.84), da = Math.min(area, 1.0 * dh), dw = da / dh; const x0 = len * 0.62; if (len > 1.6) { ops.push([x0, x0 + dw, -1, dh]); area -= da; const ww = 1.2, wh = Math.min(1.2, top * 0.4); let u = len * 0.06; while (area > 0.08 && u + 0.4 < x0 - 0.3) { const a = Math.min(area, ww * wh), w = a / wh; ops.push([u, Math.min(u + w, x0 - 0.3), Math.min(0.9, top * 0.35), Math.min(0.9, top * 0.35) + wh]); area -= a; u += ww + 0.6; } } }
      const list = [], y = (p) => p.v + h / 2, dd = s.d;
      const push = (pcs, fn, k) => pcs.forEach((p) => list.push({ ...fn(p), y: y(p), sx: p.w / l, t: (p.c + clamp(p.u / len) * 0.8 + k) / (courses + 1) }));
      if (o.mode === 'room' && !this.capped) for (const par of [0, 1]) { const a = par ? dd : 0, b = par ? 0 : dd, f = (q) => q.filter((p) => p.c % 2 === par), S = { l, h };
        push(f(bond(len - 2 * a, courses, { ...S, openings: ops.map(([p, q, m, n]) => [p - a, q - a, m, n]) })), (p) => ({ x: p.u + a - len / 2, z: Bz / 2 - dd / 2 }), 0); push(f(bond(len - 2 * a, courses, S)), (p) => ({ x: p.u + a - len / 2, z: -Bz / 2 + dd / 2 }), 0.1);
        push(f(bond(Bz - 2 * b, courses, S)), (p) => ({ x: len / 2 - dd / 2, z: p.u + b - Bz / 2, ry: Math.PI / 2 }), 0.15); push(f(bond(Bz - 2 * b, courses, S)), (p) => ({ x: -len / 2 + dd / 2, z: p.u + b - Bz / 2, ry: Math.PI / 2 }), 0.15); }
      else push(bond(len, courses, { l, h, openings: ops }), (p) => ({ x: p.u - len / 2, z: 0 }), 0);
      for (const k in ms) ms[k].visible = k === cur; ms[cur].fill(list);
      const top = courses * h, dz = o.mode === 'room' ? Bz : 0.3; ty = top * 0.46; const port = w0 / h0; const need = Math.max((Math.hypot(len, dz * 0.8) * 0.5 + 0.55) / Math.min(1, port * 0.95), Math.max(top, 1.9) * 0.62 + 0.35) / Math.tan((13 * Math.PI) / 180); R1 = need * (port < 1.4 ? 1.12 : 0.8) + dz * 0.25; if (first) { R = R1; first = false; }
      man.position.set(-len / 2 - 0.55, 0.85, dz / 2 + 0.1); const z = Math.max(len, dz, top) * 0.75 + 2; Object.assign(light.shadow.camera, { left: -z, right: z, top: z, bottom: -z, far: 60 + z * 4 }); light.position.set(-z * 0.9, z * 1.5 + 4, z * 1.1 + 4); light.shadow.camera.updateProjectionMatrix(); mats[cur].u.uDrop.value = Math.max(1, top * 0.6);
      if (rebuild) build = 0; this.shadowDirty = true;
    },
    replay() { build = 0; },
    update(dt, t, s, ptr, calm) {
      if (build < 1) { build = calm ? 1 : Math.min(1, build + dt / 1.9); this.shadowDirty = true; } mats[cur].u.uBuild.value = build;
      az += (az1 - az) * (1 - Math.exp(-dt * 7)); el += (el1 - el) * (1 - Math.exp(-dt * 7)); R += (R1 - R) * (1 - Math.exp(-dt * 4)); const a = az + (calm ? 0 : Math.sin(t * 0.2) * 0.05);
      camera.position.set(Math.sin(a) * Math.cos(el) * R, ty + Math.sin(el) * R, Math.cos(a) * Math.cos(el) * R); camera.lookAt(0, ty, 0); camera.far = R * 4 + 50; frame(camera, w0, h0, 0, 0); man.rotation.y = a;
    },
  };
}

/* ============ paver studio ============ */
export const PCOL = { Grey: '#a9a69e', Charcoal: '#5b5c5e', Red: '#8e4431', Yellow: '#d3ab55', Sand: '#d3c6aa', Green: '#6f8f4b' };
const PR = 22, PK = 12;
export const PATS = {
  Border: (i, j) => i < 2 || i > PR - 3 || j < 1 || j > PK - 2, Stripes: (i) => i % 6 < 2, Diagonal: (i, j) => (((Math.floor(i / 2) + j) % 4) + 4) % 4 === 0, Checker: (i, j) => (Math.floor(i / 2) + j) % 2 === 0,
  Diamond: (i, j) => { const x = Math.abs(j + (i % 2) * 0.5 - (PK - 0.5) / 2 + 0.25) * 2, y = Math.abs(i - (PR - 1) / 2); const d = x + y; return (d > 6 && d < 9.2) || d < 2.6; }, Carpet: (i, j) => { const b = i < 1 || i > PR - 2 || j < 1 || j > PK - 2, x = (j + (i % 2) * 0.5) * 2; return b || Math.abs((x % 8) - 3.5) + Math.abs(((i + 5) % 8) - 4) < 2.7; }, Plain: () => false,
};
export function createPavers(renderer) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, 0.1, 40); scene.environment = useEnv(renderer); scene.environmentIntensity = 0.8; sun(scene, { size: 2.4, pos: [-4, 5, 2.5], power: 3, far: 14 }); floor(scene, 0.25, '#1c2422', -0.12);
  const { l, d, h } = PAVER, W = PK * l, D = PR * d, tiles = [], m = concrete({ color: '#ffffff', drop: 0.5, vary: 0.2, tex: 2.6, span: 0.35, amt: 0.85 });
  for (let i = 0; i < PR; i++) for (let j = 0; j < PK; j++) tiles.push({ i, j, x: (j + 0.5 + (i % 2) * 0.5 - 0.25) * l - W / 2, z: (i + 0.5) * d - D / 2, y: 0, on: 0, up: 0, t: (i / PR) * 0.65 + (j / PK) * 0.35 });
  const mesh = instances(shape.paver(), m, tiles); scene.add(mesh); const bed = new THREE.Mesh(new THREE.BoxGeometry(W + 0.5, 0.08, D + 0.3), new THREE.MeshStandardMaterial({ color: '#c8ae84', roughness: 1, map: tex.concrete })); bed.position.y = -0.075; bed.receiveShadow = true; scene.add(bed);
  const km = concrete({ color: '#d2d0c8', vary: 0.14 }), ks = []; for (let k = 0; k < 5; k++) for (const s of [-1, 1]) ks.push({ x: s * (W / 2 + 0.02), y: -0.07, z: -D / 2 + 0.24 + k * 0.5, ry: (s * Math.PI) / 2 }); const kg = shape.kerb().clone(); kg.scale(0.82, 1, 1); scene.add(instances(kg, km, ks));
  const st = { pat: 'Diamond', c1: 'Grey', c2: 'Red' }, cc = new THREE.Color(), paint = () => { tiles.forEach((p, n) => { mesh.setColorAt(n, cc.set(PCOL[p.on ? st.c2 : st.c1])); }); mesh.instanceColor.needsUpdate = true; };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(UP, -h / 2), hit = V(0, 0, 0), M = new THREE.Matrix4(), v2 = new THREE.Vector2(); let hov = -1, build = 0, w0 = 1, h0 = 1, brush = 1, live = true;
  const pickAt = (nx, ny) => { ray.setFromCamera(v2.set(nx, ny), camera); if (!ray.ray.intersectPlane(plane, hit)) return -1; const i = Math.floor((hit.z + D / 2) / d); if (i < 0 || i >= PR) return -1; const j = Math.floor((hit.x + W / 2) / l + 0.25 - (i % 2) * 0.5); return j < 0 || j >= PK ? -1 : i * PK + j; };
  const api = {
    scene, camera, st, shadowDirty: true, resize(w, h2) { w0 = w; h0 = h2; },
    get accent() { return tiles.reduce((a, p) => a + p.on, 0) / tiles.length; }, custom: false,
    pattern(p) { st.pat = p; api.custom = false; tiles.forEach((q) => (q.on = PATS[p](q.i, q.j) ? 1 : 0)); paint(); build = 0; }, colour(k, c) { st[k] = c; paint(); },
    hover(nx, ny) { hov = pickAt(nx, ny); live = true; }, leave() { hov = -1; live = true; },
    down(nx, ny) { const n = pickAt(nx, ny); if (n < 0) return false; brush = tiles[n].on ? 0 : 1; api.stroke(nx, ny); return true; },
    stroke(nx, ny) { const n = pickAt(nx, ny); hov = n; live = true; if (n >= 0 && tiles[n].on !== brush) { tiles[n].on = brush; api.custom = true; paint(); return true; } },
    update(dt, t, s, ptr, calm) {
      if (build < 1) { build = calm ? 1 : Math.min(1, build + dt / 1.5); api.shadowDirty = true; } m.u.uBuild.value = build;
      if (live) { live = false; tiles.forEach((p, n) => { const g = n === hov ? 0.045 : 0; p.up += (g - p.up) * (1 - Math.exp(-dt * 16)); if (Math.abs(g - p.up) > 0.0003) live = true; mesh.setMatrixAt(n, M.makeTranslation(p.x, p.y + p.up, p.z)); }); mesh.instanceMatrix.needsUpdate = true; api.shadowDirty = true; }
      const as = w0 / h0, R = Math.max(D * 0.56 / Math.tan(0.209), (W * 0.62) / Math.tan(0.209) / as) * 1.05; camera.position.set(R * 0.2, R * 0.86, R * 0.5); camera.lookAt(0, 0, 0.02); frame(camera, w0, h0, 0, 0);
    },
  };
  api.pattern('Diamond'); return api;
}
