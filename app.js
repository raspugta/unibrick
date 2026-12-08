/* UniBrick site. Every block, paver and kerb is drawn in code as isometric SVG (no stock photos). */
(() => {
'use strict';
const WA = '916284141275';
const waLink = (msg) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const GREEN = '#6CBF3A', CHAR = '#25282B';

/* ---------- isometric engine ---------- */
const C30 = Math.cos(Math.PI / 6);
let B, uid = 0;
const resetB = () => (B = {x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9});
const grow = (x, y) => { if (x < B.x0) B.x0 = x; if (x > B.x1) B.x1 = x; if (y < B.y0) B.y0 = y; if (y > B.y1) B.y1 = y; };
const iso = (x, y, z) => { const p = [(x - y) * C30, (x + y) * 0.5 - z]; grow(p[0], p[1]); return p; };
const P = (a) => a.map((p) => p[0].toFixed(2) + ',' + p[1].toFixed(2)).join(' ');
const shade = (c, k) => `rgb(${c.map((v) => Math.min(255, Math.round(v * k))).join(',')})`;
const rect = (x, y, w, d) => [[x, y], [x + w, y], [x + w, y + d], [x, y + d]];
const CON = [201, 198, 192];

function prism(poly, h, o = {}) {
  const {z0 = 0, col = CON, holes = [], stroke = 'rgba(0,0,0,.16)', cls = '', style = ''} = o;
  const T = (x, y, z) => iso(x, y, z + z0);
  const faces = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const nx = q[1] - p[1], ny = -(q[0] - p[0]);
    if (nx + ny <= 0) return;
    const light = 0.74 + 0.12 * ((ny - nx) / Math.hypot(nx, ny));
    faces.push({d: p[0] + p[1] + q[0] + q[1], s: `<polygon points="${P([T(p[0], p[1], 0), T(q[0], q[1], 0), T(q[0], q[1], h), T(p[0], p[1], h)])}" fill="${shade(col, light)}" stroke="${stroke}"/>`});
  });
  faces.sort((a, b) => a.d - b.d);
  let out = faces.map((f) => f.s).join('') + `<polygon points="${P(poly.map(([x, y]) => T(x, y, h)))}" fill="${shade(col, 1.05)}" stroke="${stroke}"/>`;
  holes.forEach((hp) => {
    const id = 'h' + uid++;
    const top = P(hp.map(([x, y]) => T(x, y, h)));
    out += `<clipPath id="${id}"><polygon points="${top}"/></clipPath><polygon points="${top}" fill="${shade(col, 0.3)}"/>`
      + `<g clip-path="url(#${id})"><polygon points="${P([T(hp[0][0], hp[0][1], h), T(hp[1][0], hp[1][1], h), T(hp[1][0], hp[1][1], 0), T(hp[0][0], hp[0][1], 0)])}" fill="${shade(col, 0.62)}"/>`
      + `<polygon points="${P([T(hp[0][0], hp[0][1], h), T(hp[3][0], hp[3][1], h), T(hp[3][0], hp[3][1], 0), T(hp[0][0], hp[0][1], 0)])}" fill="${shade(col, 0.48)}"/></g>`;
  });
  return `<g${cls ? ` class="${cls}"` : ''}${style ? ` style="${style}"` : ''}>${out}</g>`;
}
const solid = (x = 0, y = 0, z0 = 0, o = {}) => prism(rect(x, y, 40, 20), 20, {z0, ...o});
const solidY = (x = 0, y = 0, z0 = 0, o = {}) => prism(rect(x, y, 20, 40), 20, {z0, ...o});
const hollow = (x = 0, y = 0, z0 = 0, o = {}) => prism(rect(x, y, 40, 20), 20, {z0, holes: [rect(x + 4, y + 4, 14, 12), rect(x + 22, y + 4, 14, 12)], ...o});
const brick = (x = 0, y = 0, z0 = 0, o = {}) => prism(rect(x, y, 23, 11), 7.5, {z0, col: [178, 176, 170], ...o});
const zig = (x, y) => [[x, y], [x + 7, y], [x + 7, y + 4], [x + 14, y + 4], [x + 14, y], [x + 21, y], [x + 21, y + 7], [x + 18, y + 10], [x + 21, y + 13], [x + 21, y + 20], [x + 14, y + 20], [x + 14, y + 16], [x + 7, y + 16], [x + 7, y + 20], [x, y + 20], [x, y + 13], [x + 3, y + 10], [x, y + 7]];
const paver = (x = 0, y = 0, col = [176, 172, 165], o = {}) => prism(zig(x, y), 6, {col, ...o});
const kerb = (x = 0, y = 0, o = {}) => prism(rect(x, y, 60, 15), 30, {col: [190, 188, 182], ...o});

