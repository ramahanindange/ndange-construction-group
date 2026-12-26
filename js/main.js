import * as T from '../vendor/three.bundle.js';
import { $, $$, clamp, lerp, seg, smooth, smoother, damp, easeOut, reduced, track, squarish, compact } from './lib.js';
import { createAct1, A1 } from './act1.js';
import { createTower, A2 } from './tower.js';
import { createCinema, Sequence } from './cinema.js';
import { drawings } from './drawings.js';

const root = document.documentElement, base = './', FRAMES = 40, FLAT = 7;
const FILM = 29.8;                                     // length of the film, in screens of scroll
const FIT = [ // [still, starts changing, finished changing, how it changes, week, label, where a narrow screen looks (share of the width)]
  [1, 24.0, 24.4, 0, 3, 'Setting out, services going in', .52], [2, 24.9, 25.6, 2, 9, 'Walls plastered', .64], [3, 25.95, 26.3, 0, 14, 'Ceiling closed, lights wired', .40],
  [4, 26.6, 27.3, 3, 22, 'Oak floor down, carved doors hung', .53], [5, 27.6, 27.9, 0, 25, 'Last boards, foreman\u2019s check', .64], [6, 28.15, 28.58, 4, 31, 'Final walk-through', .54]];
const WALK = [28.62, 29.74], STEPS = 24;               // the foreman walks in with the drawing, one picture per step
const walkFocus = track([[0, .40], [.13, .17], [.26, .31], [.4, .39], [.6, .45], [1, .49]]);
const S = { vw: 1, vh: 1, unit: 1, p: 0, y: 0, time: 0, ready: false, sel: { floor: FLAT, a: 0 }, hover: -1, pointer: { x: 0, y: 0, tx: 0, ty: 0 } };
const el = { stage: $('#stage'), ground: $('#ground'), track: $('.track'), mq: $('.marquee div'), site: $('#site'), fit: $('#fit'), film: $('#film'), cap: $('.cap-door'), tag: $('#flTag') };
const small = Math.min(screen.width, screen.height) < 700;

drawings();

/* ---------- renderer ---------- */
let renderer, act1, tower, cinema, seq, walk, stills = [], dpr = 1, lenis = null;
const canvas = $('#gl');
function makeRenderer() {
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: /capture/.test(location.hash) });
  renderer.outputColorSpace = T.SRGBColorSpace; renderer.autoClear = false; renderer.setClearColor(0, 0);
}
function size() {
  S.vw = root.clientWidth; const r = el.stage.getBoundingClientRect(); S.vh = S.flat ? innerHeight : Math.round(r.height) || innerHeight; S.unit = Math.round(S.vh * .86); // one film step is a little less than a screen of scroll
  el.film.style.height = Math.round(FILM * S.unit + S.vh) + 'px'; $('#plant').style.marginTop = -S.vh + 'px';
  dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt((small ? 2.1e6 : 4.2e6) / (S.vw * S.vh))) * S.q;
  if (renderer) { renderer.setPixelRatio(dpr); renderer.setSize(S.vw, S.vh, false); }
  S.stack = squarish.matches; S.rigW = $('.rig').offsetWidth; S.railX = small || S.stack ? S.vw : $('.st-r').offsetLeft; const lead = $('.scene .lead'); S.bt = (lead.offsetTop + lead.offsetHeight + 18) / S.vh * 100; S.trackW = el.track.scrollWidth; const t0 = el.track.getBoundingClientRect().left, off = n => n.getBoundingClientRect().left - t0; S.off = { bars: off(parts.bars), way: off($('.way')), counts: $$('[data-count]', el.track).map(n => ({ n, to: +n.dataset.count, x: off(n), t: -1 })) }; S.dirty = true; sections.forEach(s => s.measure()); S.maxY = document.documentElement.scrollHeight - innerHeight;
}
S.q = 1;

