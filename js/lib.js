// Small maths helpers shared by every scene.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const map = (v, a, b, c = 0, d = 1) => lerp(c, d, clamp((v - a) / (b - a)));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const smoother = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
export const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
export const easeIn = t => Math.pow(clamp(t), 3);
export const seg = (v, a, b) => clamp((v - a) / (b - a));
export const damp = (cur, target, lambda, dt) => lerp(cur, target, 1 - Math.exp(-lambda * dt));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
// Piecewise interpolation through [position, value] stops, eased between stops.
export function track(stops, ease = smooth) {
  return p => {
    if (p <= stops[0][0]) return stops[0][1];
    for (let i = 1; i < stops.length; i++) {
      if (p <= stops[i][0]) {
        const [a, va] = stops[i - 1], [b, vb] = stops[i];
        const t = (stops[i][2] || ease)((p - a) / (b - a || 1));
        return Array.isArray(va) ? va.map((x, k) => lerp(x, vb[k], t)) : lerp(va, vb, t);
      }
    }
    return stops[stops.length - 1][1];
  };
}
export const linear = t => clamp(t);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// The style sheet counts the scrollbar in the window's width and clientWidth does not. So that both always
// choose the same layout, the scripts ask the same question as the style sheet. `.matches` keeps itself up to date.
export const squarish = matchMedia('(max-aspect-ratio: 5/4)'), compact = matchMedia('(max-width: 1080px)');
