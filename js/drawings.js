// Section drawings, small generated graphics and the moving parts of the services pictures.
import { $, clamp, lerp, smooth } from './lib.js?v=0d34312';
import { STEEL, CIVIL } from './moves.js?v=0d34312';
const NS = 'http://www.w3.org/2000/svg';
const node = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); p && p.append(n); return n; };
const path = (d, p, c) => node('path', { d, pathLength: 1, ...(c ? { class: c } : {}) }, p);
const text = (x, y, s, p, a = {}) => { const n = node('text', { x, y, ...a }, p); n.textContent = s; return n; };

export function drawings() {
  /* pole ceiling and steel beam */
  const d1 = $('.d1'), d2 = $('.d2');
  path('M8 40H292V78H8Z', d1); path('M8 52H292', d1); for (let i = 0; i < 7; i++) { const x = 28 + i * 41; node('circle', { cx: x, cy: 97, r: 19, pathLength: 1 }, d1); node('circle', { cx: x + 1, cy: 96, r: 11, pathLength: 1 }, d1); node('circle', { cx: x + 2, cy: 95, r: 4, pathLength: 1, class: 'o' }, d1); }
  path('M0 124H300V136H0ZM22 136V232M278 136V232', d1); path('M69 150V166M110 150V166M69 158H110', d1, 'o'); text(66, 184, '300', d1); path('M8 22H292M8 16V28M292 16V28', d1, 'o');
  path('M420 34H560V48H504Q498 48 498 54V196Q498 202 504 202H560V216H420V202H476Q482 202 482 196V54Q482 48 476 48H420Z', d2); path('M590 34V216M584 34H596M584 216H596', d2, 'o'); text(600, 130, '453', d2); path('M420 236H560M420 230V242M560 230V242', d2, 'o'); text(476, 230, '190', d2); path('M482 118H440M498 118H520', d2, 'o'); text(446, 112, '8.5', d2);
  /* marquee */
  const mk = '<svg aria-hidden="true"><use href="#mark"/></svg>'; $('.marquee div').innerHTML = ['Steel frames', '<s>Concrete</s>', 'Civil works', '<s>Fit-out</s>'].join(mk) + mk;
  $('.hero-word em').innerHTML = [...'Construction Group'].map(c => c === ' ' ? '<s>&nbsp;</s>' : `<s>${c}</s>`).join('');
  $('.ld-load span') && ($('.ld-load span').innerHTML = [...'Construction Group'].map(c => c === ' ' ? '<i>&nbsp;</i>' : `<i style="font-style:normal">${c}</i>`).join(''));
  $('.bars').innerHTML = [900, 1250, 1600, 1900, 2400, 2100, 2900, 3600, 4100, 5200, 6100, 7400].map(v => `<i style="--h:${(v / 7400).toFixed(3)}"></i>`).join('');
  /* saw edge */
  let sw = ''; for (let i = 0; i < 80; i++) sw += `L${i * 15 + 7.5} 0L${i * 15 + 15} 12`; node('path', { d: 'M0 12' + sw + 'V13H0Z' }, $('.saw'));
  steelSetup(); bridgeSetup();
}
/* two photographs with moving parts: the beam on its hook, the rising deck segment and the lorry on the bridge. All sizes are pixels of the 2600 x 1210 picture. */
const W = 2600, H = 1210;
function steelSetup() {
  const g = $('.p2 .beam'), B = STEEL.box; g.style.cssText = `left:${B[0] / W * 100}%;width:${B[2] / W * 100}%`;
  drawings.steel = t => { const k = 1 - Math.pow(1 - clamp(t), 2.2) * (1 + 1.2 * clamp(t)); g.style.setProperty('--by', (-(1 - k) * STEEL.travel / B[3] * 100).toFixed(3) + '%'); };
  drawings.steel(0);
}
function bridgeSetup() {
  const c = $('.p3 .mv'), g = c.getContext('2d'), I = {}, ox = 448, oy = 492; let last = '', at = [0, 0];
  const need = ['cable', 'load', 'lorry'];
  drawings.fetch = base => need.forEach(n => { const i = new Image(); i.decoding = 'async'; i.onload = () => { I[n] = i; last = ''; draw(...at); }; i.src = base + 'media/serv/' + n + '.webp?v=0d34312'; });
  function draw(h, u) {
    at = [h, u]; const key = h.toFixed(4) + '|' + u.toFixed(4); if (key === last || !need.every(n => I[n])) return; last = key;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.translate(-ox, -oy);
    const T = CIVIL.truck, q = u * (T.length - 1), i = Math.min(T.length - 2, Math.floor(q)), f = q - i, k = Math.round(q), t = T[k];
    if (u > .002) { const x = lerp(T[i][6], T[i + 1][6], f), y = lerp(T[i][7], T[i + 1][7], f), z = t[8] / lerp(T[i][8], T[i + 1][8], f); g.save(); g.globalAlpha = clamp(u * 24); g.translate(x, y); g.scale(z, z); g.drawImage(I.lorry, t[0], t[1], t[4], t[5], t[2] - t[6], t[3] - t[7], t[4], t[5]); g.restore(); }
    const L = CIVIL.load, n = L.length - 1, m = Math.round(h * n), l = L[m], y0 = L[0][4], y1 = L[n][4], dy = lerp(y0, y1, h) - l[4], C = CIVIL.cable, [cw, ch] = CIVIL.cell;
    for (const [bx, b0, b1] of CIVIL.bundle) { const yb = lerp(b0, b1, h); if (yb <= C[1]) continue; g.save(); g.beginPath(); g.rect(bx - 16, C[1], 32, yb - C[1]); g.clip(); g.drawImage(I.cable, C[0], C[1]); g.restore(); }
    g.drawImage(I.load, (m % 3) * cw, Math.floor(m / 3) * ch, l[2], l[3], l[0], l[1] + dy, l[2], l[3]);
  }
  drawings.bridge = (t, l) => { const k = clamp(t); draw(.03 + .97 * (k * k * (3 - 2 * k)), smooth(clamp(l))); };
}
