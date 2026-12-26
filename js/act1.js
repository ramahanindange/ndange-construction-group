// Act one, drawn live: crane, container, truck, road and the drive through the container.
import * as T from '../vendor/three.bundle.js';
import { clamp, lerp, smooth, smoother, seg, track, linear, easeOut, easeIn, squarish } from './lib.js';

const DECK = 1.25;          // height of the truck's deck
const RING = 23.0;          // height of the crane's slewing ring
const HANG = 15.2;          // container height when the page opens
const XS = 3.968, XD = -1.083, RW = .5717; // front and rear axles, wheel radius
const ND = 2.226, NGE = 3.094; // reach of the letters left and right of the container, in container heights

// Film positions (in screen heights of scroll) used by this act.
export const A1 = { lower: [0.15, 2.25], land: 2.35, side: [2.75, 3.65], drive: [3.65, 9.1], rear: [9.1, 10.35], doors: [10.35, 11.25], enter: [10.95, 12.0], open: [12.05, 12.75], exit: [12.35, 13.35] };

function studio(renderer) {
  // A softbox studio, baked once into an environment map.
  const s = new T.Scene(), box = new T.BoxGeometry(1, 1, 1);
  const add = (c, i, p, sc) => { const m = new T.Mesh(box, new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(i), side: T.DoubleSide })); m.position.set(...p); m.scale.set(...sc); s.add(m); };
  add('#c9d2d8', .78, [0, 0, 0], [60, 40, 60]);
  add('#3a3f45', .5, [0, -14, 0], [58, 1, 58]);
  add('#ffffff', 7.5, [0, 17, 4], [26, .5, 14]);
  add('#ffffff', 5.0, [-6, 5, 28], [22, 10, .5]);
  add('#fff4e6', 3.2, [27, 6, 8], [.5, 12, 16]);
  add('#eaf3ff', 2.4, [-27, 5, -4], [.5, 10, 20]);
  add('#ffffff', 2.0, [4, 5, -28], [26, 6, .5]);
  add('#11151a', 1, [0, 3, 28.4], [1.2, 14, .5]);
  const g = new T.PMREMGenerator(renderer), rt = g.fromScene(s, .025);
  g.dispose(); return rt.texture;
}

