// Act two: the tower. Six renders of one street are composited live, so floors, facade and lights follow the scroll.
import * as T from '../vendor/three.bundle.js';
import { clamp, lerp, smooth, smoother, seg, track, linear, squarish } from './lib.js?v=5ee3446';

export const A2 = { arrive: 12.3, build: [13.45, 16.4], clad: [16.55, 18.15], lights: [18.0, 18.9], pick: [18.75, 20.35], push: [20.35, 23.5] };
// Where things sit in the renders (fractions of the frame, from the 3D scene).
const G = { x0: .35679, x1: .64597, y0: .78598, y15: .09069, horizon: .852, podium: .77194, ground: .905 };
const CAM = { x: -6, y: 3.1, z: 92, t: Math.tan(42.6 * Math.PI / 360), sx: .08183 / (16 / 9), sy: .352 };
export const FLOORS = 15;

const VS = 'varying vec2 s; void main(){ s=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';
const COMMON = `precision highp float; varying vec2 s; uniform vec2 uRes; uniform vec4 uRect; uniform float uDay,uBlue,uTime,uCloud,uBlow;
  float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
  vec2 imgUV(){ vec2 px=vec2(s.x*uRes.x,(1.-s.y)*uRes.y); return (px-uRect.xy)/uRect.zw; }`;
const SKY = COMMON + `
  // three photographed skies (day, sunset, blue hour); each photo ends at the horizon, and clouds drift as time passes
  uniform sampler2D sDay,sDusk,sBlue; uniform vec3 uAsp;
  vec3 sky(sampler2D t,float a,vec2 px,float hy,float sp){ float H=max(hy,uRes.x*1.45/a); vec2 q=vec2(.5+(px.x-uRes.x*.5)/(H*a)+uCloud*sp,1.-(hy-px.y)/H); q.y=clamp(q.y,.002,.998); return texture2D(t,q).rgb; }
  void main(){ vec2 px=vec2(s.x*uRes.x,(1.-s.y)*uRes.y); float hy=uRect.y+${G.horizon.toFixed(3)}*uRect.w;
    vec3 c=vec3(0.); if(uBlue<1.){ if(uDay>0.) c+=sky(sDay,uAsp.x,px,hy,1.)*uDay; if(uDay<1.) c+=sky(sDusk,uAsp.y,px,hy,.7)*(1.-uDay); } if(uBlue>0.) c=mix(c,sky(sBlue,uAsp.z,px,hy,.5),uBlue);
    c=mix(c,vec3(1.),uBlow); c+=(h1(s*uRes+uTime)-.5)/255.; gl_FragColor=vec4(c,1.); }`;
const LAYERS = COMMON + `
  uniform sampler2D t0d,t0k,t1d,t1k,t2k,t3b; uniform float uLevel,uClad,uGround,uLights,uSel,uSelA,uFade;
  const float X0=${G.x0},X1=${G.x1},Y0=${G.y0},Y15=${G.y15},FH=(${G.y0}-${G.y15})/15.;
  vec4 over(vec4 a,vec4 b){ return a+b*(1.-a.a); }
  void main(){ vec2 uv=imgUV(); if(uv.x<0.||uv.x>1.||uv.y<0.) discard; uv.y=min(uv.y,.999);
    vec4 c=mix(texture2D(t0k,uv),texture2D(t0d,uv),uDay);
    float fl=(Y0-uv.y)/FH; float col=floor((uv.x-X0)/(X1-X0)*10.);
    // concrete frame: a storey's columns grow, then its slab lands
    if(uLevel>-2.5){ float f=floor(uLevel),r=fract(uLevel); float line=f+clamp(r*1.75,0.,.86)+step(.62,r)*.16; vec2 q=vec2((uv.x-.30)/.40,uv.y);
      if(q.x>0.&&q.x<1.){ float m=smoothstep(line+.006,line-.006,fl); vec4 k=mix(texture2D(t1k,q),texture2D(t1d,q),uDay); c=mix(c,k,m); } }
    // facade, bay by bay
    float cl=0.; if(uClad>-2.){ float bay=h1(vec2(col,floor(fl)*1.7+3.)); float th=floor(fl)+bay*.95; cl=step(th,uClad)*step(X0-.012,uv.x)*step(uv.x,X1+.012); if(fl<0.) cl=step(-1.0,uClad)*uGround; if(uClad>15.4) cl=1.; cl=max(cl,smoothstep(.15,.0,abs(fl+1.))*0.); vec4 a=texture2D(t2k,uv); c=mix(c,a,cl); }
    if(uLights>0.){ vec4 b=texture2D(t3b,uv); float third=floor((uv.x-X0)/(X1-X0)*30.); float w=h1(vec2(floor(third/3.),floor(fl)+9.)); float m=smoothstep(w*.72,w*.72+.18,uLights); float inT=step(X0,uv.x)*step(uv.x,X1)*step(0.,fl); m=mix(smoothstep(.25,.95,uLights),m,inT); c=mix(c,b,m); }
    // chosen floor
    if(uSelA>0.001){ float d=fl-uSel; float band=step(0.,d)*step(d,1.)*step(X0-.004,uv.x)*step(uv.x,X1+.004); float l=dot(c.rgb,vec3(.3,.59,.11)); vec3 o=vec3(1.,.42,.075); vec3 hi=mix(c.rgb,o*(.42+l*1.9),.94); float rim=band*(smoothstep(.055,.02,d)+smoothstep(.945,.98,d)); c.rgb=mix(c.rgb,hi,band*uSelA); c.rgb=mix(c.rgb,o,clamp(rim,0.,1.)*uSelA*.95); c.rgb*=1.-.22*(1.-band)*uSelA*step(X0,uv.x)*step(uv.x,X1)*step(0.,fl); }
    c.rgb=mix(c.rgb,vec3(1.)*c.a,uBlow); gl_FragColor=c*uFade; }`;