/* draw into an svg, fitting the viewBox to what was drawn */
function draw(svg, fn, pad = 12) {
  resetB();
  const html = fn();
  svg.innerHTML = html;
  svg.setAttribute('viewBox', `${(B.x0 - pad).toFixed(1)} ${(B.y0 - pad).toFixed(1)} ${(B.x1 - B.x0 + 2 * pad).toFixed(1)} ${(B.y1 - B.y0 + 2 * pad).toFixed(1)}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
}
const mkSvg = (fn, pad, cls) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); if (cls) s.setAttribute('class', cls); draw(s, fn, pad); return s; };

/* ---------- WhatsApp links ---------- */
function wireWa(root = document) {
  $$('[data-wa]', root).forEach((a) => { a.href = waLink(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });
}

/* ---------- nav ---------- */
const nav = $('#nav'), burger = $('#burger'), links = $('#links');
addEventListener('scroll', () => nav.classList.toggle('scrolled', scrollY > 10), {passive: true});
burger.addEventListener('click', () => { const o = links.classList.toggle('open'); burger.setAttribute('aria-expanded', o); });
$$('a', links).forEach((a) => a.addEventListener('click', () => { links.classList.remove('open'); burger.setAttribute('aria-expanded', false); }));
const secIO = new IntersectionObserver((es) => es.forEach((e) => {
  if (!e.isIntersecting) return;
  $$('a', links).forEach((a) => a.classList.toggle('act', a.getAttribute('href') === '#' + e.target.id));
}), {rootMargin: '-45% 0px -50% 0px'});
['range', 'quality', 'calc', 'pavers', 'contact'].forEach((id) => secIO.observe(document.getElementById(id)));
$('#yr').textContent = new Date().getFullYear();

/* ---------- hero: a house corner builds itself ---------- */
function buildHero() {
  draw($('#heroSvg'), () => {
    let s = '', i = 0;
    const d = () => `animation-delay:${(0.35 + i++ * 0.06).toFixed(2)}s`;
    for (let r = 0; r < 6; r++) {
      const z = r * 20.5, row = [];
      if (r % 2 === 0) {
        row.push([0, 0, 'x']); for (let k = 1; k < 4; k++) row.push([k * 41, 0, 'x']);
        for (let k = 0; k < 3; k++) row.push([0, 21 + k * 41, 'y']);
      } else {
        row.push([0, 0, 'y']); for (let k = 0; k < 2; k++) row.push([0, 41 + k * 41, 'y']);
        for (let k = 0; k < 4; k++) row.push([21 + k * 41, 0, 'x']);
      }
      row.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
      row.forEach(([x, y, dir]) => { s += (dir === 'x' ? solid : solidY)(x, y, z, {cls: 'blk', style: d()}); });
    }
    const t0 = 0.35 + i * 0.06 + 0.3;
    // driveway of interlocking pavers in front
    for (let r = 0; r < 4; r++) for (let k = 0; k < 5; k++) {
      const c = (r + k) % 3 === 0 ? [140, 138, 132] : [180, 176, 168];
      s += paver(32 + k * 21.6, 34 + r * 20.6, c, {cls: 'pop', style: `animation-delay:${(t0 + (r + k) * 0.05).toFixed(2)}s`});
    }
    // kerb edge
    [30, 91].forEach((x, k) => { s += prism(rect(x, 122, 60, 12), 12, {col: [190, 188, 182], cls: 'pop', style: `animation-delay:${(t0 + 0.4 + k * 0.08).toFixed(2)}s`}); });
    // pallet of hollow blocks, waiting to go up
    s += prism(rect(176, 36, 44, 46), 4, {col: [150, 120, 84], cls: 'pop', style: `animation-delay:${(t0 + 0.5).toFixed(2)}s`});
    [[178, 38, 4], [178, 60, 4], [178, 38, 24.5], [178, 60, 24.5]].forEach(([x, y, z], k) => { s += hollow(x, y, z, {cls: 'blk', style: `animation-delay:${(t0 + 0.55 + k * 0.08).toFixed(2)}s`}); });
    // green roof line, like a house drawn over the wall
    const tr = t0 + 1.1;
    const a = iso(-8, 10, 124), b = iso(82, 10, 192), c = iso(172, 10, 124);
    s += `<polyline class="roof" style="animation-delay:${tr.toFixed(2)}s" points="${P([a, b, c])}" fill="none" stroke="${GREEN}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
    return s;
  }, 16);
}
buildHero();
$('#replay').addEventListener('click', buildHero);
const hero = $('.hero'), tilt = $('#tilt');
if (matchMedia('(pointer:fine)').matches) {
  hero.addEventListener('mousemove', (e) => {
    const r = hero.getBoundingClientRect();
    const dx = (e.clientX - r.left) / r.width - 0.5, dy = (e.clientY - r.top) / r.height - 0.5;
    tilt.style.transform = `translate(${dx * -18}px, ${dy * -14}px)`;
  });
  hero.addEventListener('mouseleave', () => (tilt.style.transform = ''));
}

