/* UniBrick site logic: scroll drives the 3D sets, the tools fill the WhatsApp quote. */
import * as THREE from 'three';
import Lenis from '../vendor/lenis.mjs';
import { loadTextures, clamp, mix, smooth, SIZE } from './kit.js';
import { createHouse } from './house.js';
import { createChecks, createSasta, createCalc, createPavers, CALC, PCOL, PATS } from './sets.js';

// ---- edit me ---------------------------------------------------------
const CONFIG = {
  whatsapp: '916284141275',
  founder: '', // his name, once he confirms it. Empty shows "The man behind UniBrick".
};
const PRODUCTS = [
  { k: 'solid', t: 'Solid blocks', use: 'For load-bearing and boundary walls. Every block is the same size, so the courses stay level.', hi: 'Deewaron ke liye mazboot, ek size.', n: 'solid blocks in these walls', nav: 'Concrete solid blocks' },
  { k: 'brick', t: 'Fly-ash bricks', use: 'For parapets, pillars and partitions. Straight faces need less plaster.', hi: 'Deewar seedhi, plaster kam.', n: 'bricks in the parapet and pillars', nav: 'Fly-ash and cement bricks' },
  { k: 'hollow', t: 'Hollow blocks', use: 'Lighter to lift and quicker to lay. Good for boundary walls and partitions.', hi: 'Halke, jaldi lagte hain.', n: 'hollow blocks around the plot', nav: 'Hollow blocks' },
  { k: 'paver', t: 'Interlocking pavers', use: 'For driveways, parking and courtyards. Each paver locks into the next.', hi: 'Ek doosre mein lock hote hain.', n: 'pavers from gate to porch', nav: 'Interlocking pavers' },
  { k: 'kerb', t: 'Kerbstones', use: 'A clean edge for roads, footpaths and lawns.', hi: 'Sadak aur footpath ke kinaare.', n: 'kerbs on the road and lawn', nav: 'Kerbstones' },
];
const CHECKS = [
  { t: 'Raw material', why: 'Cement, sand and stone dust in the right mix. A poor mix makes a weak block.', a: 'The face is even, with no big stones or loose sand', b: 'All the blocks are the same colour' },
  { t: 'Vibro-compaction', why: 'Vibration and pressure pack the grains tight. Fewer air gaps inside means a stronger block.', a: 'Edges are straight and sharp', b: 'No small holes on the face' },
  { t: 'Water-cement ratio', why: 'Extra water makes the mix easier to work, but the block comes out weaker.', a: 'Ask the supplier about their mix', b: 'Knock two blocks together: the sound is clear, not dull' },
  { t: 'Curing', why: 'After pressing, blocks must stay wet for days. Only then does the cement reach full strength.', a: 'Ask how many days they cure', b: 'Rub a corner: no powder should fall' },
];
// ----------------------------------------------------------------------

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none), (pointer: coarse)').matches, lite = touch || innerWidth < 900;
const fmt = (n) => Math.round(n).toLocaleString('en-IN'), wa = (m) => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(m)}`;
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
history.scrollRestoration = 'manual';
if (CONFIG.founder) $('[data-founder]').textContent = CONFIG.founder;
$$('[data-wa]').forEach((a) => Object.assign(a, { href: wa(a.dataset.wa), target: '_blank', rel: 'noopener' }));

/* ---------------- markup from the lists above ---------------- */
PRODUCTS.forEach((p, i) => {
  const add = el('button', { className: 'btn line', textContent: 'Add to my quote', onclick: () => addItem({ id: 'p-' + p.k, text: p.nav, prod: p.nav }) });
  const a = el('article', {}, el('h2', { textContent: p.t }), el('p', { textContent: p.use }), el('p', { className: 'hi', textContent: p.hi }), el('p', { className: 'cnt' }, el('b', { textContent: '0' }), ' ', el('span', { textContent: p.n })), el('div', { className: 'row' }, el('a', { className: 'btn go', textContent: 'Ask price', href: wa(`Hi UniBrick, I'd like the price for ${p.nav.toLowerCase()}.`), target: '_blank', rel: 'noopener' }), add));
  $('#chapters').append(a);
  $('#courses').append(el('li', {}, el('button', { type: 'button', onclick: () => goS(i + 1.93), ariaLabel: p.t }, el('i'), p.t)));
  const l = el('label', {}, el('input', { type: 'checkbox', value: p.nav }), el('span', { textContent: p.t })); $('#qP').append(l);
});
CHECKS.forEach((c, i) => {
  $('#ckList').append(el('article', {}, el('h2', { textContent: c.t }), el('p', { textContent: c.why }), el('h3', { textContent: 'Check it on site' }), el('ul', {}, el('li', { textContent: c.a }), el('li', { textContent: c.b }))));
  $('#ckNav').append(el('li', {}, el('button', { type: 'button', ariaLabel: c.t, onclick: () => { const s = $('#checks'); scrollTo2(top(s) + (s.offsetHeight - innerHeight) * ((i + 0.8) / 4)); } }, el('i'), c.t)));
});
{ const w = $('#ldWall'); for (let r = 0; r < 6; r++) for (let k = 0; k < 4 + (r % 2); k++) w.append(el('i', { className: (r % 2 && (k === 0 || k === 4) ? 'h ' : '') + ((r * 3 + k * 2) % 5 < 2 ? 'g' : '') })); }

