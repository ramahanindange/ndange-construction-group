// Line drawings and small generated graphics: section details, skyline, blueprint crane, bridge.
import { $, clamp, lerp, smooth, smoother, seg } from './lib.js?v=f6d60ab';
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
/* blueprint crane lowering a beam onto a frame */
let ST = null;
function steelSetup() {
  const g = $('.bp .tower'), h = $('.bp .hang'), lat = (x0, y0, x1, y1, w, n, vert) => { let d = vert ? `M${x0} ${y0}V${y1}M${x0 + w} ${y0}V${y1}` : `M${x0} ${y0}H${x1}M${x0} ${y0 + w}H${x1}`; for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; d += vert ? `M${x0 + (i % 2 ? w : 0)} ${lerp(y0, y1, a)}L${x0 + (i % 2 ? 0 : w)} ${lerp(y0, y1, b)}M${x0} ${lerp(y0, y1, b)}H${x0 + w}` : `M${lerp(x0, x1, a)} ${y0 + (i % 2 ? 0 : w)}L${lerp(x0, x1, b)} ${y0 + (i % 2 ? w : 0)}`; } return d; };
  const L = []; const add = (d, c, p = g) => { const e = path(d, p, c); L.push(e); return e; };
  add(lat(150, 150, 150, 900, 44, 17, true)); add(lat(190, 118, 860, 118, 32, 24, false)); add('M20 122H150M20 146H150M150 118H194V150H150Z'); node('rect', { x: 18, y: 108, width: 44, height: 62, class: 's' }, g); add('M156 118L172 34L188 118M160 96H184M164 74H180M168 54H176'); add('M172 36L40 118M172 36L470 118M172 36L740 118', 'w');
  add('M330 900V560M334 900V560M330 560H806M330 572H806M802 900V560M806 900V560M330 730H806M330 742H806M566 900V572M570 900V572', 'w'); L.forEach(e => { e.style.strokeDasharray = 1; });
  const b = node('g', {}, h); node('path', { d: 'M430 0H706V12H430ZM430 44H706V56H430ZM430 12V44M706 12V44M476 12V44M660 12V44' }, b); node('path', { d: 'M568 -86L450 0M568 -86L686 0', class: 'w' }, b); node('path', { d: 'M560 -104H576V-86H560Z' }, b); const dim = node('g', {}, b); node('path', { d: 'M430 84H706M430 76V92M706 76V92', class: 'w' }, dim); text(532, 112, '9,000 mm', dim); const rope = node('path', { d: 'M568 150V200', class: 'w' }, h);
  ST = { L, b, rope, dim }; drawings.steel = t => { const k = smooth(clamp(t * 1.25)); ST.L.forEach((e, i) => { e.style.strokeDashoffset = 1 - clamp(k * 1.7 - i * .1); }); const y = lerp(268, 502, smoother(clamp((t - .45) / .5))); ST.b.setAttribute('transform', `translate(0 ${y})`); ST.rope.setAttribute('d', `M568 150V${y - 104}`); $('.bp .hang').style.opacity = clamp((t - .3) * 6); ST.dim.style.opacity = 1 - clamp((t - .72) / .12); }; // the measure is read off before the beam lands
}
/* bridge: piers rise, deck segments slide in, the lorry crosses */
const LOR = $('.lorry');
function bridgeSetup() {
  const v = $('.br'), P = [], D = []; node('path', { d: 'M0 520Q50 508 100 520T200 520T300 520T400 520T500 520T600 520T700 520T800 520T900 520T1000 520T1100 520T1200 520V640H0Z', class: 'sea' }, v);
  const piers = [150, 390, 630, 870, 1090]; const back = node('g', {}, v); piers.forEach(x => { const g = node('g', {}, back); node('path', { d: `M${x - 22} 640V300L${x - 44} 262H${x + 44}L${x + 22} 300V640Z`, class: 'f' }, g); node('path', { d: `M${x} 300V640`, }, g); P.push(g); });
  const deck = node('g', {}, v); for (let i = 0; i < 12; i++) { const g = node('g', {}, deck), x = i * 104 - 24; node('path', { d: `M${x} 222H${x + 104}V240L${x + 88} 262H${x + 16}L${x} 240Z`, class: 'f' }, g); node('path', { d: `M${x} 222V196M${x + 52} 222V196M${x} 196H${x + 104}M${x + 16} 240H${x + 88}` }, g); if (i === 6) node('rect', { x: x + 30, y: 229, width: 44, height: 7, class: 'o' }, g); D.push(g); }
  drawings.bridge = (t, l, S) => { P.forEach((g, i) => g.setAttribute('transform', `translate(0 ${(1 - smoother(clamp(t * 2.2 - i * .16))) * 420})`)); D.forEach((g, i) => { const k = smoother(clamp((t - .34) * 2.6 - i * .085)); g.setAttribute('transform', `translate(${(1 - k) * -160} ${(1 - k) * -330}) rotate(${(1 - k) * -9} ${i * 104} 222)`); g.style.opacity = clamp(k * 3); });
    const b = v.getBoundingClientRect(), P0 = v.parentNode.getBoundingClientRect(), y = P0.bottom - (b.top + (222 - 150) * b.height / 420); const st = LOR.style; st.setProperty('--ly', (-y + 1).toFixed(1) + 'px'); st.setProperty('--lx', lerp(-S.vw * .42, S.vw * .52, smooth(l)).toFixed(1) + 'px'); };
}