/* marquee */
const words = ['Concrete solid blocks', 'Hollow blocks', 'Interlocking pavers', 'Kerbstones', 'Fly-ash bricks', 'Amritsar', 'Punjab', 'Jammu & Kashmir'];
$('#mq').innerHTML = [...words, ...words].map((w) => `<span>${w}</span>`).join('');

/* ---------- products ---------- */
const PRODUCTS = [
  {t: 'Concrete solid blocks', use: 'Strong, uniform blocks for load-bearing and boundary walls.', hi: 'Deewaron ke liye mazboot, ek size.', art: () => [0, 1, 2].map((k) => solid(k * 41)).join('') + [0, 1].map((k) => solid(k * 41 + 20, 0, 20.5)).join('')},
  {t: 'Hollow blocks', use: 'Lighter and quicker to lay. Good for partitions and boundary walls.', hi: 'Halke, jaldi lagte hain.', art: () => hollow() + hollow(41)},
  {t: 'Interlocking pavers', use: 'Driveways, parking and courtyards. Each paver locks into the next.', hi: 'Ek doosre mein lock hote hain.', art: () => { let s = ''; for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) s += paver(k * 21.6, r * 20.6, (r + k) % 3 === 0 ? [140, 138, 132] : [180, 176, 168]); return s; }},
  {t: 'Kerbstones', use: 'Clean edges for roads, footpaths and lawns.', hi: 'Sadak aur footpath ke kinaare.', art: () => kerb() + kerb(61)},
  {t: 'Fly-ash / cement bricks', use: 'Uniform size for straighter walls and less plaster.', hi: 'Deewar seedhi, plaster kam.', art: () => { let s = ''; for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) s += brick(k * 24 + (r % 2) * 12, 0, r * 7.9); return s; }},
];
const grid = $('#products');
PRODUCTS.forEach((p, i) => {
  const a = document.createElement('a');
  a.className = 'card reveal';
  a.style.transitionDelay = i * 0.07 + 's';
  a.dataset.wa = `Hi UniBrick, I'd like the price for ${p.t}.`;
  a.innerHTML = `<div class="art"></div><div class="n">0${i + 1}</div><h3>${p.t}</h3><p>${p.use}</p><div class="hi">${p.hi}</div><div class="ask"><i>→</i> Ask price</div>`;
  a.querySelector('.art').appendChild(mkSvg(p.art, 6));
  grid.appendChild(a);
});