/* ---------------- quote list ---------------- */
const items = new Map(), toast = $('#toast'); let toastT;
const say = (m) => { toast.textContent = m; toast.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toast.classList.remove('on'), 2600); };
function addItem(it) { items.set(it.id, it); if (it.prod) { const c = $$('#qP input').find((x) => x.value === it.prod); if (c) c.checked = true; } drawList(); say(`${it.short ?? it.text} added to your quote`); }
function drawList() {
  const u = $('#listU'); u.replaceChildren(...[...items.values()].filter((i) => !i.prod).map((i) => el('li', {}, i.text, el('button', { type: 'button', textContent: 'Remove', onclick: () => { items.delete(i.id); drawList(); } }))));
  $('#list').hidden = !u.children.length; const n = items.size; $('#navN').hidden = !n; $('#navN').textContent = n;
}
$$('#qP input').forEach((c) => c.addEventListener('change', () => { const p = PRODUCTS.find((x) => x.nav === c.value); if (!c.checked) items.delete('p-' + p.k); else items.set('p-' + p.k, { id: 'p-' + p.k, text: p.nav, prod: p.nav }); drawList(); }));
$('#quote').addEventListener('input', () => ($('#qE').textContent = ''));
$('#quote').addEventListener('submit', (e) => {
  e.preventDefault(); const name = $('#qN').value.trim(), city = $('#qC').value.trim(), prods = $$('#qP input:checked').map((c) => c.value), extra = [...items.values()].filter((i) => !i.prod).map((i) => i.text), msg = $('#qM').value.trim();
  const bad = !name ? ['#qN', 'Add your name so UniBrick knows who is writing.'] : !city ? ['#qC', 'Add the town. Delivery depends on it.'] : null; $('#qE').textContent = bad?.[1] ?? ''; if (bad) return $(bad[0]).focus();
  const lines = [`Hi UniBrick, I am ${name}. My site is in ${city}.`]; if (prods.length) lines.push(`I need: ${prods.join(', ')}.`); extra.forEach((x) => lines.push(`• ${x}`)); if (msg) lines.push(msg); lines.push('Please send me the price with delivery.'); open(wa(lines.join('\n')), '_blank', 'noopener');
});