export async function createAct1(renderer, base, onProgress) {
  const scene = new T.Scene();
  const env = studio(renderer);
  scene.environment = env; scene.environmentIntensity = .62;
  const key = new T.DirectionalLight('#fff3e2', 1.25); key.position.set(9, 14, 16); scene.add(key);
  const rim = new T.DirectionalLight('#dfeaff', .55); rim.position.set(-14, 9, 6); scene.add(rim);

  // crane, truck and container: act1.json is the glTF binary as base64, one row per line, because not every host serves .glb files
  const res = await fetch(base + 'media/act1.json'); if (!res.ok) throw new Error('model ' + res.status);
  const reader = res.body.getReader(), got = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; got.push(value); size += value.length; if (onProgress) onProgress(.5 * Math.min(1, size / 812667)); }
  const rows = JSON.parse(await new Blob(got).text()).map(atob), bytes = new Uint8Array(rows.reduce((n, r) => n + r.length, 0)); let at = 0;
  for (const r of rows) for (let k = 0; k < r.length; k++) bytes[at++] = r.charCodeAt(k);
  const buf = bytes.buffer;
  const gltf = await new Promise((ok, no) => new T.GLTFLoader().parse(buf, '', ok, no));
  const tl = new T.TextureLoader();
  const tex = n => new Promise(ok => tl.load(base + 'media/tex/' + n + '.webp', t => { t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; ok(t); }, undefined, () => ok(null)));
  // Every painted surface is a photograph, projected back onto the shape it was taken of.
  const names = { PhSideR: 'side_r', PhSideL: 'side_l', PhEnd: 'end', PhFront: 'front', PhRear: 'rear', PhInner: 'inner', PhWall: 'inwall', PhWood: 'inwood', PhWheel: 'wheels', PhTread: 'tread', PhMirror: 'mirror' };
  const maps = Object.fromEntries(await Promise.all(Object.entries(names).map(async ([k, n]) => [k, await tex(n)])));
  for (const k of ['PhWood', 'PhTread']) if (maps[k]) { maps[k].wrapS = maps[k].wrapT = T.RepeatWrapping; }
  onProgress && onProgress(.9);

  const inside = { open: { value: 0 }, rear: { value: 0 }, sky: { value: new T.Color('#d3e6f2') } }, brake = { value: 0 };
  const GLOSS = { PhFront: [.24, .85], PhSideR: [.42, .6], PhSideL: [.42, .6], PhMirror: [.3, .8], PhWheel: [.55, .3], PhEnd: [.5, .4], PhRear: [.6, .25] };
  const mats = {};
  const prep = m => {
    if (mats[m.name]) return mats[m.name];
    const n = m.name, ph = n.startsWith('Ph'), lit = /^(PhInner|PhWall|PhWood|Steel|Gasket|Orange)$/.test(n); m.vertexColors = true; m.side = T.DoubleSide; mats[n] = m; m.metalness = Math.min(m.metalness, .8);
    if (ph) { m.map = maps[n]; m.color.set('#ffffff'); m.metalness = 0; m.roughness = (GLOSS[n] || [.85, 0])[0]; }
    if (n === 'PhRear') { m.transparent = false; m.depthWrite = true; m.alphaTest = .5; m.side = T.FrontSide; }
    if (n === 'Steel') { m.color.set('#22262a'); m.roughness = .6; } if (n === 'Plastic') { m.color.set('#2a2d30'); m.roughness = .42; } if (n === 'Black') m.color.set('#0a0b0d');
    if (n === 'CraneOrange') { m.roughness = .55; m.color.set('#EA4A04'); m.envMapIntensity = .8; }
    if (n === 'LampRed') { m.emissive.set('#ff2408'); m.emissiveIntensity = 0; m.color.set('#a3180d'); m.onBeforeRender = () => { m.emissiveIntensity = brake.value * 1.1; }; }
    if (n === 'LampAmber') { m.emissiveIntensity = .1; }
    if (n === 'AvRed') { m.emissive.set('#ff2a10'); m.emissiveIntensity = 1.6; }
    const gloss = (GLOSS[n] || [0, 0])[1], wear = n === 'CraneOrange';
    m.customProgramCacheKey = () => `ndange-${ph ? 'photo' + gloss : 'plain'}${lit ? '-in' : ''}${wear ? '-wear' : ''}${m.map ? '-m' : ''}`;
    m.onBeforeCompile = s => {
      s.uniforms.uOpen = inside.open; s.uniforms.uRear = inside.rear; s.uniforms.uSky = inside.sky;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp; varying vec3 vWn; varying vec3 vOp;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          #ifdef USE_INSTANCING
            vec4 wp_ = modelMatrix * instanceMatrix * vec4(transformed, 1.);
          #else
            vec4 wp_ = modelMatrix * vec4(transformed, 1.);
          #endif
          vWp = wp_.xyz; vOp = wp_.xyz - modelMatrix[3].xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vWp; varying vec3 vWn; varying vec3 vOp; uniform float uOpen, uRear; uniform vec3 uSky;
          float h3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
          float n3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y), mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
        .replace('#include <color_fragment>', `float vAo = 1.0;
          #ifdef USE_COLOR
            vAo = ${ph ? '1.0' : 'mix(.3, 1.0, vColor.r)'};
          #endif
          ${ph ? '' : 'diffuseColor.rgb *= mix(1.0, vAo, .5);'}
          ${wear ? 'float gr = n3(vOp * vec3(2.2, .7, 2.2)) * .6 + n3(vOp * 9.) * .4; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .060, .036), smoothstep(.60, .78, gr) * .62); diffuseColor.rgb *= .80 + .34 * n3(vOp * vec3(1.3, .35, 1.3));' : ''}`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= mix(.12, 1., vAo); reflectedLight.indirectSpecular *= mix(.05, 1., vAo * vAo);')
        .replace('#include <opaque_fragment>', `${ph ? `
          // the photograph already holds its own light: keep it, turn it a little with the surface, and let the gloss move over it
          vec3 wn_ = normalize(vWn); vec3 own = diffuseColor.rgb * (.90 + .10 * wn_.y + .07 * dot(wn_, normalize(vec3(.5, .5, .62))));
          outgoingLight = mix(totalDiffuse, own, .82) + totalSpecular * ${gloss.toFixed(2)};` : ''}
          ${lit ? `
          // inside the container the light comes from whichever doors are open
          vec3 wn = normalize(vWn); float inBox = step(abs(vWp.x), 3.02) * step(abs(vWp.z), 1.23) * step(${(DECK - .01).toFixed(2)}, vWp.y) * step(vWp.y, ${(DECK + 2.6).toFixed(2)});
          float d = clamp((3.05 - vWp.x) / 6.1, 0., 1.), e = max(0., vWp.x + 3.0); float facing = .28 + .72 * clamp(abs(wn.x) * 1.35 + (wn.y > .5 ? .55 : 0.), 0., 1.);
          vec3 lightIn = uSky * uOpen * (.05 + 2.6 * exp(-d * 2.5)) * facing + vec3(1., .97, .92) * uRear * (.20 * exp(-e * .95) + .045 * exp(-e * .28)) * (.55 + .45 * facing);
          vec3 dark = diffuseColor.rgb * vec3(.030, .036, .044);
          outgoingLight = mix(outgoingLight, dark + diffuseColor.rgb * lightIn * 2.6, inBox);` : ''}
          #include <opaque_fragment>`);
    };
    return m;
  };
  const N = {};
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (o.isMesh) { o.material = prep(o.material); o.frustumCulled = false; } });
  // The compressed file stores each part with its own offset, so every part gets a clean pivot to move on.
  const PIV = { Door_FL: [3.017, 0, -1.164], Door_FR: [3.017, 0, 1.164], Door_RL: [-3.017, 0, -1.164], Door_RR: [-3.017, 0, 1.164] };
  gltf.scene.children.slice().forEach(o => {
    const g = new T.Group(); let c = PIV[o.name] || [0, 0, 0];
    if (o.name.startsWith('Wheel')) { const b = new T.Box3().setFromObject(o); c = [(b.min.x + b.max.x) / 2, RW, 0]; }
    g.position.set(...c); g.updateMatrixWorld(true); g.attach(o); g.name = o.name; N[o.name] = g;
  });

  const world = new T.Group(); scene.add(world);
  // Truck
  const truck = new T.Group(); world.add(truck); truck.add(N.TruckBody);
  const wheels = Object.keys(N).filter(k => k.startsWith('Wheel')).map(k => { truck.add(N[k]); return N[k]; });
  // Container with four working doors
  const box = new T.Group(); world.add(box); box.add(N.Container, N.Door_FL, N.Door_FR, N.Door_RL, N.Door_RR);
  // Hook, slings and ropes
  const rig = new T.Group(); world.add(rig); rig.add(N.Hook); N.Hook.rotation.y = Math.PI / 2;
  const ropeMat = new T.MeshStandardMaterial({ color: '#1c2024', roughness: .5, metalness: .5 });
  const cyl = new T.CylinderGeometry(1, 1, 1, 7, 1, true);
  const rod = (a, b, r, parent) => { const m = new T.Mesh(cyl, ropeMat), d = new T.Vector3().subVectors(b, a); m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(r, d.length(), r); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); m.frustumCulled = false; parent.add(m); return m; };
  const SL = 2.1, slings = new T.Group(); rig.add(slings);
  for (const x of [-2.92, 2.92]) for (const z of [-1.13, 1.13]) rod(new T.Vector3(x, -SL - .02, z), new T.Vector3(0, -.12, 0), .017, slings);
  const ropes = []; for (const x of [-.12, .12]) for (const z of [-.22, .22]) { const m = new T.Mesh(cyl, ropeMat); m.position.set(x, 0, z); m.scale.set(.014, 1, .014); m.frustumCulled = false; rig.add(m); ropes.push(m); }
  // Crane: one lattice section repeated, plus the slewing top
  const crane = new T.Group(); world.add(crane); const CX = -7, CZ = 7.6; crane.position.set(CX, 0, CZ);
  const secs = 26; N.MastSection.traverse(o => { if (o.isMesh) { const im = new T.InstancedMesh(o.geometry, o.material, secs), M = new T.Matrix4(); o.updateMatrixWorld(true); for (let i = 0; i < secs; i++) im.setMatrixAt(i, M.makeTranslation(0, RING - 2 * (i + 1), 0).multiply(o.matrixWorld)); im.frustumCulled = false; crane.add(im); } });
  const top = new T.Group(); top.position.y = RING; top.add(N.CraneTop); crane.add(top); const jibYaw = Math.atan2(CZ, -CX); top.rotation.y = jibYaw;
  N.Trolley.position.set(Math.hypot(CX, CZ), 1.42, 0); top.add(N.Trolley);
  let craneZ = CZ;
  // Ground block: road on top, dark face in front
  const roadMat = new T.ShaderMaterial({ uniforms: { uFade: { value: 0 }, uFog: { value: new T.Color('#dfe3e4') }, uOff: { value: 0 }, tA: { value: null } }, transparent: true,
    vertexShader: 'varying vec3 p; varying float d; void main(){ vec4 w=modelMatrix*vec4(position,1.); p=w.xyz; vec4 v=viewMatrix*w; d=-v.z; gl_Position=projectionMatrix*v; }',
    fragmentShader: `varying vec3 p; varying float d; uniform float uFade,uOff; uniform vec3 uFog; uniform sampler2D tA;
      float h(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
      float n(vec2 q){ vec2 i=floor(q),f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      void main(){ vec3 c=vec3(.0627,.0824,.1020); vec2 q=vec2(p.x+uOff,p.z);
        if(p.y>-.01){ // photographed asphalt at two sizes so it does not repeat, polished wheel tracks, worn paint
          float a1=texture2D(tA,q*.42).g, a2=texture2D(tA,q.yx*.11+.37).g, g=a1*.62+a2*.38; float track=smoothstep(.42,.0,abs(abs(p.z)-1.02)); vec3 as=vec3(.150,.153,.158)*(.30+1.45*g)*(1.-.16*track); as=mix(as,vec3(.27,.255,.23)*(.5+g),smoothstep(2.7,3.6,abs(p.z))*.62);
          c=mix(c,as,uFade); float wear=smoothstep(.36,.56,a2*.55+a1*.45);
          float edge=smoothstep(.030,.0,abs(abs(p.z)-2.52)-.05); c=mix(c,vec3(.80,.79,.74)*(.72+.5*a1),uFade*max(edge,0.)*(.28+.62*wear));
          float sh=smoothstep(1.65,.7,abs(p.z))*smoothstep(-3.9,-2.9,p.x)*smoothstep(6.5,5.4,p.x); c*=1.-.62*sh*uFade; }
        float f=smoothstep(28.,150.,d)*smoothstep(.05,.6,uFade); gl_FragColor=vec4(c,1.-f); }` });
  tl.load(base + 'media/kit/asphalt.webp', t => { t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.NoColorSpace; t.anisotropy = 8; roadMat.uniforms.tA.value = t; });
  const ground = new T.Mesh(new T.BoxGeometry(520, 40, 6), roadMat); ground.position.set(200, -20.001, 0); ground.frustumCulled = false; world.add(ground); ground.renderOrder = -1;
  // Glow that blows out the view when the far doors open
  const glow = new T.Mesh(new T.PlaneGeometry(2.42, 2.4), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })); glow.position.set(4.35, DECK + 1.3, 0); glow.scale.set(1.7, 1.7, 1); glow.rotation.y = -Math.PI / 2; world.add(glow);

  // The crew waiting where the truck stops: each is a cut-out that keeps facing the camera, with a soft shadow at the feet.
  const crew = new T.Group(); crew.visible = false; world.add(crew);
  const blot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(.45, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const figure = (name, x, z, tx, tz, flip) => { // place on wide screens, place on tall screens
    const m = new T.Mesh(new T.PlaneGeometry(1.302, 2.1), new T.MeshBasicMaterial({ transparent: true, opacity: 0, alphaTest: .02, toneMapped: false, side: T.DoubleSide })), s = new T.Mesh(new T.PlaneGeometry(1.25, .85), new T.MeshBasicMaterial({ map: blot, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    m.position.y = .975; if (flip) m.scale.x = -1; s.rotation.x = -Math.PI / 2; s.position.y = .012; s.renderOrder = 1; m.renderOrder = 2; const g = new T.Group(); g.add(s, m); g.userData = { x, z, tx, tz, m, s }; crew.add(g);
    tl.load(base + 'media/kit/crew_' + name + '.webp', t => { t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; m.material.map = t; m.material.needsUpdate = true; m.userData.ok = true; });
  };
  figure('back1', -4.9, -2.62, -5.9, -1.18); figure('neema', -4.1, -3.55, -3.7, -2.05); figure('back2', -4.7, 2.72, -4.3, 1.95); figure('walk', -3.2, 3.75, -1.0, 2.6);
  const cam = new T.PerspectiveCamera(30, 1, .05, 900);
  const X = A1;
  // Camera as azimuth (0 = in front of the truck, 90 = its side, 180 = behind), distance, target and height.
  const az = track([[0, 0], [X.side[0], 0], [X.side[1], 90, smoother], [X.rear[0], 90], [X.rear[1], 180, smoother]]);
  const st = { shiftY: 0, groundY: 1, doorR: 0, doorF: 0 };
  const v = new T.Vector3(), tgt = new T.Vector3(), up = new T.Vector3(0, 1, 0);
  let sway = 0, swayV = 0, lastP = 0;

  function update(p, time, dt, vw, vh, pointer) {
    const asp = vw / vh, tall = asp < .8, mid = squarish.matches;
    const wide = mid ? 1 : Math.max(1, 1.74 / asp), d0 = 21.5 * wide, cz = mid ? 11.5 : ND * 2.591 * (d0 + 7) / (d0 - 3) + 2.0; if (Math.abs(cz - craneZ) > .01) { craneZ = cz; crane.position.z = cz; top.rotation.y = Math.atan2(cz, -CX); N.Trolley.position.x = Math.hypot(CX, cz); } // on narrow screens the mast stands clear of the logo
    // --- load path
    const low = smoother(seg(p, ...X.lower)), hAir = lerp(HANG, DECK + 1.6, low), set = smooth(seg(p, X.lower[1] - .15, X.land));
    const bh = p >= X.land ? DECK : lerp(hAir, DECK, set);
    const vel = (p - lastP) / Math.max(dt, .001); lastP = p;
    swayV += (-sway * 7.5 - swayV * 1.5 - clamp(vel, -3, 3) * .055) * dt; sway += swayV * dt; sway = clamp(sway, -.12, .12);
    const calm = 1 - smooth(seg(p, X.lower[1] - .7, X.lower[1])), idle = Math.sin(time * .9) * .010 + Math.sin(time * .57 + 1) * .006;
    const lift = smoother(seg(p, X.land + .06, X.land + .75)), rigY = bh + 2.59 + SL + lift * 26, trol = RING + 1.15;
    const a = (sway + idle + (pointer ? pointer.x * .018 : 0)) * calm, len = Math.max(.5, trol - rigY);
    box.position.set(0, bh, -Math.sin(a) * (trol - bh - 1.3)); box.rotation.x = a; if (p >= X.land) { box.position.z = 0; box.rotation.x = 0; }
    rig.position.set(0, rigY, -Math.sin(a) * len); rig.rotation.x = a; rig.visible = p < X.land + .9; slings.scale.y = 1; slings.visible = lift < .55;
    slings.scale.x = slings.scale.z = 1 - smooth(seg(lift, 0, .25)) * .9;
    const rl = Math.max(.1, trol - rigY - 1.65); ropes.forEach(m => { m.scale.y = rl; m.position.y = 1.65 + rl / 2; m.visible = rl > .15; });
    // --- truck
    const dr = seg(p, ...X.drive), dist = dr * 46 + smooth(seg(p, ...X.rear)) * 9 + (p > X.drive[0] && p < X.rear[1] ? 0 : 0); wheels.forEach(w => { w.rotation.z = -dist / RW; });
    const moving = smooth(seg(p, X.drive[0], X.drive[0] + .3)) * (1 - smooth(seg(p, X.rear[1] - .4, X.rear[1])));
    truck.position.y = Math.sin(time * 21) * .0045 * moving - .035 * Math.sin(Math.min(1, seg(p, X.land - .05, X.land + .28)) * Math.PI); if (p >= X.land) box.position.y = DECK + truck.position.y;
    truck.visible = p > X.lower[1] - 1.1 && p < X.enter[1] - .28; crane.visible = p < X.rear[0]; crane.position.x = CX - dr * 46; roadMat.uniforms.uOff.value = dist;
    // --- doors
    const dR = smoother(seg(p, ...X.doors)), dF = smoother(seg(p, ...X.open));
    N.Door_RL.rotation.y = -dR * 1.98; N.Door_RR.rotation.y = dR * 1.98; const crack = smooth(seg(p, X.enter[1] - .12, X.open[0] + .08)) * .012;
    N.Door_FL.rotation.y = crack + dF * 1.9; N.Door_FR.rotation.y = -crack - dF * 1.9;
    inside.open.value = crack * 1.5 + smooth(dF); inside.rear.value = smooth(clamp(dR * 1.3)); brake.value = smooth(seg(p, X.rear[0] + .25, X.rear[0] + .55)) * (1 - .45 * smooth(seg(p, X.rear[1] + .1, X.rear[1] + .4))); glow.material.opacity = Math.min(1, crack * 80) * (1 - smooth(seg(p, X.open[0] + .15, X.exit[0] + .45))) ; glow.visible = p > X.enter[1] - .2 && glow.material.opacity > .002;
    // --- camera
    const A = az(p) * Math.PI / 180, hero = 1 - smoother(seg(p, .25, X.lower[1] + .25)), side = smoother(seg(p, X.lower[1] - .9, X.side[1])), rear = smoother(seg(p, ...X.rear));
    let fov = lerp(lerp(31, 21, side), 34, rear), D = lerp(lerp(21.5, 38.5, side), 12.0, rear), ty = lerp(lerp(bh + 3.35, .62, 1 - hero), 2.02, rear), cy = ty + lerp(lerp(-.15, .0, side), .75, rear), tx = lerp(lerp(0, 1.28, side), -.4, rear), tz = 0;
    // In the opening shot keep the container at one constant size while the crane rises away.
    const frontD = lerp(d0, 33, smooth(seg(p, X.lower[1] - 1.15, X.lower[1] + .2))); D = p < X.side[0] ? frontD : lerp(33, D, smoother(seg(p, X.side[0], X.side[1] * .98 + .02)));
    if (p < X.side[0]) { fov = lerp(31, 24, smooth(seg(p, X.lower[1] - 1.15, X.lower[1] + .2))); }
    else if (p < X.side[1]) fov = lerp(24, 21, smooth(seg(p, ...X.side)));
    let sh = lerp(lerp(0, .012, side), -.02, rear), shx = tall || mid ? 0 : hero * (NGE - ND) / 2 * 2.591 / (2 * Math.tan(15.5 * Math.PI / 180) * (d0 - 3)) / asp;
    if (tall) { D *= lerp(lerp(1.32, 1.92, side), 1.32, rear); sh += lerp(.05, .0, side); } else if (mid) { D *= lerp(lerp(1.16, 1.42, side), 1.1, rear); sh += .085 * hero; }
    v.set(tx + Math.cos(A) * D, cy, tz + Math.sin(A) * D); tgt.set(tx, ty, tz);
    // --- drive into the container
    if (p > X.rear[1]) {
      const k = smoother(seg(p, X.rear[1], X.enter[1])), q = seg(p, X.enter[1], X.exit[1]), x0 = v.x;
      const xx = lerp(x0, -1.9, Math.pow(k, .8)), xe = lerp(-1.9, 4.4, easeIn(q) * .55 + smooth(q) * .45);
      v.x = p < X.enter[1] ? xx : xe; v.y = lerp(v.y, DECK + 1.33, smooth(seg(p, X.rear[1], X.enter[0] + .5))); tgt.set(v.x + 10, lerp(2.02, DECK + 1.33, smooth(seg(p, X.rear[1], X.enter[0] + .5))), 0); v.z = 0;
      const fIn = tall ? 66 : 58; fov = lerp(fov, fIn, smooth(seg(p, X.enter[0], X.enter[1]))); sh = lerp(sh, 0, smooth(seg(p, X.rear[1], X.enter[0])));
    }
    if (pointer && p < X.side[0]) { v.z += pointer.x * -.55 * hero; v.y += pointer.y * .25 * hero; }
    cam.fov = fov; cam.aspect = asp; cam.position.copy(v); cam.up.copy(up); cam.lookAt(tgt); cam.updateProjectionMatrix();
    cam.projectionMatrix.elements[9] = -2 * sh; cam.projectionMatrix.elements[8] = 2 * shx; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
    roadMat.uniforms.uFade.value = smooth(seg(p, X.rear[0] + .1, X.rear[1] - .3)); ground.visible = p > X.rear[0] && p < X.enter[1];
    // The crew stands still on the road, so it comes up from ahead while the truck is still rolling.
    const seen = smooth(seg(az(p), 128, 168)) * (1 - smooth(seg(p, X.enter[0] + .55, X.enter[1] - .15))); crew.visible = seen > .004; ground.scale.z = lerp(1, 1.62, smooth(seg(az(p), 110, 165)));
    const near = seg(asp, .75, 1.3); // the narrower the screen, the closer they stand to the truck
    if (crew.visible) for (const g of crew.children) { const u = g.userData, on = u.m.userData.ok ? seen : 0; g.position.set(lerp(u.tx, u.x, near) + 55 - dist, 0, lerp(u.tz, u.z, near)); g.rotation.y = Math.atan2(cam.position.x - g.position.x, cam.position.z - g.position.z); u.m.material.opacity = on; u.s.material.opacity = on * .62; }
    // Where the front edge of the ground sits on screen (0 top, 1 bottom)
    let gy = -9; for (const x of [XS, XD]) for (const z of [-1.2, 1.2]) { v.set(x, 0, z).project(cam); gy = Math.max(gy, .5 - v.y / 2); } st.groundY = clamp(gy, 0, 1.6); st.front = 1 - smooth(seg(p, X.rear[0], X.rear[0] + .3));
    v.set(-3.1, 3.9, 1.2).project(cam); st.truckL = .5 + v.x / 2; v.set(5.5, 3.9, 1.2).project(cam); st.truckR = .5 + v.x / 2; st.truckT = .5 - v.y / 2;
    v.set(0, bh + 1.3, 0).project(cam); st.boxX = .5 + v.x / 2; st.boxY = .5 - v.y / 2; st.boxH = 2.59 / (2 * Math.tan(fov * Math.PI / 360) * (D - 3)); st.dist = dist;
    scene.environmentIntensity = lerp(.62, .56, rear);
    return st;
  }
  const parts = { top: N.CraneTop, mast: N.MastSection };
  return { scene, cam, update, parts, done: p => p >= A1.exit[1], render() { renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.04; renderer.render(scene, cam); renderer.toneMapping = T.NoToneMapping; } };
}