/* ---------- crack wall ---------- */
(function crackWall() {
  const BW = 176, BH = 74, G = 10, W0 = 52, Y0 = 150, rows = 5, WMAX = W0 + 4.5 * (BW + G) - G;
  let s = `<defs><linearGradient id="con" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcd9d3"/><stop offset="1" stop-color="#aeaaa3"/></linearGradient>
    <linearGradient id="cheapG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6d2ab"/><stop offset="1" stop-color="#c2a77a"/></linearGradient>
    <pattern id="speck" width="14" height="14" patternUnits="userSpaceOnUse"><circle cx="3" cy="4" r="1.2" fill="rgba(0,0,0,.12)"/><circle cx="10" cy="10" r=".9" fill="rgba(0,0,0,.1)"/></pattern></defs>`;
  s += `<polyline points="${W0 - 30},${Y0 - 22} 480,${Y0 - 128} ${WMAX + 30},${Y0 - 22}" fill="none" stroke="${GREEN}" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/>`;
  let cheap = null;
  for (let r = 0; r < rows; r++) for (let k = -1; k < 5; k++) {
    const x = W0 + k * (BW + G) + (r % 2 ? (BW + G) / 2 : 0), y = Y0 + r * (BH + G);
    if (x + BW < W0 || x > WMAX) continue;
    const cx = Math.max(x, W0), cw = Math.min(x + BW, WMAX) - cx;
    const isCheap = r === 2 && k === 2;
    if (isCheap) cheap = {cx, y};
    s += `<g${isCheap ? ' class="cheap" id="cheapB"' : ''}><rect class="face" x="${cx}" y="${y}" width="${cw}" height="${BH}" rx="4" fill="url(#con)"/><rect x="${cx}" y="${y}" width="${cw}" height="${BH}" rx="4" fill="url(#speck)"/><rect x="${cx}" y="${y + BH - 8}" width="${cw}" height="8" fill="rgba(0,0,0,.16)"/></g>`;
  }
  s += `<rect x="${W0 - 40}" y="${Y0 + rows * (BH + G) - 4}" width="${WMAX - W0 + 80}" height="10" rx="5" fill="#1a1c1e"/>`;
  const {cx, y} = cheap;
  s += `<polyline class="crackpath" points="${cx + 70},${y} ${cx + 92},${y + 26} ${cx + 78},${y + 44} ${cx + 104},${y + BH} ${cx + 96},${y + BH + 30} ${cx + 130},${y + BH + 60} ${cx + 118},${y + 2 * BH + 20} ${cx + 140},${y + 2 * BH + 40}" fill="none" stroke="#141414" stroke-width="6" stroke-linejoin="bevel"/>`;
  s += `<polyline class="crackpath" points="${cx + 72},${y} ${cx + 60},${y - 30} ${cx + 80},${y - 56} ${cx + 64},${y - BH - 10} ${cx + 84},${y - BH - 40}" fill="none" stroke="#141414" stroke-width="4" stroke-linejoin="bevel"/>`;
  s += `<g class="tag"><g transform="translate(${cx + BW - 20} ${y + 20}) rotate(14)"><line x1="-40" y1="-10" x2="10" y2="8" stroke="#e8e8e8" stroke-width="3"/><polygon points="10,-30 160,-30 190,8 160,46 10,46" fill="#E5392B"/><circle cx="30" cy="8" r="8" fill="${CHAR}"/><text x="104" y="22" text-anchor="middle" font-family="Poppins" font-weight="800" font-size="36" fill="#fff">SASTA</text></g></g>`;
  s += `<g class="good-badge" transform="translate(${cx + BW / 2} ${y + BH / 2})"><circle r="22" fill="${GREEN}"/><path d="M-9 0 l6 6 l12 -13" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  $('#wallSvg').innerHTML = s;
  const sec = $('#why'), box = $('#wallBox'), line = $('#crackLine'), face = $('#cheapB .face');
  const TXT = {good: 'A small price difference on one block can become a big problem in the wall. Try it.', bad: 'Ek sasti brick. Poori deewar kamzor. The crack starts in one block and runs into the whole wall.'};
  $$('.seg button').forEach((b) => b.addEventListener('click', () => {
    const bad = b.dataset.mode === 'bad';
    $$('.seg button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
    sec.classList.toggle('bad', bad);
    face.setAttribute('fill', bad ? 'url(#cheapG)' : 'url(#con)');
    line.textContent = TXT[bad ? 'bad' : 'good'];
    if (bad) { box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake'); }
  }));
})();

/* ---------- quality: blocks stack as you read ---------- */
const CHECKS = [
  {t: 'Raw material', why: 'The right mix of cement, sand and stone dust. A poor mix makes a weak block.', hi: 'Ghatiya mix = kamzor block.', a: 'The surface is even, with no big stones or loose sand', b: 'All the blocks are the same colour'},
  {t: 'Vibro-compaction', why: 'The machine packs the mix tight with vibration and pressure. Fewer air gaps inside means a stronger block.', hi: 'Andar hawa ke gap kam = zyada mazboot.', a: 'Edges are straight and sharp', b: 'No small holes (honeycombing) on the face'},
  {t: 'Water-cement ratio', why: 'Extra water makes the mix easier to work, but the block comes out weaker.', hi: 'Zyada paani = kamzor block.', a: 'Ask the supplier about the mix directly', b: 'Knock two blocks together: the sound is clear and solid'},
  {t: 'Curing', why: 'After pressing, blocks must stay wet for days. Only then does the cement reach full strength.', hi: 'Curing ke bina takat adhoori.', a: 'Ask the supplier: how many days of curing?', b: 'Rub a corner: no powder should fall'},
];
$('#qList').innerHTML = CHECKS.map((c, i) => `<li class="q-item" data-i="${i}"><div class="k">CHECK 0${i + 1}</div><h3>${c.t}</h3><p>${c.why} <span class="hi">${c.hi}</span></p><div class="test">HOW TO CHECK ON SITE</div><ul><li>${c.a}</li><li>${c.b}</li></ul></li>`).join('');
draw($('#qSvg'), () => {
  let s = '';
  CHECKS.forEach((c, k) => {
    const z = k * 20.5;
    s += `<g class="qb off" data-k="${k}">${hollow(0, 0, z)}`;
    const p = iso(40, 20, z + 10); iso(40, 20, z + 10); grow(p[0] + 150, p[1]);
    s += `<text x="${(p[0] + 16).toFixed(1)}" y="${(p[1] + 4).toFixed(1)}" font-family="Poppins" font-weight="700" font-size="11" fill="${CHAR}"><tspan fill="${GREEN}" font-weight="900">0${k + 1}</tspan> ${c.t}</text></g>`;
  });
  return s;
}, 10);
const qbs = $$('#qSvg .qb'), qNum = $('#qNum');
function setQ(i) {
  qbs.forEach((g, k) => { g.classList.toggle('off', k > i); g.style.filter = k === i ? 'sepia(.55) hue-rotate(48deg) saturate(2.4)' : ''; });
  qNum.textContent = '0' + (i + 1);
  $$('.q-item').forEach((el) => el.classList.toggle('act', +el.dataset.i === i));
}
setQ(0);
const qIO = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && setQ(+e.target.dataset.i)), {rootMargin: '-45% 0px -45% 0px'});
$$('.q-item').forEach((el) => qIO.observe(el));

/* ---------- calculator ---------- */
const CP = [
  {id: 'solid', t: 'Solid block', sz: '400 × 200 mm face', w: 400, h: 200, unit: 'blocks', art: () => solid() + solid(20, 0, 20.5)},
  {id: 'hollow', t: 'Hollow block', sz: '400 × 200 mm face', w: 400, h: 200, unit: 'blocks', art: () => hollow() + hollow(20, 0, 20.5)},
  {id: 'brick', t: 'Fly-ash brick', sz: '230 × 75 mm face', w: 230, h: 75, unit: 'bricks', art: () => { let s = ''; for (let r = 0; r < 3; r++) for (let k = 0; k < 2; k++) s += brick(k * 24 + (r % 2) * 12, 0, r * 7.9); return s; }},
];
const pick = $('#prodPick');
CP.forEach((p, i) => {
  const l = document.createElement('label');
  l.innerHTML = `<input type="radio" name="cp" value="${p.id}"${i === 0 ? ' checked' : ''}><div class="opt"></div>`;
  const opt = l.querySelector('.opt');
  opt.appendChild(mkSvg(p.art, 4));
  opt.insertAdjacentHTML('beforeend', `<b>${p.t}</b><small>${p.sz}</small>`);
  pick.appendChild(l);
});
let shown = 0, anim;
const fmt = (n) => Math.round(n).toLocaleString('en-IN');
function tween(to) {
  cancelAnimationFrame(anim);
  const from = shown, t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 3); shown = from + (to - from) * e; $('#cOut').textContent = fmt(shown); if (k < 1) anim = requestAnimationFrame(step); };
  anim = requestAnimationFrame(step);
}
function calc() {
  const p = CP.find((x) => x.id === $('input[name=cp]:checked').value);
  const L = Math.max(0, +$('#cL').value || 0), H = Math.max(0, +$('#cH').value || 0), O = Math.max(0, +$('#cO').value || 0), W = +$('#cW').value;
  $('#cWv').textContent = W + '%';
  const sqft = Math.max(0, L * H - O), m2 = sqft * 0.092903;
  const perM2 = 1 / (((p.w + 10) / 1000) * ((p.h + 10) / 1000));
  const n = Math.ceil(m2 * perM2 * (1 + W / 100));
  tween(n);
  $('#cUnit').textContent = p.unit;
  $('#cMeta').textContent = `${fmt(sqft)} sq ft of wall (${m2.toFixed(1)} m²) · ${perM2.toFixed(1)} ${p.unit} per m² · +${W}% wastage`;
  $('#calcWa').href = waLink(`Hi UniBrick, I used the calculator on your website.\nProduct: ${p.t} (${p.sz})\nWall: ${L} ft long × ${H} ft high, minus ${O} sq ft openings\nEstimate: about ${fmt(n)} ${p.unit}\nPlease confirm the count and price, with delivery to: `);
  $('#calcWa').target = '_blank';
  drawCalcWall(L, H, O, p);
}
function drawCalcWall(L, H, O, p) {
  const svg = $('#calcWall');
  if (!L || !H) { svg.innerHTML = ''; return; }
  const ft = 304.8, bw = (p.w + 10) / ft, bh = (p.h + 10) / ft;
  const person = 5.6, VH = Math.max(H, person) + 1.2, VW = Math.max(L + 4, 10);
  let s = `<defs><pattern id="bond" width="${bw}" height="${2 * bh}" patternUnits="userSpaceOnUse">
    <rect width="${bw}" height="${2 * bh}" fill="#8f8c86"/>
    <rect x="${0.02}" y="${0.02}" width="${bw - 0.04}" height="${bh - 0.04}" rx="${bh * 0.06}" fill="#cfccc6"/>
    <rect x="${-bw / 2 + 0.02}" y="${bh + 0.02}" width="${bw - 0.04}" height="${bh - 0.04}" rx="${bh * 0.06}" fill="#c4c1bb"/>
    <rect x="${bw / 2 + 0.02}" y="${bh + 0.02}" width="${bw - 0.04}" height="${bh - 0.04}" rx="${bh * 0.06}" fill="#c4c1bb"/></pattern></defs>`;
  const x0 = 3, base = VH;
  s += `<rect x="${x0}" y="${base - H}" width="${L}" height="${H}" fill="url(#bond)"/>`;
  if (O > 0 && O < L * H) {
    const door = Math.min(O, 21, L * H * 0.5), dh = Math.min(7, H * 0.85), dw = door / dh;
    const rest = O - door; let wx = x0 + L * 0.18;
    s += `<rect x="${x0 + L * 0.62}" y="${base - dh}" width="${dw}" height="${dh}" fill="#1b1d1f" stroke="${GREEN}" stroke-width="${0.15}"/>`;
    if (rest > 0) {
      const n = Math.max(1, Math.round(rest / 16)), a = rest / n, side = Math.sqrt(a);
      for (let i = 0; i < n && i < 12; i++) { const x = x0 + L * 0.08 + i * (L * 0.5 / Math.max(1, n)); if (x + side > x0 + L * 0.6) break; s += `<rect x="${x}" y="${base - H * 0.5 - side / 2}" width="${side}" height="${side}" fill="#1b1d1f" stroke="${GREEN}" stroke-width="0.15"/>`; }
    }
  }
  // person for scale
  const px = x0 - 1.6;
  s += `<g fill="${GREEN}"><circle cx="${px}" cy="${base - person + 0.45}" r="0.45"/><rect x="${px - 0.5}" y="${base - person + 1.05}" width="1" height="${person - 1.05}" rx="0.45"/></g>`;
  s += `<rect x="${x0 - 3}" y="${base}" width="${VW + 2}" height="0.12" fill="#5d6063"/>`;
  s += `<text x="${x0 + L / 2}" y="${base - H - 0.4}" text-anchor="middle" font-family="Poppins" font-weight="700" font-size="${Math.max(0.7, VW / 40)}" fill="#bfc1c2">${L} ft × ${H} ft</text>`;
  svg.setAttribute('viewBox', `${x0 - 3} ${-0.6 - Math.max(0.7, VW / 40)} ${VW} ${VH + 0.8 + Math.max(0.7, VW / 40)}`);
  svg.innerHTML = s;
}
$('#calcForm').addEventListener('input', calc);
calc();

/* ---------- paver studio ---------- */
const COLS = {Grey: [176, 172, 165], Charcoal: [96, 97, 100], Red: [168, 82, 62], Yellow: [212, 176, 92], Sand: [214, 204, 184]};
const PATS = {
  Plain: () => false,
  Checker: (r, k) => (r + k) % 2 === 1,
  Border: (r, k, R, K) => r === 0 || k === 0 || r === R - 1 || k === K - 1,
  Stripes: (r) => r % 3 === 1,
  Diagonal: (r, k) => (r + k) % 4 === 0,
  Diamond: (r, k, R, K) => Math.abs(r - (R - 1) / 2) + Math.abs(k - (K - 1) / 2) < 2.6,
};
const st = {pat: 'Border', c1: 'Grey', c2: 'Charcoal'};
function drawPavers(wave) {
  const R = 8, K = 8;
  draw($('#pavSvg'), () => {
    let s = '';
    for (let k = 0; k < 3; k++) s += prism(rect(-1 + k * 58, -17, 57, 14), 14, {col: [190, 188, 182]});
    for (let k = 0; k < 3; k++) s += prism(rect(-17, -1 + k * 56, 14, 55), 14, {col: [190, 188, 182]});
    const rows = [];
    for (let r = 0; r < R; r++) for (let k = 0; k < K; k++) rows.push([r, k]);
    rows.sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
    rows.forEach(([r, k]) => {
      const c = COLS[PATS[st.pat](r, k, R, K) ? st.c2 : st.c1];
      s += paver(k * 21.6, r * 20.6, c, wave ? {cls: 'pop', style: `animation-delay:${((r + k) * 0.03).toFixed(2)}s`} : {});
    });
    return s;
  }, 10);
  $('#pavWa').href = waLink(`Hi UniBrick, I designed a driveway in the paver studio on your website.\nPattern: ${st.pat}\nMain colour: ${st.c1}\nAccent colour: ${st.c2}\nArea: ___ sq ft. Which colours are in stock, and what's the price?`);
  $('#pavWa').target = '_blank';
}
function pills(el, list, key, render) {
  el.innerHTML = '';
  list.forEach((name) => {
    const b = document.createElement('button');
    b.type = 'button';
    if (render === 'sw') { b.style.background = `rgb(${COLS[name].join(',')})`; b.title = name; b.setAttribute('aria-label', name); } else b.textContent = name;
    b.classList.toggle('on', st[key] === name);
    b.addEventListener('click', () => { st[key] = name; $$('button', el).forEach((x) => x.classList.toggle('on', x === b)); drawPavers(true); });
    el.appendChild(b);
  });
}
pills($('#patPick'), Object.keys(PATS), 'pat');
pills($('#c1Pick'), Object.keys(COLS), 'c1', 'sw');
pills($('#c2Pick'), Object.keys(COLS), 'c2', 'sw');
drawPavers(false);

/* ---------- process belt ---------- */
const beltItems = [() => hollow(), () => solid() + solid(20, 0, 20.5), () => kerb(), () => { let s = ''; for (let r = 0; r < 2; r++) for (let k = 0; k < 3; k++) s += paver(k * 21.6, r * 20.6); return s; }, () => { let s = ''; for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) s += brick(k * 24 + (r % 2) * 12, 0, r * 7.9); return s; }, () => hollow() + hollow(41)];
const belt = $('#belt');
[...beltItems, ...beltItems].forEach((f) => belt.appendChild(mkSvg(f, 4)));

/* ---------- reveal on scroll ---------- */
$$('.sec-head, .step, .calc-form, .calc-out, .wall-box, .pav-stage, .cta-card').forEach((el) => el.classList.add('reveal'));
const rIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rIO.unobserve(e.target); } }), {rootMargin: '0px 0px -10% 0px'});
$$('.reveal').forEach((el) => rIO.observe(el));

wireWa();
})();