/* ---------------- scrolling ---------------- */
const lenis = calm || touch ? null : new Lenis({ lerp: 0.1, autoRaf: false }); lenis?.stop();
const top = (e) => e.getBoundingClientRect().top + scrollY;
const scrollTo2 = (y, d = 1.4) => (lenis ? lenis.scrollTo(y, { duration: d, force: true }) : window.scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' }));
const build = $('#products'), unit = () => (build.offsetHeight - innerHeight) / 7.35, goS = (s, d) => scrollTo2(top(build) + s * unit(), d);
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; e.preventDefault(); closeMenu(); const id = a.hash; if (id === '#top') return scrollTo2(0); if (id === '#products') return goS(1.93); scrollTo2(top($(id)) + (id === '#checks' ? innerHeight * 0.2 : 0)); if (a.classList.contains('skip')) { $(id).tabIndex = -1; $(id).focus({ preventScroll: true }); } });
$('#play').onclick = () => goS(6.95, 15);
const burger = $('#burger'), links = $('#links'); function closeMenu() { links.classList.remove('open'); burger.setAttribute('aria-expanded', 'false'); } burger.onclick = () => burger.setAttribute('aria-expanded', String(links.classList.toggle('open')));

/* ---------------- his video ---------------- */
{
  const v = $('#face'), b = $('#snd'); let loud = false; const set = (l) => { loud = l; v.muted = !l; b.textContent = l ? 'Mute' : 'Play with sound'; b.setAttribute('aria-pressed', String(l)); };
  b.onclick = () => { if (!loud) { v.currentTime = 0; set(true); v.play().catch(() => {}); } else set(false); };
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { if (!calm || loud) v.play().catch(() => {}); } else { v.pause(); if (loud) set(false); } }, { threshold: 0.25 }).observe(v);
}

/* ---------------- calculator ---------------- */
Object.entries(CALC).forEach(([k, p], i) => $('#cProd').append(el('label', {}, el('input', { type: 'radio', name: 'prod', value: k, checked: !i }), el('span', { textContent: p.t }))));
let calcSet = null, pav = null, shownN = 0, calcTxt = '', wallKey = '', wallT;
function calc() {
  const num = (id) => Math.max(0, parseFloat($(id).value) || 0), mode = $('input[name=mode]:checked').value, product = $('input[name=prod]:checked').value, p = CALC[product];
  const len = Math.min(2000, num('#cL')), wid = Math.min(2000, num('#cB')), hgt = Math.min(60, num('#cH')), open = num('#cO'), W = +$('#cW').value; $('#cWv').textContent = W + '%'; $('#cBw').hidden = mode === 'wall';
  const run = mode === 'room' ? 2 * (len + wid) : len, sqft = Math.max(0, run * hgt - open), m2 = sqft * 0.092903, per = 1 / ((p.w + SIZE.joint) * (p.h + SIZE.joint)), n = Math.ceil(m2 * per * (1 + W / 100) - 1e-9);
  $('#cUnit').textContent = p.unit; $('#cMeta').textContent = `${fmt(sqft)} sq ft of wall, ${per.toFixed(1)} ${p.unit} per sq m, ${W}% extra included.`;
  const size = mode === 'room' ? `room ${len} × ${wid} ft, ${hgt} ft high` : `wall ${len} ft long, ${hgt} ft high`; calcTxt = `${p.t}s: about ${fmt(n)} for a ${size}${open ? `, minus ${fmt(open)} sq ft of doors and windows` : ''}`;
  Object.assign($('#cWa'), { href: wa(`Hi UniBrick, I used the calculator on your website.\n${calcTxt}.\nPlease confirm the count and price, with delivery to: `), target: '_blank', rel: 'noopener' });
  const from = shownN, t0 = performance.now(); shownN = n; clearInterval(calc.t); calc.t = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 700); $('#cOut').textContent = fmt(mix(from, n, 1 - (1 - k) ** 3)); if (k === 1) clearInterval(calc.t); }, 30);
  const key = [mode, product, len, wid, hgt, open].join(); if (calcSet && key !== wallKey) { clearTimeout(wallT); wallT = setTimeout(() => { wallKey = key; calcSet.set({ product, mode, len, wid, hgt, open }); $('#cFine').textContent = `${calcSet.capped ? 'That is a big one, so the model shows only part of it. The count covers all of it. ' : ''}Estimate with 10 mm joints and 400 × 200 mm block or 230 × 75 mm brick faces. UniBrick confirms the final count.`; }, wallKey ? 260 : 0); }
}
$('#calcForm').addEventListener('input', calc); $('#cAdd').onclick = () => addItem({ id: 'calc', text: calcTxt, short: 'Your block count' });

