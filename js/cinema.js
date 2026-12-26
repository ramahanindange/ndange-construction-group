// Full-frame pictures: the flight into the tower (image sequence) and the fit-out stills, blended on the GPU.
import * as T from '../vendor/three.bundle.js';
import { clamp, lerp } from './lib.js?v=02e023d';
const VS = 'varying vec2 s; void main(){ s=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const FS = `precision highp float; varying vec2 s; uniform sampler2D a,b; uniform float uMix,uAlpha,uKind,uFocus,uZoom,uAsp,uDim; uniform vec2 uHas;
  float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
  void main(){ vec2 v=vec2(s.x,1.-s.y); float ia=16./9.; vec2 k=uAsp>ia?vec2(1.,ia/uAsp):vec2(uAsp/ia,1.); k/=uZoom; vec2 c=vec2(clamp(uFocus,k.x*.5,1.-k.x*.5),.5); vec2 u=c+(v-.5)*k;
    vec3 A=texture2D(a,u).rgb,B=texture2D(b,u).rgb; float m=uMix;
    if(uKind>.5){ float g; float w=.16;
      if(uKind<1.5) g=1.-u.x+ (n(u*vec2(9.,5.))-.5)*.25;                       // work moves in from the far right wall
      else if(uKind<2.5) g=.08+u.x*.66+(n(vec2(u.x*2.5,u.y*30.))-.5)*.34+(n(u*vec2(5.,9.))-.5)*.22;  // long brush strokes
      else if(uKind<3.5) g=clamp((u.y-.50)/.50,0.,1.)*.9+(n(vec2(u.x*42.,2.))-.5)*.16;  // boards laid from the far end
      else g=1.-u.x*.9+(n(u*6.)-.5)*.12;
      m=smoothstep(0.,1.,clamp((uMix*(1.+w)-g*1.0)/w,0.,1.)); m=mix(m,uMix,smoothstep(.86,1.,uMix)); }
    if(uHas.y<.5) m=0.; if(uHas.x<.5) m=1.; vec3 o=mix(A,B,m)*uDim; gl_FragColor=vec4(o,1.)*uAlpha; }`;
export function createCinema(renderer) {
  const U = { a: { value: null }, b: { value: null }, uMix: { value: 0 }, uAlpha: { value: 1 }, uKind: { value: 0 }, uFocus: { value: .5 }, uZoom: { value: 1 }, uAsp: { value: 1.78 }, uDim: { value: 1 }, uHas: { value: new T.Vector2(1, 1) } };
  const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: U, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }));
  m.frustumCulled = false; const sc = new T.Scene(); sc.add(m); const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  return { draw(a, b, mix, { alpha = 1, kind = 0, focus = .5, zoom = 1, asp = 1.78, dim = 1 } = {}) { if (!a && !b) return false; U.a.value = a || b; U.b.value = b || a; U.uHas.value.set(a ? 1 : 0, b ? 1 : 0); U.uMix.value = mix; U.uAlpha.value = alpha; U.uKind.value = kind; U.uFocus.value = focus; U.uZoom.value = zoom; U.uAsp.value = asp; U.uDim.value = dim; renderer.render(sc, cam); return true; } };
}
// Image sequence: files stay compressed in memory, only frames near the playhead are decoded.
export class Sequence {
  constructor(renderer, urls, keep = 9, hold = .22) { this.r = renderer; this.hold = hold; this.urls = urls; this.blobs = new Array(urls.length); this.bmp = new Map(); this.busy = new Set(); this.keep = keep; this.tex = [this.mk(), this.mk()]; this.on = [-1, -1]; this.loaded = 0; }
  mk() { const t = new T.Texture(); t.colorSpace = T.NoColorSpace; t.flipY = false; t.generateMipmaps = false; t.minFilter = T.LinearFilter; t.magFilter = T.LinearFilter; return t; }
  async load(onEach) { let i = 0; const go = async () => { while (i < this.urls.length) { const k = i++; try { const r = await fetch(this.urls[k]); if (r.ok) this.blobs[k] = await r.blob(); } catch (e) { /* a missing frame is skipped */ } this.loaded++; onEach && onEach(); } }; await Promise.all([go(), go(), go(), go()]); }
  want(c) { c = Math.round(c); for (let d = 0; d <= this.keep; d++) for (const k of d ? [c + d, c - d] : [c]) if (k >= 0 && k < this.urls.length && this.blobs[k] && !this.bmp.has(k) && !this.busy.has(k) && this.busy.size < 4) { this.busy.add(k); createImageBitmap(this.blobs[k]).then(b => { this.bmp.set(k, b); if (this.wake) this.wake(); }).catch(() => {}).finally(() => this.busy.delete(k)); }
    for (const [k, b] of this.bmp) if (Math.abs(k - c) > this.keep + 3) { b.close && b.close(); this.bmp.delete(k); } }
  near(i) { if (this.bmp.has(i)) return i; for (let d = 1; d < this.urls.length; d++) { if (this.bmp.has(i - d)) return i - d; if (this.bmp.has(i + d)) return i + d; } return -1; }
  put(slot, i) { if (i < 0) return null; if (this.on[slot] !== i) { const o = this.on.indexOf(i); if (o >= 0) return this.tex[o]; const b = this.bmp.get(i), t = this.tex[slot]; if (t.image && (t.image.width !== b.width)) t.dispose(); t.image = b; t.needsUpdate = true; this.on[slot] = i; } return this.tex[slot]; }
  at(f) { const n = this.urls.length - 1, i = clamp(Math.floor(f), 0, n), j = Math.min(n, i + 1), t = f - i; this.want(f); const a = this.near(i), b = this.near(j); if (a < 0) return null; const sa = i % 2, A = this.put(sa, a), B = this.put(1 - sa, b < 0 ? a : b); return { a: A, b: B, mix: clamp((t - this.hold) / (1 - 2 * this.hold)) }; }
}