/* ---------- loading ---------- */
const prog = { v: 0, shown: 0 };
const texLoader = new T.TextureLoader();
const loadTex = (url, o = {}) => new Promise(ok => texLoader.load(base + url, t => { t.flipY = false; t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = !!o.pre; t.generateMipmaps = !!o.mip; t.minFilter = o.mip ? T.LinearMipmapLinearFilter : T.LinearFilter; t.anisotropy = o.mip ? 4 : 1; ok(t); }, undefined, () => ok(null)));
async function background() {
  const sfx = small ? '_s' : '';
  const L = { t0d: 't0_day', t0k: 't0_dusk', t1d: 't1_day', t1k: 't1_dusk', t2k: 't2_dusk', t3b: 't3_blue' };
  for (const [k, n] of [['Day', 'day'], ['Dusk', 'dusk'], ['Blue', 'blue']]) { const t = await loadTex('media/site/sky_' + n + sfx + '.webp'); if (t) { tower.setSky(k, t); renderer.initTexture(t); S.dirty = true; } }
  for (const [k, n] of Object.entries(L)) { const t = await loadTex('media/site/' + n + sfx + '.webp', { pre: true, mip: true }); if (t) { tower.setLayer(k, t); renderer.initTexture(t); S.dirty = true; } }
  const s = seq.load(() => { S.dirty = true; });
  for (let i = 0; i < 7; i++) { stills[i] = await loadTex('media/fit/f' + i + sfx + '.webp'); if (stills[i]) renderer.initTexture(stills[i]); S.dirty = true; }
  await s; await walk.load(() => { S.dirty = true; }); kit();
}
async function boot() {
  const num = $('#ldNum'), note = $('#ldNote'), t0 = performance.now(); let done = false;
  const tick = () => { const cap = Math.min(prog.v, (performance.now() - t0) / 1500); prog.shown = Math.max(prog.shown, lerp(prog.shown, cap, .14)); if (cap >= 1 && prog.shown > .985) prog.shown = 1; num.textContent = Math.round(prog.shown * 100); if (prog.shown < 1) requestAnimationFrame(tick); else if (!done) { done = true; reveal(); } };
  requestAnimationFrame(tick);
  try {
    makeRenderer(); size(); prog.v = .15;
    await Promise.race([Promise.all([document.fonts.load('900 40px Archivo'), document.fonts.load('400 17px Archivo')]), new Promise(r => setTimeout(r, 2500))]); prog.v = .25;
    act1 = await createAct1(renderer, base, v => { prog.v = .25 + v * .55; note.textContent = v > .8 ? 'Attaching the slings' : 'Loading the crane'; });
    tower = createTower(renderer, act1.parts); cinema = createCinema(renderer);
    seq = new Sequence(renderer, Array.from({ length: FRAMES }, (_, i) => base + 'media/push/' + String(i).padStart(3, '0') + (small ? '_s' : '') + '.webp'), small ? 6 : 9);
    walk = new Sequence(renderer, Array.from({ length: STEPS }, (_, i) => base + 'media/walk/' + String(i).padStart(2, '0') + (small ? '_s' : '') + '.webp'), small ? 5 : 7, .43); // hardly any blend between steps, or he would show twice
    seq.wake = walk.wake = () => { S.dirty = true; }; // a picture that finishes decoding late still gets drawn
    size(); act1.update(0, 0, .016, S.vw, S.vh, null); act1.render(); note.textContent = 'Ready to lift'; prog.v = 1; S.ready = true; S.dirty = true;
    background();
  } catch (e) {
    console.warn('3D scene unavailable:', e); S.flat = true; document.body.classList.add('no3d'); parts.week.textContent = 32; parts.sName.textContent = 'Keys handed over'; el.fit.style.setProperty('--f', 1); size(); kit(); prog.v = 1;
  }
}
function reveal() {
  const L = $('#loader'), n = S.vw < 700 ? 5 : 7, inner = document.createElement('div'); inner.className = 'ld-in';
  $('.ld-steps').remove(); [...L.children].forEach(c => inner.append(c)); inner.querySelectorAll('[id]').forEach(i => i.removeAttribute('id'));
  window.scrollTo(0, S.jump || 0);
  const cols = []; for (let i = 0; i < n; i++) { const c = document.createElement('div'); c.className = 'ld-col'; c.style.cssText = `left:${(i * 100 / n).toFixed(3)}%;width:${(100 / n + .06).toFixed(3)}%`; const k = inner.cloneNode(true); k.style.left = `-${(i * 100 / n).toFixed(3)}vw`; c.append(k); cols.push(c); }
  L.classList.add('split'); L.replaceChildren(...cols); document.body.classList.remove('loading'); startScroll(); size();
  const an = cols.map((c, i) => c.animate([{ transform: 'none' }, { transform: 'translateY(-101%)' }], { duration: reduced ? 1 : 1050, delay: reduced ? 0 : 120 + i * 95, easing: 'cubic-bezier(.76,0,.18,1)', fill: 'forwards' }).finished);
  Promise.all(an).then(() => L.remove());
}
function startScroll() {
  if (window.Lenis && !reduced && !matchMedia('(pointer: coarse)').matches) { lenis = new window.Lenis({ lerp: .095, wheelMultiplier: 1, smoothWheel: true }); }
}
let glideId = 0;
function glide(to, dur) { const from = scrollY, t0 = performance.now(), id = ++glideId; const f = t => { if (id !== glideId) return; const k = clamp((t - t0) / (dur * 1000)); window.scrollTo(0, lerp(from, to, k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
for (const e of ['touchstart', 'wheel']) addEventListener(e, () => { glideId++; }, { passive: true });
function goTo(y, dur) {
  y = Math.max(0, Math.round(y)); if (reduced) { window.scrollTo(0, y); return; }
  if (Math.abs(y - scrollY) > S.vh * 6.5) return jump(y);
  if (lenis) lenis.scrollTo(y, { duration: dur || 1.8, easing: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }); else glide(y, dur || 1.8);
}
// Long jumps: orange steps rise over the page, the scroll moves underneath, the steps leave.
let jumping = false;
async function jump(y) {
  if (jumping) return; jumping = true; const box = $('#steps'), c = [...box.children], ez = 'cubic-bezier(.7,0,.2,1)'; box.style.visibility = 'visible';
  const run = (from, to) => Promise.all(c.map((n, i) => n.animate([{ transform: `translateY(${from})` }, { transform: `translateY(${to})` }], { duration: 480, delay: i * 45, easing: ez, fill: 'both' }).finished));
  await run('101%', '0%'); if (lenis) lenis.scrollTo(y, { immediate: true, force: true }); else window.scrollTo(0, y); S.p = clamp(y / S.unit, 0, FILM + .6); S.dirty = true; await new Promise(r => setTimeout(r, 260)); await run('0%', '-101%'); box.style.visibility = 'hidden'; jumping = false;
}

/* ---------- the film ---------- */
const parts = { phases: $$('#phases li'), day: $('#day'), week: $('#week'), sName: $('#stageName'), bars: $('.bars'), far: $('.far'), near: $('.near'), flNum: $('#flNum'), flInfo: $('#flInfo') };
const INFO = j => j < 3 ? ['Offices, 620 m² open plan', 'let'] : j < 13 ? ['6 flats, 2 to 4 bedrooms', ['2 left', '1 left', 'all sold', '3 left'][j % 4]] : ['2 penthouses with roof terrace', '1 left'];
function setFloor(j) { S.sel.floor = j; parts.flNum.textContent = j + 1; const [a, b] = INFO(j); parts.flInfo.textContent = `${a}, ${b}.` + (j === FLAT ? ' The show flat is here.' : ''); el.tag.textContent = j + 1; S.dirty = true; }
let lastDay = -1, lastWeek = '', lastStage = '';
function film(p, dt) {
  const { vw, vh, time } = S, st = el.stage.style, P = S.pointer; P.x = damp(P.x, P.tx, 4, dt); P.y = damp(P.y, P.ty, 4, dt);
  const live = !reduced && (p < A1.rear[1] || (p > 12.2 && p < A2.push[0] + .3)) || S.sel.a > .01 && S.sel.a < .99;
  if (!live && !S.dirty && Math.abs(p - S.lastP) < 1e-5) return; S.lastP = p; S.dirty = false;
  renderer.clear();
  /* pictures */
  if (p > 12.2 && p < A2.push[0] + .5) {
    const pick = smooth(seg(p, A2.pick[0], A2.pick[0] + .2)) * (1 - smooth(seg(p, A2.push[0] - .12, A2.push[0] + .1)));
    S.sel.a = damp(S.sel.a, pick * (S.hover >= 0 ? 1 : .62 + .2 * Math.sin(time * 2.4)), 9, dt); const zoom = smooth(seg(p, A2.pick[1] - .45, A2.push[0] + .1));
    tower.update(p, time, dt, vw, vh, zoom, S.sel); tower.render();
  } else S.sel.a = 0;
  let a1 = null; if (p < A1.exit[1] + .02) { a1 = act1.update(p, time, dt, vw, vh, P); renderer.clearDepth(); act1.render(); }
  if (p > A2.push[0] - .02) {
    const asp = vw / vh; const foc = asp > 1.5 ? .5 : null;
    if (p < FIT[0][1]) { const f = seg(p, ...A2.push) * (FRAMES - 1), s = seq.at(f), a = seg(p, A2.push[0], A2.push[0] + .16); if (s) cinema.draw(s.a, s.b, s.mix, { alpha: a, asp, focus: .5 }); if (p > A2.push[1] - .05 && stills[0]) cinema.draw(stills[0], null, 0, { alpha: seg(p, A2.push[1] - .05, A2.push[1] + .12), asp, focus: .5 }); }
    else {
      let k = 0; while (k < FIT.length - 1 && p >= FIT[k + 1][1]) k++; const f = FIT[k], m = seg(p, f[1], f[2]), w = seg(p, ...WALK), s = p > WALK[0] - .02 ? walk.at(w * (STEPS - 1)) : null;
      const from = k ? FIT[k - 1][6] : .5, look = p < WALK[0] - .3 ? lerp(from, f[6], smooth(seg(p, f[1] - .08, f[2] + .12))) : lerp(f[6], walkFocus(w), smooth(seg(p, WALK[0] - .3, WALK[0] + .05)));
      const on = seg(p, WALK[0] - .02, WALK[0] + .06); if (!s || on < 1) cinema.draw(stills[f[0] - 1] || stills[0], stills[f[0]], m, { asp, kind: f[3], focus: foc ?? look }); if (s) cinema.draw(s.a, s.b, s.mix, { alpha: on, asp, focus: foc ?? look });
    }
  }
  /* words and panels */
  if (a1) {
    st.setProperty('--bx', (a1.boxX * vw).toFixed(1) + 'px'); st.setProperty('--by', ((p < .05 ? a1.boxY : S.by0 ?? a1.boxY) * vh).toFixed(1) + 'px'); if (p < .05) { S.by0 = a1.boxY; S.bx0 = a1.boxX; S.bh0 = a1.boxH; }
    st.setProperty('--bx', ((S.bx0 ?? a1.boxX) * vw).toFixed(1) + 'px'); st.setProperty('--bh', ((S.bh0 ?? a1.boxH) * vh).toFixed(1) + 'px'); st.setProperty('--hy', (-p * vh * .94).toFixed(1) + 'px');
    const gy = a1.groundY * vh, vis = p < A1.rear[0] + .42, fade = smooth(seg(p, A1.rear[0] + .05, A1.rear[0] + .34)); el.ground.classList.toggle('gone', !vis || gy > vh * 1.02);
    if (vis) {
      st.setProperty('--gpx', gy.toFixed(1) + 'px'); if (p > A1.land && p < A1.drive[1]) st.setProperty('--gy0', gy.toFixed(1) + 'px'); el.ground.style.opacity = (1 - fade) * .999; // just under 1, so no browser culls the canvas behind it
      const d = seg(p, A1.drive[0] - .15, A1.drive[1] + .05), x = -d * (S.trackW - vw); el.track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`; el.mq.style.transform = `translate3d(${(x * 1.12 + vw * .02 - Math.min(0, 0)).toFixed(1)}px,0,0)`;
      st.setProperty('--gy', (gy / vh * 100).toFixed(2) + '%'); st.setProperty('--sky', smooth(seg(p, A1.land - .3, A1.side[0] + .3)) * (1 - fade)); parts.far.style.transform = `translate3d(${(x * .16).toFixed(1)}px,0,0)`; parts.near.style.transform = `translate3d(${(x * .34).toFixed(1)}px,0,0)`;
      st.setProperty('--dr', smooth(seg(p, A1.land + .15, A1.drive[0] + .9)).toFixed(3)); st.setProperty('--g', smooth(1 - clamp(((S.off.bars + x) / vw - .25) / .6)).toFixed(3));
      st.setProperty('--way', smooth(1 - clamp(((S.off.way + x) / vw + .1) / .85)).toFixed(3));
      for (const c of S.off.counts) { const t = Math.round(c.to * smooth(1 - clamp(((c.x + x) / vw - .15) / .6))); if (t !== c.t) { c.t = t; c.n.textContent = t.toLocaleString('en'); } }
    }
  } else el.ground.classList.add('gone');
  if (p > A1.rear[0] + .42 || p < A1.land - .4) st.setProperty('--sky', 0);
    el.cap.style.opacity = smooth(seg(p, 10.2, 10.5)) * (1 - smooth(seg(p, 11.2, 11.5)));
  const so = smooth(seg(p, 13.0, 13.4)) * (1 - smooth(seg(p, A2.push[0] - .15, A2.push[0] + .12))); el.site.style.opacity = so; el.site.style.visibility = so > .01 ? 'visible' : 'hidden';
  const picking = p > A2.pick[0]; el.site.classList.toggle('pick', picking); el.site.classList.toggle('on', so > .5 && picking);
  if (so > .01) {
    const day = Math.round(1 + 639 * seg(p, 13.4, A2.lights[1])); if (day !== lastDay) { lastDay = day; parts.day.textContent = String(day).padStart(3, '0'); }
    const ph = p < 13.95 ? 0 : p < A2.build[1] ? 1 : p < A2.clad[1] ? 2 : 3; parts.phases.forEach((l, i) => { l.className = i < ph || p > A2.lights[1] - .1 ? 'done' : i === ph ? 'now' : ''; });
    if (picking) { const b = tower.floorBox(S.sel.floor); el.tag.style.opacity = 1; const tx = b.x1 + 58 > S.railX ? Math.max(4, b.x0 - 52) : b.x1 + 12; el.tag.style.transform = `translate3d(${tx.toFixed(1)}px,${(b.y - 14).toFixed(1)}px,0)`; } else el.tag.style.opacity = 0;
  }
  const fo = smooth(seg(p, A2.push[1] - .1, A2.push[1] + .25)) * (1 - smooth(seg(p, FILM - .1, FILM + .35))); el.fit.style.opacity = fo; el.fit.style.visibility = fo > .01 ? 'visible' : 'hidden';
  if (fo > .01) { let w = 1, n = 'Bare shell'; for (let i = 0; i < FIT.length; i++) { const f = FIT[i], pw = i ? FIT[i - 1][4] : 1; if (p >= f[1]) { w = Math.round(lerp(pw, f[4], seg(p, f[1], f[2]))); n = f[5]; } } if (p > WALK[0] + .5) { w = 32; n = 'Keys handed over'; } if (w !== lastWeek) { lastWeek = w; parts.week.textContent = w; el.fit.style.setProperty('--f', (w / 32).toFixed(3)); } if (n !== lastStage) { lastStage = n; parts.sName.textContent = n; } }
}

/* ---------- the sections after the film ---------- */
const sections = [];
const pinned = (id, fn) => { const e = $(id); sections.push({ e, top: 0, h: 0, measure() { const r = e.getBoundingClientRect(); this.top = r.top + scrollY; this.h = r.height; }, run(y, dt) { const a = (y - this.top) / S.vh, len = this.h / S.vh - 1; if (a > -1.2 && a < len + 1.2) fn(a, len, dt); } }); };
const loaderShots = [], ldc = $('#ldc').getContext('2d'); let ldLast = -1;
async function kit() { for (let i = 0; i < 14; i++) { const im = new Image(); im.decoding = 'async'; im.src = base + 'media/kit/ld/' + String(i).padStart(2, '0') + '.webp'; im.onload = () => { loaderShots[i] = im; ldLast = -1; }; } }
const LD = { wf: [.59104, .71894], wr: [.27786, .71894] };
function drawLoader(f) { const k = clamp(Math.round(f), 0, 13); let i = k; while (i >= 0 && !loaderShots[i]) i--; if (i < 0) return; if (i === ldLast) return; ldLast = i; ldc.clearRect(0, 0, 1600, 860); ldc.drawImage(loaderShots[i], 0, 0, 1600, 860); }
const rig = $('.rig'), wh = $$('.whl'), plantPin = $('#plant .pin'), scene = $('.scene'), line2 = $('.scene .disp span + span');
function placeWheels() { wh[0].style.left = LD.wr[0] * 100 + '%'; wh[0].style.top = LD.wr[1] * 100 + '%'; wh[1].style.left = LD.wf[0] * 100 + '%'; wh[1].style.top = LD.wf[1] * 100 + '%'; } placeWheels();
pinned('#plant', (a, len) => {
  const st = plantPin.style, vw = S.vw, W = S.rigW, tall = vw / S.vh < .8, w = W / vw;
  const drive = smooth(seg(a, .0, .75)), settle = smoother(seg(a, .72, 1.55)), lift = smooth(seg(a, 1.45, 2.35));
  const x1 = tall ? -.36 : 1 - w * .985 - .005, sc = lerp(tall ? 1.12 : 1.42, 1, settle), xs = lerp(-w * 1.35, tall ? -.28 : 1.02 - w, drive), x = lerp(xs, x1, settle);
  rig.style.transform = `translate3d(${(x * vw).toFixed(1)}px,0,0) scale(${sc.toFixed(4)})`; rig.style.setProperty('--rot', ((x * vw) / (W * .0798 * sc) * 57.3).toFixed(1) + 'deg');
  // the orange band follows the machine in, then narrows to a stripe behind it
  const lead = (x + w * .62) * 100, cx = (x1 + w * (tall ? .40 : .455)) * 100, slant = lerp(0, 5.5, settle), half = lerp(120, tall ? 17 : 8.4, settle);
  const b0 = lerp(-9, cx - half + slant, settle), b1 = lerp(lead + 14, cx + half + slant, settle); const s0 = lerp(0, -slant * 2, settle); st.setProperty('--b0', b0 + '%'); st.setProperty('--b1', b1 + '%'); st.setProperty('--b2', b0 + s0 + '%'); st.setProperty('--b3', b1 + s0 + '%'); st.setProperty('--bt', (S.stack ? S.bt * smoother(seg(a, 1.57, 1.95)) : 0) + '%'); st.setProperty('--st', smooth(seg(a, 1.2, 1.5)));
  if (a > .74 && a < 1.56) { scene.style.clipPath = `polygon(-10% 0, ${b0 + 3}% 0, ${b0 + s0 + 3}% 100%, -10% 100%${settle > .0 ? `, -10% 0, 110% 0, ${b1 - 3}% 0, ${b1 + s0 - 3}% 100%, 110% 100%, 110% 0` : ''})`; } else scene.style.clipPath = a >= 1.56 ? 'none' : 'inset(0 100% 0 0)';
  drawLoader(lift * 13); st.setProperty('--so', smooth(seg(a, 2.3, 2.6))); line2.style.fontStretch = lerp(62, tall ? 80 : 77, lift).toFixed(1) + '%';
  rig.style.visibility = a > -.02 ? 'visible' : 'hidden';
});
const fleet = $('#fleet'), numbers = $('#numbers');
pinned('#fleet', a => { fleet.style.setProperty('--rr', (a * 9 - 5).toFixed(1) + 'deg'); });
pinned('#numbers', a => { numbers.style.setProperty('--py', clamp(38 + a * 26, 0, 100).toFixed(1) + '%'); });
const row = $('.row'), servicesE = $('#services'), contactE = $('#contact'), hookbar = $('#hookbar');
pinned('#services', (a, len) => {
  const n = 3, t = clamp(a / len) * n * 1.0, hold = q => { const i = Math.floor(q), f = q - i; return i + smoother(clamp((f - .34) / .60)); }, x = Math.min(n, hold(Math.min(t * 1.09, n))); S.panel = x;
  row.style.transform = `translate3d(${(-x * S.vw).toFixed(1)}px,0,0)`; const st = servicesE.style; st.setProperty('--im', (-11 + 11 * clamp(1 - a * .6)).toFixed(2) + '%'); st.setProperty('--ix', (-10 * clamp(3 - x)).toFixed(2) + '%');
  drawings.steel && drawings.steel(clamp((x - .28) / .72 + clamp(x - 1) * .8)); drawings.bridge && drawings.bridge(clamp((x - 1.15) / .85), clamp((a / len * 1.09 * 3 - 1.86) / .86), S);
});
pinned('#contact', (a, len, dt) => { const k = easeOut(seg(a, -.75, .0)); contactE.style.setProperty('--hk', ((k - 1) * 78).toFixed(2) + 'vh'); const v = (S.vel || 0); S.hs = damp(S.hs || 0, clamp(v * .9, -4, 4), 3, dt); S.sw = reduced ? 0 : Math.max(damp(S.sw || 0, 0, .55, dt), Math.min(1, Math.abs(v) * .8)); contactE.style.setProperty('--hr', (S.hs + Math.sin(S.time * 1.7) * 1.5 * S.sw).toFixed(2) + 'deg'); }); // the load swings when it arrives, then hangs still

/* ---------- navigation tone ---------- */
let tone = '';
function setTone() {
  const y = S.y + 40, f = S.p; let t = 'light'; const g = id => { const s = sections.find(q => q.e.id === id); return s ? s.top : 1e9; };
  if (y >= g('contact')) t = 'orange'; else if (y >= g('services')) t = S.panel > .55 && S.panel < 1.55 || S.panel > 2.55 ? 'dark' : S.panel <= .55 ? 'orange' : 'light'; else if (y >= g('numbers')) t = 'dark'; else if (y >= g('plant') + S.vh * (compact.matches ? .98 : 1.22)) t = 'light'; else if (y >= g('plant') + S.vh * .25) t = 'orange'; else if (S.flat ? S.y > S.vh * .96 : f > A1.enter[0] + .22) t = 'dark';
  if (t !== tone) { tone = t; root.dataset.tone = t; }
  const h = S.flat ? S.y < S.vh * .6 : f < .62, g2 = S.flat ? !h : f > 1.7; if (h !== S.hero) { S.hero = h; root.classList.toggle('hero', h); } if (g2 !== S.past) { S.past = g2; root.classList.toggle('past', g2); }
}

/* ---------- main loop ---------- */
let last = performance.now(), slow = 0, fast = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(.05, raw); S.time += dt; if (lenis) lenis.raf(now);
  const y = window.scrollY; S.vel = damp(S.vel || 0, (y - S.y) / Math.max(1, S.vh) / Math.max(dt, .001), 8, dt); S.y = y; const target = clamp(y / S.unit, 0, FILM + .6);
  S.p = Math.abs(target - S.p) > 3 || reduced ? target : damp(S.p, target, lenis ? 22 : 11, dt); if (Math.abs(target - S.p) < .0004) S.p = target;
  if (S.ready && !S.hold && y < FILM * S.unit + S.vh * 1.1) film(S.p, dt);
  for (const s of sections) s.run(y, dt); setTone();
  const past = y > sections[0].top + S.vh * .74 && !S.flat; if (past !== S.offStage) { S.offStage = past; S.dirty = true; el.stage.classList.toggle('off', past); } // the film rests once the page has covered it, however the reader got there
  if (y !== S.barY) { S.barY = y; hookbar.style.setProperty('--sp', clamp(y / Math.max(1, S.maxY)).toFixed(4)); }
  // drop the drawing resolution a little if this device cannot keep up
  if (S.ready && !document.hidden && y < FILM * S.unit && raw < .5) { if (raw > .030) slow++; else fast++; if (slow + fast > 90) { if (slow > 55 && S.q > .55) { S.q *= .82; size(); film(S.p, dt); } slow = fast = 0; } }
}

/* ---------- input ---------- */
addEventListener('resize', () => {
  const w = root.clientWidth; if (w === S.vw && matchMedia('(pointer: coarse)').matches) return; // a phone's address bar sliding away is not a resize
  const y = scrollY, inFilm = !S.flat && y < FILM * S.unit, at = inFilm ? y / S.unit : sections.filter(s => s.top <= y + 2).pop() || sections[0], frac = inFilm ? 0 : (y - at.top) / at.h;
  S.by0 = S.bx0 = S.bh0 = undefined; if (act1 && S.p >= .05) { const a = act1.update(0, 0, .016, w, Math.round(el.stage.getBoundingClientRect().height), null); S.by0 = a.boxY; S.bx0 = a.boxX; S.bh0 = a.boxH; }
  size(); const to = Math.round(inFilm ? at * S.unit : at.top + frac * at.h); if (Math.abs(to - scrollY) > 2) { if (lenis) { lenis.resize(); lenis.scrollTo(to, { immediate: true, force: true }); } else window.scrollTo(0, to); } // stay on the same scene
});
new ResizeObserver(() => { sections.forEach(s => s.measure()); S.maxY = root.scrollHeight - innerHeight; }).observe(document.body);
addEventListener('pointermove', e => { S.pointer.tx = e.clientX / S.vw * 2 - 1; S.pointer.ty = e.clientY / S.vh * 2 - 1; if (el.site.classList.contains('on') && e.pointerType !== 'touch') { const j = e.target.closest && e.target.closest('.st-r,.st-l,#nav') ? -1 : tower.floorAt(e.clientX, e.clientY); if (j !== S.hover) { S.hover = j; document.body.style.cursor = j >= 0 ? 'pointer' : ''; if (j >= 0) setFloor(j); } } else if (S.hover >= 0) { S.hover = -1; document.body.style.cursor = ''; } }, { passive: true });
const enter = () => { if (S.flat) return; setFloor(FLAT); goTo(24.58 * S.unit, 4.8); document.body.style.cursor = ''; };
el.stage.addEventListener('click', e => { if (!el.site.classList.contains('on') || e.target.closest('button,a')) return; const j = tower.floorAt(e.clientX, e.clientY); if (j < 0) return; if (matchMedia('(pointer: coarse)').matches && j !== S.sel.floor) setFloor(j); else enter(); });
$('#enter').addEventListener('click', enter); $('#flUp').addEventListener('click', () => setFloor(Math.min(14, S.sel.floor + 1))); $('#flDown').addEventListener('click', () => setFloor(Math.max(0, S.sel.floor - 1))); setFloor(FLAT);
const menu = $('#menu'), burger = $('.burger'); const toggleMenu = o => { menu.hidden = !o; burger.setAttribute('aria-expanded', o); burger.setAttribute('aria-label', o ? 'Close the menu' : 'Open the menu'); if (lenis) o ? lenis.stop() : lenis.start(); }; burger.addEventListener('click', () => toggleMenu(menu.hidden));
document.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (!a || a.id) return; e.preventDefault(); toggleMenu(false); const id = a.getAttribute('href').slice(1);
  if (a.dataset.film) goTo(S.flat ? (id === 'company' ? el.ground : el.site).getBoundingClientRect().top + scrollY : +a.dataset.film * S.unit, 2.6); else if (id === 'top') goTo(0, 2.2); else { const s = sections.find(q => q.e.id === id); if (!s) return; s.measure(); let y = s.top; if (a.dataset.panel) y += (+a.dataset.panel / 3.27 + .03) * (s.h - S.vh); goTo(y + 2, 2.4); } });
addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) toggleMenu(false); if (el.site.classList.contains('on') && e.shiftKey) { if (e.key === 'ArrowUp') { setFloor(Math.min(14, S.sel.floor + 1)); e.preventDefault(); } if (e.key === 'ArrowDown') { setFloor(Math.max(0, S.sel.floor - 1)); e.preventDefault(); } } });

/* ---------- count-ups outside the film ---------- */
const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; io.unobserve(e.target); if (reduced) return; const n = e.target, to = +n.dataset.count, t0 = performance.now(), d = 1300; const f = t => { const k = clamp((t - t0) / d); n.textContent = Math.round(to * easeOut(k)).toLocaleString('en'); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }), { threshold: .4 }); $$('#fleet [data-count], #numbers [data-count]').forEach(n => io.observe(n));

/* ---------- contact and quote ---------- */
const C = window.SITE || {}, live = C.sample !== true, wa = 'https://wa.me/' + C.whatsapp; const put = (id, t, h) => { const n = $(id); n.textContent = t; if (h && live) n.href = h; else n.removeAttribute('href'); }; put('#cTel', C.phone, 'tel:' + (C.phone || '').replace(/\s/g, '')); put('#cWa', C.phone, wa); put('#cMail', C.email, 'mailto:' + C.email); put('#cAddr', C.address); $('#cWa').target = '_blank'; $('#cWa').rel = 'noopener';
if (!live) { $('#qWa').hidden = $('#qMail').hidden = true; $('#qCopy').classList.remove('alt'); $('#qNote').textContent = 'This is a sample website, so nothing is sent. You can copy your request below.'; }
const Q = $('#quote'), q1 = $('.q1'), q2 = $('.q2'); const openQ = () => { toggleMenu(false); q1.hidden = false; q2.hidden = true; Q.showModal(); if (lenis) lenis.stop(); }; $$('[data-quote]').forEach(b => b.addEventListener('click', openQ)); $('#qX').addEventListener('click', () => Q.close()); Q.addEventListener('close', () => { if (lenis) lenis.start(); }); Q.addEventListener('click', e => { if (e.target === Q) Q.close(); });
$('#qForm').addEventListener('submit', e => { e.preventDefault(); const v = i => $('#' + i).value.trim(), err = $('#qErr'); if (!v('qName') || !v('qPhone')) { err.textContent = !v('qName') ? 'Add your name so we know who to ask for.' : 'Add a phone number or email so we can answer.'; $(!v('qName') ? '#qName' : '#qPhone').focus(); return; } err.textContent = '';
  const kind = $('input[name=kind]:checked').value, msg = ['Quote request', '', 'Name: ' + v('qName'), 'Reach me on: ' + v('qPhone'), 'Work: ' + kind, v('qWhere') && 'Site: ' + v('qWhere'), v('qMsg') && 'Details: ' + v('qMsg')].filter(x => x !== '' || true).filter(x => x !== false && x !== undefined && x !== '' || x === '').join('\n').replace(/\n{3,}/g, '\n\n').trim();
  $('#qOut').textContent = msg; if (live) { $('#qWa').href = wa + '?text=' + encodeURIComponent(msg); $('#qMail').href = `mailto:${C.email}?subject=${encodeURIComponent('Quote request: ' + kind)}&body=${encodeURIComponent(msg)}`; } q1.hidden = true; q2.hidden = false; });
$('#qBack').addEventListener('click', () => { q1.hidden = false; q2.hidden = true; }); $('#qCopy').addEventListener('click', async () => { const b = $('#qCopy'); try { await navigator.clipboard.writeText($('#qOut').textContent); b.textContent = 'Copied'; } catch { const r = document.createRange(); r.selectNodeContents($('#qOut')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = 'Selected, press copy'; } setTimeout(() => { b.textContent = 'Copy text'; }, 2200); });

/* ---------- for checking single frames ---------- */
window.__film = { S, go(p) { S.hold = true; S.p = p; S.y = p * S.unit; if (lenis) lenis.scrollTo(S.y, { immediate: true, force: true }); else window.scrollTo(0, S.y); for (let i = 0; i < 3; i++) { S.dirty = true; film(p, .05); } }, seq: () => seq, walk: () => walk, stills: () => stills, FILM, act: () => act1 };
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
size(); requestAnimationFrame(loop); boot();