export function createTower(renderer, parts) {
  const quad = new T.PlaneGeometry(2, 2), cam2 = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const U = { uRes: { value: new T.Vector2(1, 1) }, uRect: { value: new T.Vector4(0, 0, 1, 1) }, uDay: { value: 1 }, uBlue: { value: 0 }, uTime: { value: 0 }, uCloud: { value: 0 }, uBlow: { value: 0 } };
  const blank = new T.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1); blank.needsUpdate = true;
  const L = { ...U, uLevel: { value: -3 }, uClad: { value: -3 }, uGround: { value: 0 }, uLights: { value: 0 }, uSel: { value: 6 }, uSelA: { value: 0 }, uFade: { value: 1 } };
  for (const k of ['t0d', 't0k', 't1d', 't1k', 't2k', 't3b']) L[k] = { value: blank };
  const mk = (fs, un, tr) => { const s = new T.Scene(), m = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: un, transparent: tr, depthTest: false, depthWrite: false, blending: tr ? T.CustomBlending : T.NormalBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, premultipliedAlpha: true })); m.frustumCulled = false; s.add(m); return s; };
  const K = { ...U, sDay: { value: blank }, sDusk: { value: blank }, sBlue: { value: blank }, uAsp: { value: new T.Vector3(1.6, 1.6, 1.6) } };
  const sky = mk(SKY, K, false), layers = mk(LAYERS, L, true);
  // The crane stands behind the building, in the same perspective as the renders.
  const cs = new T.Scene(), cc = new T.PerspectiveCamera(40, 1, 1, 400); cc.position.set(CAM.x, CAM.y, CAM.z); cc.updateMatrixWorld(true);
  const hemi = new T.HemisphereLight('#dfeaf5', '#7a6a58', 1.6), sun = new T.DirectionalLight('#fff1df', 2.2); sun.position.set(-20, 30, 40); cs.add(hemi, sun);
  const crane = new T.Group(); crane.position.set(9, 0, -24); cs.add(crane); const topG = new T.Group(); crane.add(topG); let mast = null;
  if (parts) {
    topG.add(parts.top.clone(true));
    parts.mast.traverse(o => { if (o.isMesh) { o.updateMatrixWorld(true); const n = 44, im = new T.InstancedMesh(o.geometry, o.material, n), M = new T.Matrix4(); for (let i = 0; i < n; i++) im.setMatrixAt(i, M.makeTranslation(0, -2 * (i + 1), 0).multiply(o.matrixWorld)); im.frustumCulled = false; topG.add(im); mast = im; } });
  }
  const R = { x: 0, y: 0, w: 1, h: 1 };
  function rect(vw, vh, zoom) {
    const hc = Math.max(vh, vw * 9 / 16), hf = .84 * vw / (G.x1 - G.x0) * 9 / 16; let h = Math.min(hc, Math.max(hf, vh * .56), squarish.matches ? vh * .80 : 1e9);
    h = lerp(h, hc, zoom || 0); const w = h * 16 / 9; R.w = w; R.h = h; R.x = vw / 2 - w * .5014; R.x = w >= vw - 1 ? clamp(R.x, vw - w, 0) : R.x; const free = vh - h;
    R.y = free >= 0 ? free : free * .42; return R;
  }
  const day = track([[12.3, 1], [13.6, 1], [14.0, .15], [14.45, .95], [14.9, .1], [15.35, 1], [15.8, .2], [16.25, .9], [16.9, .25], [17.5, 0]]);
  const cl = { on: false };
  function update(p, time, dt, vw, vh, zoom, sel) {
    const r = rect(vw, vh, zoom); U.uRes.value.set(vw, vh); U.uRect.value.set(r.x, r.y, r.w, r.h); U.uTime.value = time % 100;
    U.uDay.value = day(p); U.uBlue.value = smooth(seg(p, 17.7, 18.8)); U.uCloud.value = (p - 16.3) * .031 + Math.sin(time * .05) * .012 * (1 - smooth(seg(p, 18.6, 20.1))); U.uBlow.value = 1 - smooth(seg(p, 12.5, 13.25));
    const lv = seg(p, ...A2.build); L.uLevel.value = lv <= 0 ? -3 : lerp(-1.9, 15.2, lv); const cd = seg(p, ...A2.clad); L.uClad.value = cd <= 0 ? -3 : lerp(-1.6, 15.9, cd); L.uGround.value = 1; L.uLights.value = seg(p, ...A2.lights);
    if (sel && sel.floor >= 0) L.uSel.value = sel.floor; L.uSelA.value = sel ? sel.a : 0;
    const ring = lerp(41, 41, 0) + Math.max(0, lerp(0, 31, smooth(seg(p, 14.2, 16.4)))) - smooth(seg(p, 16.8, 17.9)) * 74; topG.position.y = ring;
    topG.rotation.y = -(Math.PI + lerp(-.28, .55, smooth(seg(p, 12.6, 14.2))) + Math.sin(p * 2.3) * .34 * seg(p, 13.6, 14.4)) - smooth(seg(p, 16.5, 17.0)) * 1.2; crane.visible = p < 17.95;
    const tint = lerp(.62, 1, U.uDay.value) * (1 - .35 * U.uBlue.value); hemi.intensity = 1.7 * tint; sun.intensity = 2.2 * tint * lerp(.45, 1, U.uDay.value);
    // match the render's off-axis projection, then the on-screen rectangle
    const A = 16 / 9, a = 1 / (2 * CAM.t * A), b = 1 / (2 * CAM.t), m = cc.projectionMatrix.elements, n = 1, f = 400; for (let i = 0; i < 16; i++) m[i] = 0;
    m[0] = 2 * r.w / vw * a; m[8] = -(2 * (r.x + (.5 - CAM.sx) * r.w) / vw - 1); m[5] = 2 * r.h / vh * b; m[9] = -(1 - 2 * (r.y + (.5 + CAM.sy) * r.h) / vh); m[10] = -(f + n) / (f - n); m[11] = -1; m[14] = -2 * f * n / (f - n); cc.projectionMatrixInverse.copy(cc.projectionMatrix).invert();
    return { rect: r, level: L.uLevel.value, clad: L.uClad.value };
  }
  function render() {
    renderer.render(sky, cam2); renderer.clearDepth();
    if (crane.visible) { renderer.toneMapping = T.NeutralToneMapping; renderer.render(cs, cc); renderer.toneMapping = T.NoToneMapping; }
    renderer.render(layers, cam2); renderer.clearDepth();
  }
  return {
    update, render, setLayer(k, t) { L[k].value = t; }, U: L,
    setSky(k, t) { t.wrapS = 1002; /* mirrored repeat */ t.needsUpdate = true; K['s' + k].value = t; K.uAsp.value[{ Day: 'x', Dusk: 'y', Blue: 'z' }[k]] = t.image.width / t.image.height; },
    // pointer position (px) to floor number, or -1
    floorAt(x, y) { const u = (x - R.x) / R.w, v = (y - R.y) / R.h, f = (G.y0 - v) / ((G.y0 - G.y15) / 15); return u > G.x0 - .02 && u < G.x1 + .02 && f >= 0 && f < 15 ? Math.floor(f) : -1; },
    floorBox(j) { const fh = (G.y0 - G.y15) / 15; return { x0: R.x + G.x0 * R.w, x1: R.x + G.x1 * R.w, y: R.y + (G.y0 - (j + .5) * fh) * R.h, h: fh * R.h }; }
  };
}
