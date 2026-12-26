// Section drawings, small generated graphics and the moving parts of the services pictures.
import { $, clamp, lerp, smooth } from './lib.js?v=48f1c08';
import { STEEL, CIVIL } from './moves.js?v=48f1c08';
const NS = 'http://www.w3.org/2000/svg';
const node = (t, a, p) => { const n = document.createElementNS(NS, t); for (const k in a) n.setAttribute(k, a[k]); p && p.append(n); return n; };
const path = (d, p, c) => node('path', { d, pathLength: 1, ...(c ? { class: c } : {}) }, p);
const text = (x, y, s, p, a = {}) => { const n = node('text', { x, y, ...a }, p); n.textContent = s; return n; };

export function drawings() {
  /* measurements on the two cut pieces, in the picture's own perspective */
  const dm = $('.dm'); path('M176.5 45.0L176.6 35.1L231.3 37.9L231.2 47.8', dm, 'o'); text(203.9, 28.5, '300', dm, { 'text-anchor': 'middle' }); path('M457.6 12.1L447.6 14.1L448.8 139.1L458.9 137.4', dm, 'o'); text(438.6, 82.6, '453', dm, { 'text-anchor': 'end' });
  /* marquee */
  const mk = '<svg aria-hidden="true"><use href="#mark"/></svg>'; $('.marquee div').innerHTML = ['Steel frames', '<s>Concrete</s>', 'Civil works', '<s>Fit-out</s>'].join(mk) + mk;
  $('.hero-word em').innerHTML = [...'Construction Group'].map(c => c === ' ' ? '<s>&nbsp;</s>' : `<s>${c}</s>`).join('');
  $('.ld-load span') && ($('.ld-load span').innerHTML = [...'Construction Group'].map(c => c === ' ' ? '<i>&nbsp;</i>' : `<i style="font-style:normal">${c}</i>`).join(''));
  $('.bars').innerHTML = [900, 1250, 1600, 1900, 2400, 2100, 2900, 3600, 4100, 5200, 6100, 7400].map(v => `<i style="--h:${(v / 7400).toFixed(3)}"></i>`).join('');
  /* saw edge */
  let sw = ''; for (let i = 0; i < 80; i++) sw += `L${i * 15 + 7.5} 0L${i * 15 + 15} 12`; node('path', { d: 'M0 12' + sw + 'V13H0Z' }, $('.saw'));
  steelSetup(); bridgeSetup(); document.querySelectorAll('.shot .fit').forEach(wait);
}
/* two photographs with moving parts: the beam on its hook, the rising deck segment and the lorry on the bridge. All sizes are pixels of the 2600 x 1210 picture. */
const W = 2600, H = 1210;
const wait = fit => { const i = fit.querySelector('.pl'), on = () => fit.classList.add('on'); i.complete && i.naturalWidth ? on() : i.addEventListener('load', on, { once: true }); }; // the moving parts stay hidden until their picture is there
function steelSetup() {
  const g = $('.p2 .beam'), B = STEEL.box; g.style.cssText = `left:${B[0] / W * 100}%;width:${B[2] / W * 100}%`;
  drawings.steel = t => { const k = 1 - Math.pow(1 - clamp(t), 2.2) * (1 + 1.2 * clamp(t)); g.style.setProperty('--by', (-(1 - k) * STEEL.travel / B[3] * 100).toFixed(3) + '%'); };
  drawings.steel(0);
}
function bridgeSetup() {
  const c = $('.p3 .mv'), g = c.getContext('2d'), I = {}, ox = 448, oy = 492; let last = '', at = [0, 0], asked = false;
  const need = ['cable', 'load', 'lorry'];
  drawings.fetch = base => { if (asked) return; asked = true; need.forEach(n => { const i = new Image(); i.decoding = 'async'; i.onload = () => { I[n] = i; last = ''; draw(...at); }; i.src = base + 'media/serv/' + n + '.webp?v=48f1c08'; }); };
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