/* ---------------- paver studio ---------------- */
let pavTxt = '';
function pavers() {
  const pt = $('#pPat'), sync = () => {
    $$('button', pt).forEach((b) => b.setAttribute('aria-pressed', String(!pav.custom && b.textContent === pav.st.pat))); for (const k of ['c1', 'c2']) $$(`#p${k.toUpperCase()} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.title === pav.st[k])));
    const a = Math.round(pav.accent * 100); $('#pMeta').textContent = a ? `${100 - a}% ${pav.st.c1.toLowerCase()}, ${a}% ${pav.st.c2.toLowerCase()}` : `All ${pav.st.c1.toLowerCase()}`; pavTxt = `Paver design: ${pav.custom ? 'my own pattern' : pav.st.pat.toLowerCase() + ' pattern'}, ${$('#pMeta').textContent}`;
    Object.assign($('#pWa'), { href: wa(`Hi UniBrick, I designed a driveway on your website.\n${pavTxt}.\nArea: ___ sq ft. Which colours are in stock, and what is the price?`), target: '_blank', rel: 'noopener' }); };
  Object.keys(PATS).forEach((p) => pt.append(el('button', { type: 'button', textContent: p, onclick: () => { pav.pattern(p); sync(); } })));
  for (const k of ['c1', 'c2']) Object.entries(PCOL).forEach(([n, c]) => { const b = el('button', { type: 'button', title: n, ariaLabel: n, onclick: () => { pav.colour(k, n); sync(); } }); b.style.setProperty('--c', c); $('#p' + k.toUpperCase()).append(b); });
  const v = $('#pavView'), at = (e) => { const r = v.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2]; }; let on = false, sx = 0, sy = 0;
  v.addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; if (e.pointerType === 'mouse') { on = pav.down(...at(e)); if (on) { v.setPointerCapture(e.pointerId); sync(); } } });
  v.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' && !on && Math.abs(e.clientX - sx) > 8 && e.buttons) on = pav.down(...at(e)); if (on) { if (pav.stroke(...at(e))) sync(); } else if (e.pointerType === 'mouse') pav.hover(...at(e)); });
  v.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse' && !on && Math.hypot(e.clientX - sx, e.clientY - sy) < 8 && pav.down(...at(e))) sync(); on = false; if (e.pointerType !== 'mouse') pav.leave(); }); v.addEventListener('pointercancel', () => { on = false; pav.leave(); }); v.addEventListener('pointerleave', () => !on && pav.leave());
  $('#pAdd').onclick = () => addItem({ id: 'pav', text: pavTxt, short: 'Your paver design' }); $('#pSave').onclick = () => (snap = true); sync();
}
let snap = false;

/* ---------------- the stage: one renderer, each set drawn into its own part of the page ---------------- */
const canvas = $('#gl'), ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false };
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; ptr.tx = (e.clientX / innerWidth) * 2 - 1; ptr.ty = 1 - (e.clientY / innerHeight) * 2; ptr.on = true; }, { passive: true });
const near = (s, a, b, f = 0.12) => clamp((s - a) / f) * clamp((b - s) / f);
const show = (e, k, dir = 1) => { e.style.opacity = k.toFixed(3); e.style.visibility = k > 0.01 ? 'visible' : 'hidden'; e.style.setProperty('translate', calm ? 'none' : `0 ${((1 - k) * 34 * dir).toFixed(1)}px`); };

async function start() {
  const prog = (p) => { const n = Math.round(p * 100); $('#ldN').textContent = n; const b = $$('#ldWall i'); b.forEach((x, i) => x.classList.toggle('on', i / b.length < p)); };
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
  const tick = () => new Promise((r) => setTimeout(r, 0)); prog(0.05); await Promise.all([loadTextures((p) => prog(0.05 + p * 0.45)), document.fonts?.ready]);
  const house = createHouse(renderer, { lite }); prog(0.7); await tick(); const checks = createChecks(renderer, { lite }); prog(0.78); await tick(); const sasta = createSasta(renderer); calcSet = createCalc(renderer, { lite }); prog(0.88); await tick(); pav = createPavers(renderer); prog(0.94);
  window.__ub = { house, checks, sasta, calcSet, pav, renderer };

  const n = house.count; $('#total').textContent = fmt(house.total); PRODUCTS.forEach((p) => $('#tally').append(el('li', {}, p.t, el('b', { textContent: fmt(n[p.k]) }))));
  const S = { house: 0, checks: 0, sasta: 0 }, sec = { build, checks: $('#checks'), sasta: $('#sasta'), contact: $('#contact') };
  const views = [
    { e: $('#housePin'), set: house, go: (dt, t) => house.update(dt, t, S.house, ptr, calm) }, { e: $('.checks .pin'), set: checks, go: (dt, t) => checks.update(dt, t, S.checks, ptr, calm) }, { e: $('.sasta .pin'), set: sasta, go: (dt, t) => sasta.update(dt, t, S.sasta, ptr, calm) },
    { e: $('#calcView'), set: calcSet, go: (dt, t) => calcSet.update(dt, t, 0, ptr, calm) }, { e: $('#pavView'), set: pav, go: (dt, t) => pav.update(dt, t, 0, ptr, calm) },
    { e: $('.eve'), set: house, eve: true, go: (dt, t, r) => house.update(dt, t, 8, ptr, calm, -0.25 + 0.45 * clamp(1 - r.top / innerHeight)) },
  ];
  calc(); pavers();
  const cv = $('#calcView'); let drag = null; cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY]; if (e.pointerType === 'mouse') cv.setPointerCapture(e.pointerId); }); cv.addEventListener('pointermove', (e) => { if (!drag) return; calcSet.orbit(e.clientX - drag[0], e.pointerType === 'mouse' ? e.clientY - drag[1] : 0); drag = [e.clientX, e.clientY]; }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => (drag = null));
  $('#fix').onclick = () => (sasta.fixed = true); $('#unfix').onclick = () => (sasta.fixed = false);
  $('#housePin').addEventListener('click', (e) => { if (S.house < 0.25 && !e.target.closest('a,button')) house.hop(); });

  let CW = 0, CH = 0, px = 1, want = Math.min(devicePixelRatio || 1, lite ? 1.75 : 1.75), slow = 0;
  const size = () => { CW = canvas.clientWidth; CH = canvas.clientHeight; px = want; renderer.setPixelRatio(px); renderer.setSize(CW, CH, false); views.forEach((v) => (v.w = 0)); }; size(); addEventListener('resize', () => { if (canvas.clientWidth !== CW || canvas.clientHeight !== CH) size(); });
  const ckHead = $('.ck-head'), arts = $$('#chapters article'), cnts = arts.map((a) => $('.cnt b', a)), bars = $$('#courses button'), cks = $$('#ckList article'), ckb = $$('#ckNav button'), nav = $('#nav'), sts = ['.st-a', '.st-b', '.st-c'].map((s) => $(s)), hero = $('#hero'), note = $('#plotNote'), done = $('#done'), courses = $('#courses'), mbar = $('#mbar');
  let last = performance.now(), lastY = 0, firstPaint = true, warming = true, cTop = -1; const th = $('meta[name=theme-color]');

  function dom() {
    const s = S.house, h = innerHeight;
    show(hero, 1 - clamp((s - 0.06) / 0.18), -1); show(note, near(s, 0.62, 1.1, 0.12)); note.style.setProperty('translate', 'none');
    arts.forEach((a, i) => { const k = near(s, i + 1.12, i + 2.1, 0.13); show(a, k, s < i + 1.6 ? 1 : -1); if (k > 0) { const b = clamp((s - i - 1.08) / 0.8), p = PRODUCTS[i].k; cnts[i].textContent = fmt(n[p] * b); } bars[i].classList.toggle('on', k > 0.5); bars[i].style.setProperty('--p', clamp(s - i - 1.05).toFixed(3)); });
    show(done, clamp((s - 6.4) / 0.2)); courses.style.opacity = clamp((s - 0.95) / 0.15) * (1 - clamp((s - 6.35) / 0.1)); courses.style.visibility = +courses.style.opacity > 0.01 ? 'visible' : 'hidden';
    build.style.backgroundColor = house.bgCss; build.style.setProperty('--bg', house.bgCss); build.style.setProperty('--hero', (1 - clamp((s - 0.06) / 0.18)).toFixed(3)); build.style.setProperty('--fade', (clamp((s - 0.55) / 0.4) * 0.94).toFixed(3));
    const c = S.checks; ckHead.style.opacity = innerWidth <= 900 ? 1 - clamp((c - 0.72) / 0.14) : 1; cks.forEach((a, i) => show(a, near(c, i ? i + 0.06 : -1, i === 3 ? 9 : i + 1.02, 0.12), c < i + 0.5 ? 1 : -1)); ckb.forEach((b, i) => b.style.setProperty('--p', clamp(c - i).toFixed(3)));
    const q = S.sasta, fx = sasta.fixed; show(sts[0], fx ? 0 : 1 - clamp((q - 0.36) / 0.08), -1); show(sts[1], fx ? 0 : clamp((q - 0.5) / 0.1)); show(sts[2], fx ? 1 : 0);
    const y = scrollY; if (Math.abs(y - lastY) > 5) { nav.classList.toggle('up', y > lastY && y > h * 0.5 && !links.classList.contains('open')); lastY = y; }
    mbar.style.visibility = sec.contact.getBoundingClientRect().top < h * 0.3 ? 'hidden' : 'visible';
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), raw = now - last; last = now; const t = now / 1000; lenis?.raf(now); if (document.hidden) return;
    ptr.x += (ptr.tx - ptr.x) * (1 - Math.exp(-dt * 4)); ptr.y += (ptr.ty - ptr.y) * (1 - Math.exp(-dt * 4));
    const p = (e) => clamp(-e.getBoundingClientRect().top / (e.offsetHeight - innerHeight)), ease = calm ? 1 : 1 - Math.exp(-dt * 9), to = { house: Math.min(7, (-build.getBoundingClientRect().top / unit()) || 0), checks: clamp((p(sec.checks) - 0.02) / 0.94) * 3.98, sasta: clamp(p(sec.sasta) * 1.08) };
    for (const k in to) { const v = Math.max(0, to[k]); S[k] += (v - S[k]) * (Math.abs(v - S[k]) > 2.2 ? 1 : ease); if (Math.abs(v - S[k]) < 0.0004) S[k] = v; }
    // phones scroll off the main thread: let the canvas travel with the page unless a set is pinned
    const rs = views.map((v) => v.e.getBoundingClientRect()); if (touch) { const pinned = rs.some((r, i) => i < 3 && Math.abs(r.top) < 1.5), ct = pinned ? -1 : Math.max(0, Math.min(scrollY, document.body.offsetHeight - CH)); if (ct !== cTop) { cTop = ct; canvas.style.position = ct < 0 ? 'fixed' : 'absolute'; canvas.style.top = ct < 0 ? '0' : ct + 'px'; } }
    const off = cTop < 0 ? 0 : cTop - scrollY;
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true); let drew = false;
    views.forEach((v, i) => {
      const r = rs[i], y = r.top - off; if (!v.set.ready || r.bottom < 0 || r.top > innerHeight || r.width < 2) return; drew = true;
      if (v.w !== r.width || v.h !== r.height || (v.set === house && house.last !== v)) { v.w = r.width; v.h = r.height; v.set.resize(r.width, r.height, px); if (v.set === house) { house.last = v; house.shadowDirty = true; } if (v.set === calcSet && wallKey) { const [mode, product, len, wid, hgt, open] = wallKey.split(','); calcSet.set({ mode, product, len: +len, wid: +wid, hgt: +hgt, open: +open }, false); } }
      v.go(dt, t, r); const b = CH - y - r.height, y0 = Math.max(0, b), y1 = Math.min(CH, b + r.height); if (y1 <= y0) return;
      renderer.setViewport(r.left, b, r.width, r.height); renderer.setScissor(Math.max(0, r.left), y0, r.width, y1 - y0); if (v.set.shadowDirty) { renderer.shadowMap.needsUpdate = true; v.set.shadowDirty = false; } renderer.render(v.set.scene, v.set.camera);
      if (snap && v.set === pav) { snap = false; const c = el('canvas', { width: Math.round(r.width * px), height: Math.round((y1 - y0) * px) }), x = c.getContext('2d'); x.fillStyle = '#cfc3ac'; x.fillRect(0, 0, c.width, c.height); x.drawImage(canvas, -r.left * px, -(CH - y1) * px, CW * px, CH * px); c.toBlob((bl) => { const a = el('a', { href: URL.createObjectURL(bl), download: 'unibrick-driveway.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Picture saved'); }); }
    });
    dom();
    // step the resolution down if this device cannot keep up
    if (drew && !firstPaint && !warming && raw < 400) { slow = slow * 0.96 + raw * 0.04; if (slow > 27 && want > 0.9 && now - frame.t0 > 2500) { want = Math.max(0.85, want * 0.8); frame.t0 = now; slow = 16; size(); } } if (firstPaint) { firstPaint = false; frame.t0 = now; slow = 16; }
  }
  // compile and upload each set once, so nothing hitches mid-scroll. Only the soil and the first brick wait behind the loader:
  // the blocks sit on a hidden layer until they are ready, then the lower sets follow.
  const blocks = []; house.scene.traverse((o) => o.isInstancedMesh && blocks.push(o)); const layer = (l) => blocks.forEach((o) => o.layers.set(l));
  const warm = async (set, stages, still) => {
    set.resize(CW, CH, px);
    for (const k of stages) { set.update(0.016, 0, k, ptr, still); if (k === stages[0] && k !== 0.001) { await renderer.compileAsync(set.scene, set.camera); set.update(0.016, 0, k, ptr, still); } renderer.shadowMap.needsUpdate = true; renderer.setViewport(0, 0, CW, CH); renderer.setScissor(0, 0, 4, 4); renderer.setScissorTest(true); renderer.render(set.scene, set.camera); await tick(); }
    set.ready = set.shadowDirty = true; views.forEach((v) => (v.w = 0));
  };
  const warmRest = async () => {
    await renderer.compileAsync(house.scene, house.camera); layer(0); house.shadowDirty = true;
    const left = [[checks, 1.9], [sasta, 0.5], [calcSet, 0], [pav, 0]];
    while (left.length) { // whichever is closest to the screen goes first
      const far = ([s]) => Math.abs(views.find((v) => v.set === s).e.getBoundingClientRect().top); left.sort((a, b) => far(a) - far(b)); const [s, k] = left.shift();
      await warm(s, [k], false); if (s === calcSet) calcSet.replay(); await new Promise((r) => setTimeout(r, 120));
    }
    slow = 16; frame.t0 = performance.now(); warming = false;
  };
  house.settle(); layer(1); await warm(house, [0.001], true);
  prog(1); root.classList.add('gl'); renderer.setAnimationLoop(frame); 
  const deep = location.hash.length > 1 && $(location.hash); if (deep) { document.body.classList.remove('loading'); scrollTo(0, top(deep)); } else if (!calm) house.drop();
  setTimeout(() => { document.body.classList.remove('loading'); $('#loader').classList.add('off'); lenis?.start(); setTimeout(() => $('#loader').remove(), 900); if (!deep && !calm) house.drop(); setTimeout(warmRest, deep || calm ? 0 : 900); }, 180);
}
start().catch((e) => { console.error('3D unavailable, showing the flat page.', e); root.classList.add('nogl'); document.body.classList.remove('loading'); $('#loader')?.remove(); lenis?.start(); lenis && (function f(t) { lenis.raf(t); requestAnimationFrame(f); })(0); calc(); $('#pavers .hd p, #pavers p').textContent = 'Tell us the size, the pattern and the colours you want.'; Object.assign($('#pWa'), { href: wa('Hi UniBrick, I want pavers for a driveway.\nArea: ___ sq ft. Which patterns and colours are in stock, and what is the price?'), target: '_blank', rel: 'noopener' }); });
