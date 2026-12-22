// Straight Truth 3D web, inside the app: the combined view, running on the app's own connections.
// links.js reads the connections, layout.js places the verses, this file draws them and moves you through them.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Store } from './links.js';
import { buildLayout, curveOf, roadAt, SP } from './layout.js';
import { clipCentre, clipOffsets, fitRegion, plateFit, plateBox } from './plate-fit.js';

// ---------------------------------------------------------------- data
const $ = id => document.getElementById(id);
const fail = m => { const d = $('err'); d.style.display = 'block'; d.textContent = m; };
const store = new Store(async (url, none) => { const r = await fetch(url); if (r.ok) return r.json(); if (none && r.status === 404) return none; throw new Error(url + ' ' + r.status); });
await store.init();
let startKey = new URLSearchParams(location.search).get('v') || 'GEN.1.1';
if (!/^[0-9A-Z]{3}\.\d+\.\d+$/.test(startKey) || !store.has(startKey.slice(0, 3))) startKey = 'GEN.1.1';
let BOOK = await store.book(startKey.slice(0, 3));
if (!BOOK.at.has(startKey)) startKey = BOOK.seq[0];

// colours: the path is gold, the same event told elsewhere is teal, and each other kind has its own
const HUE = {
  path: ['255,194,74', '255,224,160', 0xffb83d], event: ['63,240,216', '178,255,246', 0x30f0dc], quote: ['255,92,122', '255,205,214', 0xff3d63],
  person: ['178,140,255', '224,208,255', 0x9a66ff], people: ['255,128,214', '255,212,242', 0xff56c4], place: ['128,232,112', '208,255,200', 0x5fe04a],
  word: ['104,172,255', '204,226,255', 0x3f8cff], thing: ['255,146,84', '255,216,190', 0xff7a2e], other: ['214,224,240', '240,246,255', 0xc2d2ee]
};
const RGB = {}, TXT = {}, C = { white: new THREE.Color(0xffffff), teal: new THREE.Color(0x1ecfc0) };
for (const [k, [c, t, h]] of Object.entries(HUE)) { RGB[k] = c; TXT[k] = t; C[k] = new THREE.Color(h); }
C.gold = C.path; C.parallel = C.event;

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = mulberry(20261221);
const gauss = () => { let u = 0, v = 0; while (!u) u = R(); while (!v) v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const V = p => new THREE.Vector3(p.x, p.y, p.z);

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
let PR = Math.min(window.devicePixelRatio || 1, 1.5);
renderer.setPixelRatio(PR);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
const FOGD = 0.0062;
scene.fog = new THREE.FogExp2(0x030914, FOGD);
{
  const c = document.createElement('canvas'); c.width = 4; c.height = 512;
  const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, '#0b2142'); gr.addColorStop(0.42, '#06132a'); gr.addColorStop(0.7, '#030a17'); gr.addColorStop(1, '#01040a');
  g.fillStyle = gr; g.fillRect(0, 0, 4, 512);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
scene.add(new THREE.AmbientLight(0x9fd7ff, 0.35));
const key = new THREE.DirectionalLight(0xffe2b0, 1.4); key.position.set(30, 60, 30); scene.add(key);

const camera = new THREE.PerspectiveCamera(56, innerWidth / innerHeight, 0.1, 2000);
scene.add(camera);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.07; controls.minDistance = 4; controls.maxDistance = 260;
controls.maxPolarAngle = Math.PI * 0.495;

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), 0.75, 0.45, 0.42);
composer.addPass(bloom);
composer.addPass(new OutputPass());
let useBloom = true;

const U = { uTime: { value: 0 }, uScale: { value: innerHeight * PR * 0.9 } };

// ---------------------------------------------------------------- shared shaders
const FOG_V = `float fogF(vec4 mv){ float d=length(mv.xyz); return exp(-${(FOGD * FOGD).toFixed(8)}*d*d); }`;
function pointsMat(fog = true) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: U.uTime, uScale: U.uScale, uFog: { value: fog ? 1 : 0 } },
    vertexShader: `attribute float aSize; attribute float aTw; varying vec3 vC; varying float vA; uniform float uTime,uScale,uFog;
      ${FOG_V}
      void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(aSize*uScale/-mv.z,0.,256.); vC=color;
        vA=(0.72+0.28*sin(uTime*(1.+aTw*3.)+aTw*50.))*mix(1.,fogF(mv),uFog)*smoothstep(1.5,6.,-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA;
      void main(){ float r=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,r); a*=a; gl_FragColor=vec4(vC*a*vA,1.); }`,
    vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
}
function makePoints(pos, col, size, tw, fog = true) {
  const g = new THREE.BufferGeometry();
  const A = (a, n) => a instanceof Float32Array ? new THREE.BufferAttribute(a, n) : new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', A(pos, 3)); g.setAttribute('color', A(col, 3)); g.setAttribute('aSize', A(size, 1)); g.setAttribute('aTw', A(tw, 1));
  const p = new THREE.Points(g, pointsMat(fog)); p.frustumCulled = false; scene.add(p); return p;
}

// ---------------------------------------------------------------- sky: stars + nebula
const skyG = new THREE.Group(); scene.add(skyG);   // the sky travels with you
{
  const pos = [], col = [], size = [], tw = [];
  for (let i = 0; i < 3200; i++) {
    const r = 700 + R() * 300, th = R() * Math.PI * 2, ph = Math.acos(2 * R() - 1);
    const y = r * Math.cos(ph); if (y < -120) continue;
    pos.push(r * Math.sin(ph) * Math.cos(th), y * 0.8 + 60, r * Math.sin(ph) * Math.sin(th) - 200);
    const c = R() < 0.15 ? [1, 0.85, 0.6] : R() < 0.5 ? [0.6, 0.9, 1] : [0.85, 0.95, 1];
    const b = 0.4 + R() * 0.8; col.push(c[0] * b, c[1] * b, c[2] * b); size.push(1.5 + R() * 4.5); tw.push(R());
  }
  skyG.add(makePoints(pos, col, size, tw, false));
  const nc = document.createElement('canvas'); nc.width = nc.height = 128;
  const ng = nc.getContext('2d'), rg = ng.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.4, 'rgba(255,255,255,.3)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
  ng.fillStyle = rg; ng.fillRect(0, 0, 128, 128);
  const nt = new THREE.CanvasTexture(nc);
  const tints = [0x123a7a, 0x0c4a5e, 0x24186b, 0x0a3550, 0x3a1450];
  for (let i = 0; i < 16; i++) {
    const m = new THREE.SpriteMaterial({ map: nt, color: tints[i % tints.length], transparent: true, opacity: 0.18 + R() * 0.16, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const s = new THREE.Sprite(m), a = Math.PI * (1.05 + R() * 0.9);
    s.position.set(Math.cos(a) * 520, 40 + R() * 200, Math.sin(a) * 520 - 200);
    const sc = 260 + R() * 300; s.scale.set(sc, sc * 0.6, 1); skyG.add(s);
  }
}

// ---------------------------------------------------------------- the background web: one patch, repeated around you wherever you go
const TX = 520, TZ = 640, wrapU = { value: new THREE.Vector2() };
const WRAP = `uniform vec2 uAt; attribute vec2 aBase; varying float vW;
  vec3 wrapP(vec3 p){ vec2 T=vec2(${TX}.,${TZ}.); vec2 o=floor((uAt-aBase)/T+.5)*T; vec2 d=abs(aBase+o-uAt)/T; vW=1.-smoothstep(.40,.495,max(d.x,d.y)); return p+vec3(o.x,0.,o.y); }`;
const decor = [], dgrid = new Map(), DC = 18, GX = Math.floor(TX / DC), GZ = Math.floor(TZ / DC);
const mod = (a, n) => ((a % n) + n) % n;
const dcell = (x, z) => mod(Math.floor(mod(x, TX) / TX * GX), GX) + ',' + mod(Math.floor(mod(z, TZ) / TZ * GZ), GZ);
{
  for (let i = 0; i < 2500; i++) {
    const u = R(), y = u < 0.8 ? gauss() * 2.2 : u < 0.94 ? 8 + R() * 50 : -6 - R() * 20;
    decor.push(new THREE.Vector3((R() - 0.5) * TX, y, (R() - 0.5) * TZ));
  }
  decor.forEach((p, i) => { const k = dcell(p.x, p.z); (dgrid.get(k) || dgrid.set(k, []).get(k)).push(i); });
}
// the background points nearest to a place, moved to the copy of the patch that place is in
function decorNear(p, max, out = []) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of dgrid.get(dcell(p.x + a * TX / GX, p.z + b * TZ / GZ)) || []) {
    const q = decor[j], x = q.x + Math.round((p.x - q.x) / TX) * TX, z = q.z + Math.round((p.z - q.z) / TZ) * TZ;
    const d = Math.hypot(x - p.x, q.y - p.y, z - p.z); if (d > 0.01 && d < max) out.push([d, j, new THREE.Vector3(x, q.y, z)]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}
const lineMat = wrap => new THREE.ShaderMaterial({
  uniforms: { uAt: wrapU, uFade: { value: 1 } }, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `varying vec3 vC; ${wrap ? WRAP : 'varying float vW; '} ${FOG_V}
    void main(){ ${wrap ? 'vec3 p=wrapP(position);' : 'vec3 p=position; vW=1.;'} vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vC=color*fogF(mv); }`,
  fragmentShader: `uniform float uFade; varying vec3 vC; varying float vW; void main(){ gl_FragColor=vec4(vC*vW*uFade,1.); }`
});
function sagLine(seg, col, pa, pb, c, br, base, at) {   // gentle sag curve, 4 pieces
  const m = pa.clone().add(pb).multiplyScalar(0.5); m.y += pa.distanceTo(pb) * 0.05;
  const s = new THREE.QuadraticBezierCurve3(pa, m, pb).getPoints(4);
  for (let k = 0; k < 4; k++) {
    seg.push(s[k].x, s[k].y, s[k].z, s[k + 1].x, s[k + 1].y, s[k + 1].z);
    col.push(c.r * br, c.g * br, c.b * br, c.r * br, c.g * br, c.b * br); if (base) base.push(at.x, at.z, at.x, at.z);
  }
}
{
  const seg = [], col = [], base = [], made = new Set();
  const red = new THREE.Color(0xff2448), blue = new THREE.Color(0x2b74ff), teal = new THREE.Color(0x19c2b4);
  decor.forEach((p, i) => {
    let n = 0;
    for (const [, j, q] of decorNear(p, 32)) {
      if (Math.abs(q.y - p.y) > Math.hypot(q.x - p.x, q.z - p.z)) continue;                      // nothing in the background stands up like a column
      if (n >= 3) break; const k = i < j ? i + '|' + j : j + '|' + i; if (made.has(k)) { n++; continue; } made.add(k);
      const r = R(), c = r < 0.045 ? red : r < 0.16 ? blue : teal;
      sagLine(seg, col, p, q, c, (c === red ? 0.4 : 0.1 + R() * 0.2) * (Math.abs(p.y) > 10 ? 0.7 : 1), base, p); n++;
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 2));
  const m = new THREE.LineSegments(g, lineMat(true)); m.frustumCulled = false; scene.add(m);
  // node sparkles and floating dust
  const pos = [], pc = [], ps = [], pt = [], pb = [];
  for (const p of decor) {
    pos.push(p.x, p.y, p.z); pb.push(p.x, p.z);
    const gold = R() < 0.08, b = 0.3 + R() * 0.5; if (gold) pc.push(b, 0.75 * b, 0.35 * b); else pc.push(0.45 * b, b, 0.95 * b);
    ps.push(R() < 0.1 ? 2.2 + R() * 2 : 0.5 + R() * 1.1); pt.push(R());
  }
  for (let i = 0; i < 2800; i++) {
    const x = (R() - 0.5) * TX, z = (R() - 0.5) * TZ; pos.push(x, gauss() * 14, z); pb.push(x, z);
    const b = 0.14 + R() * 0.26, gold = R() < 0.35; if (gold) pc.push(b, 0.7 * b, 0.3 * b); else pc.push(0.3 * b, 0.85 * b, b);
    ps.push(0.25 + R() * 0.45); pt.push(R());
  }
  const pts = makePoints(pos, pc, ps, pt); pts.geometry.setAttribute('aBase', new THREE.Float32BufferAttribute(pb, 2));
  const pm = pts.material; pm.uniforms.uAt = wrapU;
  pm.vertexShader = pm.vertexShader.replace('attribute float aSize;', WRAP + ' attribute float aSize;').replace('vec4(position,1.)', 'vec4(wrapP(position),1.)').replace('smoothstep(1.5,6.,-mv.z);', 'smoothstep(1.5,6.,-mv.z)*vW;');
}

// ---------------------------------------------------------------- one world: the links and far plates for the verse you stand on
// Two worlds exist only while you fly: the one you leave fades out as the next one fades in.
// where lines cross or run side by side the brightest one shows; their light is never added together, so a bundle can't turn into a beam
const BRIGHTEST = { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
const ribbonFrag = `uniform vec3 uTeal; uniform float uTime,uFade; varying float vT,vA,vH,vFog,vG; varying vec3 vC;
  void main(){
    float flow=pow(fract(vT*3.-uTime*.45+vH*17.),7.);
    vec3 c=uTeal*(0.10+0.6*flow);
    float pulse=pow(fract(vT*3.-uTime*.8),5.);
    c=mix(c,vC*(0.95+0.9*pulse),vA);
    gl_FragColor=vec4(c*vFog*uFade*mix(vG,1.,vA),1.); }`;
// many lines meet at the verse you stand on; each one starts dim there and brightens as it leaves, so they never add up to a standing beam
const HOME = 'uniform vec3 uHome; float homeF(vec3 p){ return mix(.07,1.,smoothstep(2.5,24.,distance(p,uHome))); }';
const RIB = `attribute vec3 aA,aM,aB,aCol; attribute vec4 aPar; attribute vec2 aAct; uniform float uH;
  varying float vT,vA,vH,vFog,vG; varying vec3 vC; ${FOG_V}
  vec3 bz(float t){ float u=1.-t; return u*u*aA+2.*u*t*aM+t*t*aB; }
  vec3 bt(float t){ return normalize(2.*(1.-t)*(aM-aA)+2.*t*(aB-aM)+vec3(0.,1e-4,1e-4)); }`;
const tubeBase = (() => {      // t along, angle around
  const S = 20, RAD = 5, p = [], ix = [];
  for (let i = 0; i <= S; i++) for (let j = 0; j <= RAD; j++) { const a = j / RAD * Math.PI * 2; p.push(i / S, Math.cos(a), Math.sin(a)); }
  for (let i = 0; i < S; i++) for (let j = 0; j < RAD; j++) { const a = i * (RAD + 1) + j, b = a + RAD + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  return { p: new THREE.Float32BufferAttribute(p, 3), ix };
})();
const flatBase = (() => { const S = 10, p = [], ix = []; for (let i = 0; i <= S; i++) p.push(i / S, -1, 0, i / S, 1, 0); for (let i = 0; i < S; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } return { p: new THREE.Float32BufferAttribute(p, 3), ix }; })();
const braidBase = (() => { const S = 22, p = []; for (let i = 0; i < S; i++) p.push(i / S, 0, 0, (i + 1) / S, 0, 0); return new THREE.Float32BufferAttribute(p, 3); })();
const ribbonMat = (flat, u) => new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uTeal: { value: C.teal }, uFade: u.uFade, uH: u.uH, uHome: u.uHome }, side: THREE.DoubleSide,
  vertexShader: `${RIB} ${HOME}
    void main(){ float t=position.x; vT=t; vH=aPar.z; vG=aPar.y; vC=aCol; vA=mix(aAct.x,aAct.y,uH);
      vec3 p=bz(t),T=bt(t); float gap=distance(cameraPosition,p),r=min(aPar.x*(1.+vA*.7),gap*(aPar.w>.5?.0016:.0024));
      ${flat ? `vec3 s=normalize(cross(T,cameraPosition-p)); r=max(r,gap*.00075); p+=s*position.y*r;`
      : `vec3 n=normalize(cross(T,vec3(.01,1.,.02))),b=cross(n,T); p+=(n*position.y+b*position.z)*r;`}
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vFog=fogF(mv)*homeF(p)${flat ? "*mix(smoothstep(4.,16.,-mv.z),1.,vA)" : "*mix(aPar.w>.5?0.:.45,1.,smoothstep(aPar.w>.5?15.:8.,aPar.w>.5?20.:24.,-mv.z))"}; }`,
  fragmentShader: ribbonFrag, transparent: true, depthWrite: false, ...BRIGHTEST
});
const braidMat = u => new THREE.ShaderMaterial({
  uniforms: { uTeal: { value: C.teal }, uFade: u.uFade, uHome: u.uHome }, transparent: true, depthWrite: false, ...BRIGHTEST,
  vertexShader: `attribute vec3 aA,aM,aB; attribute vec4 aPar; varying float vB; ${FOG_V} ${HOME}
    void main(){ float t=position.x,u=1.-t; vec3 p=u*u*aA+2.*u*t*aM+t*t*aB; vec3 T=normalize(aB-aA),n=normalize(cross(T,vec3(.01,1.,.02))),b=cross(n,T);
      float len=distance(aA,aB),a=aPar.y+t*len*aPar.z,e=sin(t*3.14159)*aPar.x; p+=n*cos(a)*e+b*sin(a)*e;
      vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vB=aPar.w*fogF(mv)*homeF(p)*smoothstep(15.,22.,-mv.z); }`,
  fragmentShader: `uniform vec3 uTeal; uniform float uFade; varying float vB; void main(){ gl_FragColor=vec4(uTeal*vB*uFade,1.); }`
});
// Fit both near and far plates against the screen and actual controls, even while travelling.
const EDGE_PX = 6;
const fitOf = s => s < 0.5 ? 0 : Math.min(1, s);
const farMat = u => new THREE.ShaderMaterial({       // plates far off: one flat hexagon each, so thousands can stand at once
  uniforms: { uFade: u.uFade, uH: u.uH }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `attribute vec4 aP; attribute vec3 aCol; attribute vec2 aAct; attribute float aFit; uniform float uH,uFade; varying vec2 vQ; varying vec3 vC; varying float vF,vA; ${FOG_V}
    void main(){ vQ=position.xz; vC=aCol; vA=mix(aAct.x,aAct.y,uH); float a=aP.w*.38, b=abs(aP.w)*.26; vec3 q=position; q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z); q=vec3(q.x,q.y*cos(b)-q.z*sin(b),q.y*sin(b)+q.z*cos(b));   // lean towards the path
      vec3 p=q*mix(.2,1.,uFade)*aFit+aP.xyz; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vF=fogF(mv); }`,
  fragmentShader: `uniform float uFade; varying vec2 vQ; varying vec3 vC; varying float vF,vA;
    void main(){ vec2 q=abs(vQ); float d=max(q.x,q.x*.5+q.y*.866)/.866, w=fwidth(d)*1.2;
      float body=1.-smoothstep(2.2-w,2.2+w,d); float rim=smoothstep(1.98-w,2.04,d)*(1.-smoothstep(2.3,2.36+w,d)); float halo=exp(-max(0.,d-2.3)*2.6)*(1.-smoothstep(3.,3.6,d))*(1.-body);
      vec3 c=vec3(.012,.03,.055)*body*vF+vC*(rim*(.35+.75*vA)+halo*(.05+.13*vA)+body*.05*vA)*vF;
      gl_FragColor=vec4(c*uFade,body*.85*uFade); }`
});
const farBase = (() => { const g = new THREE.PlaneGeometry(7.6, 7.6); g.rotateX(-Math.PI / 2); return g; })();
const ia = (a, n) => { const b = new THREE.InstancedBufferAttribute(a instanceof Float32Array ? a : new Float32Array(a), n); return b; };
const plateLines = lineMat(false);

function ribbonMesh(list, flat, u) {
  const n = list.length, A = new Float32Array(n * 3), M = new Float32Array(n * 3), B = new Float32Array(n * 3), K = new Float32Array(n * 3), Q = new Float32Array(n * 4), S = new Float32Array(n * 2);
  list.forEach((l, i) => {
    const [a, m, b] = l.curve; A.set([a.x, a.y, a.z], i * 3); M.set([m.x, m.y, m.z], i * 3); B.set([b.x, b.y, b.z], i * 3);
    const c = C[l.colour]; K.set([c.r, c.g, c.b], i * 3); Q.set([l.rad, l.dim ?? 1, R(), l.seq ? 1 : 0], i * 4);
  });
  const g = new THREE.InstancedBufferGeometry(), base = flat ? flatBase : tubeBase; g.setAttribute('position', base.p); g.setIndex(base.ix);
  g.setAttribute('aA', ia(A, 3)); g.setAttribute('aM', ia(M, 3)); g.setAttribute('aB', ia(B, 3)); g.setAttribute('aCol', ia(K, 3)); g.setAttribute('aPar', ia(Q, 4)); g.setAttribute('aAct', ia(S, 2));
  g.instanceCount = n; const mesh = new THREE.Mesh(g, ribbonMat(flat, u)); mesh.frustumCulled = false; mesh.visible = n > 0; return mesh;
}
const NEAR_MAX = 230;
function makeWorld(key, off) {
  const L = buildLayout(store, BOOK, key, off), at = k => L.nodes.get(k), u = { uFade: { value: 0 }, uH: { value: 1 }, uHome: { value: V(L.nodes.get(key)) } }, W = { L, u, tubes: [], flats: [], group: new THREE.Group(), h: 1 };
  const me = at(key), link = (a, b, o) => ({ a, b, curve: curveOf(at(a), at(b), o.seq), ...o });
  for (let i = 0; i < L.road.length - 1; i++) W.tubes.push(link(L.road[i], L.road[i + 1], { seq: true, colour: 'path', rad: 0.1 }));
  // from the verse you stand on: a line to each verse of the same event or quotation
  const seen = new Set();
  for (const g of L.groups) if (g.direct) for (const r of g.refs) { const own = at(r).road; W.tubes.push(link(key, r, { colour: own ? 'path' : g.colour, rad: (own ? 0.07 : 0.055) * Math.max(0.45, Math.min(1, 11 / g.refs.length)), group: g.id, dim: Math.min(1, 26 / g.refs.length) })); }
  // every other kind: one thread running through all its verses in Bible order, this verse among them
  for (const g of L.groups) if (!g.direct) {
    const all = [...g.refs, key].sort((a, b) => store.node(a).ord - store.node(b).ord);
    for (let i = 0; i < all.length - 1; i++) W.flats.push(link(all[i], all[i + 1], { colour: g.colour, rad: 0.06, group: g.id }));
  }
  // faint lines for the other verses on the path nearby
  const faint = L.pairs.filter(p => p[0] !== key && p[1] !== key).sort((a, b) => Math.abs(a[3] - L.kc) - Math.abs(b[3] - L.kc)).slice(0, 1400);
  const dim = Math.min(1, 420 / Math.max(1, faint.length));      // the more lines there are, the fainter each one
  for (const [a, b, colour] of faint) { const k = a < b ? a + b : b + a; if (seen.has(k)) continue; seen.add(k); W.flats.push(link(a, b, { colour, rad: 0.05, dim })); }
  W.tubeMesh = ribbonMesh(W.tubes, false, u); W.flatMesh = ribbonMesh(W.flats, true, u); W.group.add(W.tubeMesh, W.flatMesh);
  // strands wound around the path and the lines nearest you
  {
    const src = []; let budget = 1500;
    for (const l of [...W.tubes, ...W.flats.filter(l => !l.group)]) { const n = l.seq ? 7 : l.dim < 0.5 ? 1 : 2; if (budget < n) break; budget -= n; for (let s = 0; s < n; s++) src.push(l); }
    const n = src.length, A = new Float32Array(n * 3), M = new Float32Array(n * 3), B = new Float32Array(n * 3), Q = new Float32Array(n * 4);
    src.forEach((l, i) => { const [a, m, b] = l.curve; A.set([a.x, a.y, a.z], i * 3); M.set([m.x, m.y, m.z], i * 3); B.set([b.x, b.y, b.z], i * 3);
      Q.set([(l.seq ? 0.45 : 0.3) + R() * (l.seq ? 0.9 : 0.4), R() * 6.28, 0.15 + R() * 0.35, ((l.seq ? 0.16 : 0.07) + R() * 0.12) * (l.dim ?? 1)], i * 4); });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', braidBase); g.setAttribute('aA', ia(A, 3)); g.setAttribute('aM', ia(M, 3)); g.setAttribute('aB', ia(B, 3)); g.setAttribute('aPar', ia(Q, 4)); g.instanceCount = n;
    const m = new THREE.LineSegments(g, braidMat(u)); m.frustumCulled = false; W.group.add(m); W.braids = m;
  }
  // the nearest verses get full plates, the rest one flat plate each
  const byDist = [...L.nodes.values()].map(e => [Math.hypot(e.x - me.x, e.z - me.z) - (e.near ? 60 : 0), e]).sort((a, b) => a[0] - b[0]);
  W.near = byDist.slice(0, NEAR_MAX).map(x => x[1]); W.far = byDist.slice(NEAR_MAX).map(x => x[1]);
  {
    const n = W.far.length, Pp = new Float32Array(n * 4), K = new Float32Array(n * 3), S = new Float32Array(n * 2);
    W.far.forEach((e, i) => { Pp.set([e.x, e.y + 0.35, e.z, e.lean || 0], i * 4); const c = C[e.kind]; K.set([c.r, c.g, c.b], i * 3); });
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(farBase.index); g.setAttribute('position', farBase.attributes.position); g.setAttribute('aP', ia(Pp, 4)); g.setAttribute('aCol', ia(K, 3)); g.setAttribute('aAct', ia(S, 2)); g.setAttribute('aFit', ia(new Float32Array(n), 1)); g.instanceCount = n;
    W.farMesh = new THREE.Mesh(g, farMat(u)); W.farMesh.frustumCulled = false; W.farMesh.visible = n > 0; W.farMesh.renderOrder = -1; W.group.add(W.farMesh);
  }
  // tie the plates into the background web
  {
    const seg = [], col = [], teal = new THREE.Color(0x19c2b4);
    for (const e of W.near) { const p = V(e); for (const [, , q] of decorNear(p, 26).filter(([, , q]) => Math.abs(q.y - p.y) < 0.45 * Math.hypot(q.x - p.x, q.z - p.z)).slice(0, 4)) sagLine(seg, col, p, q, teal, 0.26 + R() * 0.12); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const m = plateLines.clone(); m.uniforms.uFade = u.uFade; const ls = new THREE.LineSegments(g, m); ls.frustumCulled = false; W.group.add(ls);
  }
  W.tagOrder = W.near.map(e => [Math.hypot(e.x - me.x, e.y - me.y, e.z - me.z), e]).filter(x => x[0] < 80).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  return W;
}
function dropWorld(W) { scene.remove(W.group); W.group.traverse(o => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } }); }
// light the lines and far plates: the chosen thread fully, the others softly
function lightWorld(W, instant) {
  const soft = new Map(W.L.groups.map(g => [g.id, g.direct ? Math.max(0.5, Math.min(1, 1.25 - g.refs.length * 0.032)) : 1]));   // a wide fan is a little quieter than a few lines
  const mix = (S, i, to) => { const now = S[i * 2] + (S[i * 2 + 1] - S[i * 2]) * W.h; S[i * 2] = instant ? to : now; S[i * 2 + 1] = to; };
  for (const [mesh, list] of [[W.tubeMesh, W.tubes], [W.flatMesh, W.flats]]) {
    const at = mesh.geometry.attributes.aAct; list.forEach((l, i) => mix(at.array, i, l.seq ? (l.a === current || l.b === current ? 1 : 0) : !l.group ? 0 : l.group === thread ? soft.get(l.group) : 0.3 * soft.get(l.group))); at.needsUpdate = true;
  }
  const g = W.L.groups.find(g => g.id === thread), on = new Set(g ? g.refs : []), at = W.farMesh.geometry.attributes.aAct, k = W.farMesh.geometry.attributes.aCol;
  W.far.forEach((e, i) => { mix(at.array, i, on.has(e.key) ? 1 : W.L.connected.has(e.key) ? 0.45 : 0.12); const c = C[on.has(e.key) ? g.colour : e.kind]; k.array.set([c.r, c.g, c.b], i * 3); });
  at.needsUpdate = k.needsUpdate = true; W.h = instant ? 1 : 0;
}

// ---------------------------------------------------------------- plates near you
const HEX_R = 2.1, CAP = NEAR_MAX * 2;
function hexShape(r) { const s = new THREE.Shape(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; const x = Math.cos(a) * r, y = Math.sin(a) * r; k ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); return s; }
const bodyGeo = new THREE.ExtrudeGeometry(hexShape(HEX_R), { depth: 0.3, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.14, bevelSegments: 2 }); bodyGeo.rotateX(-Math.PI / 2);
const rimShape = hexShape(2.31); rimShape.holes.push(hexShape(2.2));
const rimGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.3, bevelEnabled: false }); rimGeo.rotateX(-Math.PI / 2); rimGeo.translate(0, 0.02, 0);
const topRimShape = hexShape(2.05); topRimShape.holes.push(hexShape(1.93));
const topRimGeo = new THREE.ShapeGeometry(topRimShape); topRimGeo.rotateX(-Math.PI / 2); topRimGeo.translate(0, 0.395, 0);
const goldMat = new THREE.MeshStandardMaterial({ color: 0xc99a42, metalness: 1, roughness: 0.32, emissive: 0x5a3606, emissiveIntensity: 0.22 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x18304a, metalness: 0.55, roughness: 0.16, emissive: 0x06121e, emissiveIntensity: 1 });
const goldPlates = new THREE.InstancedMesh(bodyGeo, goldMat, CAP), darkPlates = new THREE.InstancedMesh(bodyGeo, darkMat, CAP);
const rims = new THREE.InstancedMesh(rimGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), CAP);
const topRims = new THREE.InstancedMesh(topRimGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, transparent: true, opacity: 0.9 }), CAP);
for (const m of [goldPlates, darkPlates, rims, topRims]) { m.frustumCulled = false; m.count = 0; scene.add(m); }
{ const w = new THREE.Color(1, 1, 1); for (let i = 0; i < CAP; i++) { rims.setColorAt(i, w); topRims.setColorAt(i, w); } }
const glow = makePoints(new Float32Array(CAP * 3), new Float32Array(CAP * 3), new Float32Array(CAP), new Float32Array(CAP)); glow.geometry.setDrawRange(0, 0);

let slots = [], slotAt = new Map(), morph = 1, plateDirty = true;
const smooth = t => t * t * (3 - 2 * t);
const slotPos = (s, v = new THREE.Vector3()) => v.lerpVectors(s.p0, s.p1, smooth(morph));
const slotGrow = s => s.g0 + (s.g1 - s.g0) * smooth(morph);
function setSlots(W, instant) {
  const old = slotAt, list = [], here = W.L.nodes.get(W.L.key);
  for (const e of W.near) {
    const o = old.get(e.key), p1 = V(e); let p0 = p1, g0 = instant ? 1 : 0, S = 1, rim = C[e.kind].clone().multiplyScalar(0.3);
    if (o) { const q = slotPos(o); S = o.S; rim = o.rim; if (q.distanceTo(p1) < 60) { p0 = q; g0 = slotGrow(o); } }
    list.push({ key: e.key, e, p0, p1, g0, g1: 1, S, ST: 1, rim, rimT: rim.clone(), glow: [0, 0, 0, 5], clear: o?.clear ?? 1 });
  }
  const keep = new Set(list.map(s => s.key));
  if (!instant) for (const o of slots) if (!keep.has(o.key) && list.length < CAP && slotGrow(o) > 0.05) { const q = slotPos(o); if (q.distanceTo(here) < 260) list.push({ ...o, p0: q, p1: q, g0: slotGrow(o), g1: 0 }); }
  slots = list; slotAt = new Map(list.map(s => [s.key, s])); morph = instant ? 1 : 0; plateDirty = true;
}
const LEAN = [-1, 0, 1].map(s => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.abs(s) * 0.26, 0, s * 0.38, 'XYZ')));
const tmpM = new THREE.Matrix4(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
function placePlates() {
  let a = 0, b = 0; const gp = glow.geometry.attributes.position.array, gc = glow.geometry.attributes.color.array, gs = glow.geometry.attributes.aSize.array;
  slots.forEach((s, i) => {
    const g = slotGrow(s), k = Math.max(0.001, s.S * g * (s.clear ?? 1) * (s.fit ?? 1)); slotPos(s, tmpP); tmpS.set(k, k, k); tmpM.compose(tmpP, LEAN[(s.e.lean || 0) + 1], tmpS);
    if (s.e.road) goldPlates.setMatrixAt(a++, tmpM); else darkPlates.setMatrixAt(b++, tmpM);
    rims.setMatrixAt(i, tmpM); topRims.setMatrixAt(i, tmpM);
    gp.set([tmpP.x, tmpP.y - 0.1, tmpP.z], i * 3); { const q = g * (s.clear ?? 1) * (s.fit ?? 1); gc.set([s.glow[0] * q, s.glow[1] * q, s.glow[2] * q], i * 3); } gs[i] = s.glow[3];
  });
  goldPlates.count = a; darkPlates.count = b; rims.count = topRims.count = slots.length; glow.geometry.setDrawRange(0, slots.length);
  for (const m of [goldPlates, darkPlates, rims, topRims]) m.instanceMatrix.needsUpdate = true;
  for (const n of ['position', 'color', 'aSize']) glow.geometry.attributes[n].needsUpdate = true;
  plateDirty = false;
}

// the gold line left behind on the last stretch you travelled
const goldTrail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({
  uniforms: { uTime: U.uTime, uG: { value: 0 }, uGold: { value: C.path }, uFade: { value: 1 } },
  vertexShader: `varying float vT,vF; ${FOG_V} void main(){ vT=uv.x; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vF=fogF(mv); }`,
  fragmentShader: `uniform float uTime,uG,uFade; uniform vec3 uGold; varying float vT,vF;
    void main(){ float gp=uG*1.06; float g=1.-smoothstep(gp-.05,gp,vT); gl_FragColor=vec4(uGold*(1.+1.4*pow(fract(vT*5.-uTime*1.4),4.))*g*vF*uFade,1.); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
}));
goldTrail.frustumCulled = false; goldTrail.visible = false; scene.add(goldTrail);

// a low, still glow under the plate you stand on
const ripple = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.ShaderMaterial({
  uniforms: { uCol: { value: C.path.clone() } },
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 uCol; varying vec2 vUv; void main(){ float r=length(vUv-.5)*2.; float g=1.-smoothstep(.3,1.,r); gl_FragColor=vec4(uCol*g*g*.32,1.); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
}));
ripple.rotation.x = -Math.PI / 2; scene.add(ripple);

// ---------------------------------------------------------------- speed streaks + gold trail
const STREAKS = 170;
const streakPos = new Float32Array(STREAKS * 6), streakCol = new Float32Array(STREAKS * 6), streakD = [];
for (let i = 0; i < STREAKS; i++) {
  const a = R() * Math.PI * 2, r = 3 + R() * 9; streakD.push({ x: Math.cos(a) * r * 1.5, y: Math.sin(a) * r * 0.85, z: -R() * 90, len: 4 + R() * 12, sp: 0.6 + R() * 0.8 });
  const c = R() < 0.25 ? [1, 0.8, 0.45] : [0.7, 1, 0.97]; const b = 0.35 + R() * 0.45;
  streakCol.set([c[0] * b, c[1] * b, c[2] * b, 0, 0, 0], i * 6);
}
const streakGeo = new THREE.BufferGeometry();
streakGeo.setAttribute('position', new THREE.BufferAttribute(streakPos, 3));
streakGeo.setAttribute('color', new THREE.BufferAttribute(streakCol, 3));
const streakMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
const streaks = new THREE.LineSegments(streakGeo, streakMat); streaks.frustumCulled = false; camera.add(streaks);

const TRAIL = 1600;
const trailPos = new Float32Array(TRAIL * 3), trailCol = new Float32Array(TRAIL * 3), trailSize = new Float32Array(TRAIL), trailTw = new Float32Array(TRAIL);
const trailV = new Float32Array(TRAIL * 3), trailLife = new Float32Array(TRAIL), trailMax = new Float32Array(TRAIL).fill(1);
let trailHead = 0;
const trail = makePoints(trailPos, trailCol, trailSize, trailTw);
function emit(p, n, spread, gold = true) {
  for (let k = 0; k < n; k++) {
    const i = trailHead = (trailHead + 1) % TRAIL;
    trailPos[i * 3] = p.x + (R() - 0.5) * spread; trailPos[i * 3 + 1] = p.y + (R() - 0.5) * spread * 0.6; trailPos[i * 3 + 2] = p.z + (R() - 0.5) * spread;
    trailV[i * 3] = (R() - 0.5) * 1.2; trailV[i * 3 + 1] = (R() - 0.2) * 0.9; trailV[i * 3 + 2] = (R() - 0.5) * 1.2;
    trailMax[i] = trailLife[i] = 0.8 + R() * 1.6; trailTw[i] = gold ? (R() < 0.8 ? 1 : 0.5) : 0;
    trailSize[i] = 0.07 + R() * 0.2;
  }
}
function stepTrail(dt) {
  for (let i = 0; i < TRAIL; i++) {
    if (trailLife[i] <= 0) { trailCol[i * 3] = trailCol[i * 3 + 1] = trailCol[i * 3 + 2] = 0; continue; }
    trailLife[i] -= dt; const f = Math.max(0, trailLife[i] / trailMax[i]);
    trailPos[i * 3] += trailV[i * 3] * dt; trailPos[i * 3 + 1] += trailV[i * 3 + 1] * dt; trailPos[i * 3 + 2] += trailV[i * 3 + 2] * dt;
    const g = trailTw[i];
    const b = f * 0.85;
    if (g > 0.9) { trailCol[i * 3] = b; trailCol[i * 3 + 1] = 0.72 * b; trailCol[i * 3 + 2] = 0.3 * b; }
    else if (g > 0.4) { trailCol[i * 3] = b; trailCol[i * 3 + 1] = 0.92 * b; trailCol[i * 3 + 2] = 0.7 * b; }
    else { trailCol[i * 3] = 0.3 * b; trailCol[i * 3 + 1] = b; trailCol[i * 3 + 2] = 0.9 * b; }
  }
  trail.geometry.attributes.position.needsUpdate = trail.geometry.attributes.color.needsUpdate = true;
  trail.geometry.attributes.aSize.needsUpdate = trail.geometry.attributes.aTw.needsUpdate = true;
}

// ---------------------------------------------------------------- state + camera moves
// travel only by the path controls and the list of a thread's verses; open and close only by each verse's own buttons;
// cards stay open while travelling
const REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
let current = startKey, thread = null, mode = 'intro', anim = null, speed = 0, busy = false, W = null, oldW = null, morphDur = 1, morphT0 = 0;
const been = [];                 // verses passed through, for Go back
const fovBase = 56;
const open = new Map();          // verse -> { card, k }
const label = k => store.node(k).label, num = n => n.toLocaleString('en-US');
const where = k => { const s = slotAt.get(k); if (s && s.g1) return slotPos(s); const e = W.L.nodes.get(k); return e ? V(e) : null; };
const groupNow = () => W.L.groups.find(g => g.id === thread);
const kindOf = k => { if (W.L.nodes.get(k)?.road) return 'path'; const g = groupNow(); if (k !== current && g && g.refs.includes(k)) return g.colour; return W.L.nodes.get(k)?.kind ?? 'path'; };

function fwd() {
  const { kc, off } = W.L, n = BOOK.seq.length, a = roadAt(Math.max(0, kc - 1) * SP), b = roadAt(Math.min(n - 1, kc + 1) * SP);
  return n < 2 ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
}
function idlePose() {
  const f = fwd(), p = V(W.L.nodes.get(current));
  return { cam: p.clone().addScaledVector(f, -15).add(new THREE.Vector3(0, 9.5, 0)), tgt: p.clone().addScaledVector(f, 13).add(new THREE.Vector3(0, -0.5, 0)) };
}
function extrap(cu, u, len) {
  if (u >= 0 && u <= 1) return cu.getPointAt(u);
  const e = u < 0 ? 0 : 1, p = cu.getPointAt(e), t = cu.getTangentAt(e);
  return p.addScaledVector(t, (u - e) * len);
}
// keep following the thread you are on when the next verse carries it too; otherwise start on the same event, or the first kind listed
function pickThread(L) {
  const twin = thread && (thread.startsWith('q-') ? 'b-' : thread.startsWith('b-') ? 'q-' : '') + thread.slice(2);
  const g = L.groups.find(g => g.id === thread) || L.groups.find(g => g.id === twin) || L.groups.find(g => g.kind === 'Parallels') || L.groups[0];
  thread = g ? g.id : null;
}
async function travelTo(j, opts = {}) {
  if (anim || busy || j === current) return;
  const code = j.slice(0, 3); let B = BOOK;
  if (code !== BOOK.code) {
    busy = true; const slow = setTimeout(() => { hereEl.querySelector('small').textContent = 'Opening ' + store.names.get(code) + '…'; }, 250);
    try { B = await store.book(code); } catch (e) { fail(store.names.get(code) + ' could not be loaded. Check your connection and try again.'); setTimeout(() => { $('err').style.display = 'none'; }, 5000); return; }
    finally { busy = false; clearTimeout(slow); updateHere(); }
  }
  const from = current, a = where(from), k = B.at.get(j), known = W.L.nodes.get(j), side = store.node(j).ord < store.node(from).ord ? -1 : 1;
  let off = W.L.off;
  if (!(known && known.road)) {
    let p = known ? V(known) : null;
    if (!p) p = code === BOOK.code ? a.clone().add(new THREE.Vector3(0, 0, -side * Math.min(260, Math.abs(k - W.L.kc) * SP))) : a.clone().add(new THREE.Vector3(side * 190, 0, -120));
    const r = roadAt(k * SP); off = { x: p.x - r.x, z: p.z - r.z };
  }
  if (!opts.back) { been.push(from); if (been.length > 500) been.shift(); }
  const joined = W.L.connected.has(j) || (B === BOOK && Math.abs(k - W.L.kc) === 1), seq = B === BOOK && Math.abs(k - W.L.kc) === 1;
  BOOK = B; current = j;
  const N = makeWorld(j, off); pickThread(N.L);
  if (oldW) dropWorld(oldW);
  oldW = W; W = N; scene.add(W.group); setSlots(W, false); lightWorld(W, true);
  const b = V(W.L.nodes.get(j)); let cu;
  if (joined) cu = new THREE.QuadraticBezierCurve3(...curveOf({ key: from, x: a.x, y: a.y, z: a.z, road: W.L.nodes.get(from)?.road }, W.L.nodes.get(j), seq).map(V));
  else { const s = a.clone().setY(a.y + 0.3), t = b.clone().setY(b.y + 0.3), m = s.clone().add(t).multiplyScalar(0.5); m.y += Math.min(24, s.distanceTo(t) * 0.12); cu = new THREE.QuadraticBezierCurve3(s, m, t); }
  const len = cu.getLength();
  anim = { cu, len, t: 0, t0: performance.now(), dur: THREE.MathUtils.clamp(0.75 + len / 60, 0.9, 1.5), fromCam: camera.position.clone(), fromTgt: controls.target.clone(), end: idlePose() };
  morphDur = anim.dur; morphT0 = anim.t0;
  goldTrail.geometry.dispose(); goldTrail.geometry = new THREE.TubeGeometry(cu, 40, 0.1, 5, false); goldTrail.material.uniforms.uG.value = 0; goldTrail.material.uniforms.uFade.value = 1; goldTrail.visible = true;
  mode = 'travel'; controls.enabled = false;
  setHighlights(); updatePad(); updateKey();
}
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const sstep = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
let lastU = 0;
function stepAnim() {
  // timed by the clock, so slow frames on the tablet don't stretch the move
  const A = anim, now = performance.now(), dt = Math.min(0.1, Math.max(1e-3, (now - (A.last || A.t0)) / 1000));
  A.last = now; A.t = (now - A.t0) / 1000; const s = Math.min(A.t / A.dur, 1), u = ease(s);
  const lag = 6 / A.len, lead = 10 / A.len, h = 1.9;
  const camP = extrap(A.cu, u - lag, A.len).add(new THREE.Vector3(0, h, 0));
  const tgtP = extrap(A.cu, u + lead, A.len).add(new THREE.Vector3(0, -0.4, 0));
  const w0 = 1 - sstep(0, 0.22, s), w1 = sstep(0.55, 1, s);
  camera.position.copy(camP).lerp(A.fromCam, w0).lerp(A.end.cam, w1);
  controls.target.copy(tgtP).lerp(A.fromTgt, w0).lerp(A.end.tgt, w1);
  const pt = A.cu.getPointAt(Math.min(1, Math.max(0, u)));
  speed = THREE.MathUtils.clamp((u - lastU) / Math.max(dt, 1e-3) * A.dur / 2.6, 0, 1.2) * (1 - w1 * 0.8);
  if (u > 0.02 && u < 0.99) { emit(pt, Math.ceil(dt * 380 * Math.min(1, speed + 0.2)), 0.9); emit(pt, Math.ceil(dt * 60), 1.6, false); }
  goldTrail.material.uniforms.uG.value = Math.max(goldTrail.material.uniforms.uG.value, u);
  lastU = u;
  if (s >= 1) { goldTrail.material.uniforms.uG.value = 1.05; anim = null; lastU = 0; speed = 0; controls.enabled = true; mode = 'idle'; readAhead(); }
}
// fetch the words and connections one step ahead, so opening and travelling don't wait
async function readAhead() {
  const at = current, full = new Set(Object.values(pad).map(el => el.dataset.to?.slice(0, 3)).filter(Boolean)), text = new Set(W.tagOrder.map(e => e.key.slice(0, 3)));
  try { for (const b of full) { await store.book(b); if (current !== at) return; } for (const b of text) { await store.text(b); if (current !== at) return; } } catch (e) { /* tried again when it is needed */ }
}
function stepMorph() {
  if (morph >= 1) return;
  morph = Math.min(1, (performance.now() - morphT0) / 1000 / morphDur); plateDirty = true;
  const f = sstep(0.05, 0.65, morph); W.u.uFade.value = f;
  if (oldW) { oldW.u.uFade.value = 1 - f; if (f >= 1) { dropWorld(oldW); oldW = null; } }
  if (morph >= 1) { slots = slots.filter(s => s.g1 > 0); slotAt = new Map(slots.map(s => [s.key, s])); for (const s of slots) { s.p0 = s.p1; s.g0 = 1; } }
}

// which verse each path control leads to: forward and back along the book, left and right along the thread you have chosen
function target(dir) {
  const { kc } = W.L;
  if (dir === 'up') return BOOK.seq[kc + 1] ?? null;
  if (dir === 'dn') return BOOK.seq[kc - 1] ?? null;
  const g = groupNow(); if (!g) return null;
  if (!g.direct) { const me = store.node(current).ord; if (dir === 'R') return g.refs.find(r => store.node(r).ord > me) ?? null; return g.refs.findLast(r => store.node(r).ord < me) ?? null; }
  const f = fwd(), r = new THREE.Vector3(-f.z, 0, f.x), here = W.L.nodes.get(current);
  let best = null, bestS = Infinity;
  for (const j of g.refs) {
    const e = W.L.nodes.get(j); if (e.road) continue;
    const d = new THREE.Vector3(e.x - here.x, 0, e.z - here.z), side = d.dot(r); if (dir === 'L' ? side > -0.5 : side < 0.5) continue;
    const s = Math.abs(d.dot(f)) + Math.abs(side) * 0.1; if (s < bestS) { bestS = s; best = j; }
  }
  return best;
}
const pad = { up: $('bUp'), dn: $('bDn'), L: $('bL'), R: $('bR') }, hereEl = $('here');
const DIRWORD = { up: 'Forward', dn: 'Back', L: 'Left', R: 'Right' };
function updatePad() {
  for (const [k, el] of Object.entries(pad)) {
    const t = target(k); el.dataset.to = t ?? '';
    el.disabled = t == null; el.querySelector('span').textContent = t == null ? DIRWORD[k] : label(t);
    el.setAttribute('aria-label', t == null ? DIRWORD[k] + ', nothing that way' : DIRWORD[k] + ' to ' + label(t));
  }
  const c = groupNow()?.colour ?? 'path'; for (const k of ['L', 'R']) pad[k].style.setProperty('--c', RGB[c]);
  $('start').disabled = current === startKey; $('goback').disabled = !been.length;
  updateHere();
}
function updateHere() {
  const isOpen = open.has(current);
  hereEl.style.setProperty('--c', RGB.path); hereEl.style.setProperty('--t', TXT.path);
  hereEl.querySelector('small').textContent = 'You are at ' + label(current);
  hereEl.querySelector('span').textContent = isOpen ? 'Close' : 'Open';
  hereEl.classList.toggle('close', isOpen);
  hereEl.setAttribute('aria-label', (isOpen ? 'Close ' : 'Open ') + label(current));
}
hereEl.addEventListener('click', () => open.has(current) ? closeVerse(current) : openVerse(current));
for (const el of Object.values(pad)) el.addEventListener('click', () => { if (el.dataset.to) travelTo(el.dataset.to); });
window.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (!$('list').hidden) closeList(); else window.leave3d(); return; }
  const m = { ArrowUp: 'up', ArrowDown: 'dn', ArrowLeft: 'L', ArrowRight: 'R' }[e.key]; if (m && $('list').hidden && pad[m].dataset.to) travelTo(pad[m].dataset.to);
});
$('start').addEventListener('click', () => travelTo(startKey));
$('goback').addEventListener('click', () => { if (anim || busy || !been.length) return; const k = been.pop(); travelTo(k, { back: true }); });

// ---------------------------------------------------------------- the colour key, which is also where you choose a thread to follow
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const title = g => g.name ? g.words + ': ' + g.name : g.words;
const verses = n => num(n) + (n === 1 ? ' verse' : ' verses');
function updateKey() {
  $('keyAt').textContent = 'Connected to ' + label(current);
  $('path').textContent = store.names.get(BOOK.code) + ', verse by verse (the path)';
  const box = $('threads'); box.textContent = '';
  for (const g of W.L.groups) {
    const b = el('button', g.id === thread ? 'on' : ''); b.type = 'button'; b.style.setProperty('--c', RGB[g.colour]); b.setAttribute('aria-pressed', g.id === thread);
    b.append(el('i'), el('span', '', title(g)), el('b', '', num(g.refs.length)));
    b.addEventListener('click', () => { thread = g.id; lightWorld(W); setHighlights(); updatePad(); updateKey(); }); box.append(b);
  }
  if (!W.L.groups.length) box.append(el('p', '', 'No connections are recorded for this verse.'));
  const g = groupNow(), all = $('all'); all.hidden = !g; if (g) { all.textContent = 'See ' + (g.refs.length === 1 ? 'the verse' : 'all ' + verses(g.refs.length)); all.style.setProperty('--c', RGB[g.colour]); }
  const on = box.querySelector('.on'); if (on) box.scrollTop = Math.max(0, on.offsetTop - box.clientHeight / 2);
  layout();
}
$('keyTop').addEventListener('click', () => { folded = false; const s = document.body.classList.toggle('nokey'); $('keyTop').setAttribute('aria-expanded', !s); layout(); });
if (Math.min(innerWidth, innerHeight) < 600) { document.body.classList.add('nokey'); $('keyTop').setAttribute('aria-expanded', false); }

// with cards open on an upright screen the key folds away, so the verse and its card both fit; it comes back when the cards are closed
let folded = false;
function foldKey(on) {
  const b = document.body.classList; if (on) { if (innerHeight <= innerWidth || b.contains('nokey')) return; folded = true; } else { if (!folded) return; folded = false; }
  b.toggle('nokey', on); $('keyTop').setAttribute('aria-expanded', !on);
}
// every verse of the chosen thread, by book; tapping one travels there
function openList() {
  const g = groupNow(); if (!g) return; const body = $('listBody'); body.textContent = '';
  $('list').style.setProperty('--c', RGB[g.colour]); $('listTitle').textContent = title(g);
  $('listSub').textContent = verses(g.refs.length) + ', in Bible order. Tap one to travel there.';
  let code = '', box = null; const n = new Map(); for (const r of g.refs) n.set(r.slice(0, 3), (n.get(r.slice(0, 3)) || 0) + 1);
  for (const r of g.refs) {
    const v = store.node(r);
    if (v.b !== code) { code = v.b; body.append(el('h3', '', store.names.get(code) + ' · ' + num(n.get(code)))); box = el('div', 'refs'); body.append(box); }
    const b = el('button', '', v.c + ':' + v.v); b.type = 'button'; b.dataset.to = r; b.setAttribute('aria-label', v.label); box.append(b);
  }
  $('list').hidden = false; body.scrollTop = 0; $('listX').focus({ preventScroll: true });
}
function closeList() { $('list').hidden = true; }
$('all').addEventListener('click', openList); $('listX').addEventListener('click', closeList);
$('listBody').addEventListener('click', e => { const to = e.target.dataset?.to; if (to) { closeList(); travelTo(to); } });

// ---------------------------------------------------------------- open / close: each verse's own buttons only
// open and close are a genie's poof: a quick burst of light with the card already in it, and on Close the card bursts back into light
const panel = $('panel');
const flyCv = document.getElementById('fly'), flyCx = flyCv.getContext('2d');
let puffs = [], flyDirty = false;
const PUFF_T = 0.42;             // seconds a burst lasts
const pending = new Set();
// every open card shows its whole verse, and they share the room there is: side by side, or stacked where that is better.
// words start large and get smaller only as far as 15px; if that is still not enough, the group slides and says so. No card is ever cut or scrolls by itself.
const moreEl = $('more');
function fitCards() {
  const cards = [...panel.querySelectorAll('.card.on')], n = cards.length, W = innerWidth, H = innerHeight, wide = W > H, st = document.documentElement.style;
  moreEl.hidden = true; if (!n) { st.removeProperty('--ph'); return; }
  const phone = W <= 560, gap = n > 1 && Math.min(W, H) < 700 ? 7 : 10, side = wide ? 4 : 8, room = panel.clientWidth - side * 2;
  const most = Math.max(H * (phone && H < 560 ? 0.25 : 0.3), wide ? H - 64 - Math.min(150, H * 0.27) : H - pad.up.parentNode.offsetHeight - 34 - (phone ? 104 : 62) - (phone ? 70 : 110)), pref = Math.min(most, wide ? Math.min(H * 0.46, 380) : H * 0.4);
  panel.style.gap = gap + 'px'; panel.style.maxHeight = 'none';
  const lay = (fs, c) => {
    const w = Math.min((room - gap * (c - 1)) / c, wide ? 340 : c === 1 ? 560 : 400);
    panel.style.gridTemplateColumns = `repeat(${c}, ${Math.floor(w)}px)`; for (const k of cards) k.style.setProperty('--fs', fs + 'px');
    return panel.offsetHeight;
  };
  const best = fs => { let r = null; for (let c = 1; c <= n; c++) { if (c > 1 && (room - gap * (c - 1)) / c < fs * 10.8) break; const h = lay(fs, c); if (!r || h < r.h - 1) r = { fs, c, h }; } return r; };
  let pick = null;
  for (const [fs, cap] of [[19, pref], [18, pref], [17, pref], [16, pref], [phone ? 16 : 18, most], [phone ? 16 : 17, most], [16, most], [15, most]]) { pick = best(fs); if (pick.h <= cap) break; }
  lay(pick.fs, pick.c);
  const over = pick.h > most + 1, h = Math.floor(Math.min(pick.h, most)); panel.style.maxHeight = h + 'px'; st.setProperty('--ph', h + (over && !wide ? 30 : 0) + 'px');
  if (over) { moreEl.hidden = false; moreEl.textContent = n + ' verses open. Slide the cards to see them all.'; const r = panel.getBoundingClientRect(); moreEl.style.left = Math.max(8, Math.min(r.left + 6, W - moreEl.offsetWidth - 8)) + 'px'; moreEl.style.top = (r.top - moreEl.offsetHeight) + 'px'; }
}
panel.addEventListener('scroll', () => layout());
async function openVerse(i) {
  if (open.has(i) || pending.has(i)) return;
  pending.add(i); let words = 'This verse could not be loaded. Close it and try again.';
  try { words = (await store.text(i.slice(0, 3))).words.get(i); } catch (e) { /* the card says so */ } finally { pending.delete(i); }
  const k = kindOf(i);
  const card = document.createElement('div'); card.className = 'card on';
  card.style.setProperty('--c', RGB[k]); card.style.setProperty('--t', TXT[k]);
  const top = document.createElement('div'); top.className = 'top';
  const ref = document.createElement('div'); ref.className = 'ref'; ref.textContent = label(i);
  const cl = document.createElement('button'); cl.type = 'button'; cl.textContent = 'Close'; cl.addEventListener('click', () => closeVerse(i));
  top.append(ref, cl);
  const rule = document.createElement('div'); rule.className = 'rule';
  const txt = document.createElement('div'); txt.className = 'txt'; txt.textContent = words;   // full verse text, as in the app
  card.append(top, rule, txt);
  panel.prepend(card); panel.scrollTop = 0;
  open.set(i, { card, k });
  document.body.classList.add('cards');
  foldKey(true); fitCards(); setTimeout(layout, 260);
  const at = where(i); if (at) emit(at.add(new THREE.Vector3(0, 0.5, 0)), 90, 2.5);          // a spark on the verse's own plate
  puff(card.getBoundingClientRect(), RGB[k], true);
  setHighlights(); updateHere(); layout();
}
function closeVerse(i) {
  const o = open.get(i); if (!o) return;
  const card = o.card, r = card.getBoundingClientRect();
  open.delete(i);
  card.classList.remove('on'); card.classList.add('poof'); document.body.append(card);      // it bursts where it was, while the others close up
  Object.assign(card.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  puff(r, RGB[o.k], false);
  setTimeout(() => card.remove(), 200);
  if (!open.size) { document.body.classList.remove('cards'); foldKey(false); }
  fitCards(); setHighlights(); updateHere(); layout();
}
// one burst of light over a card's area: in = the card appears inside it, out = the card breaks up into it
function puff(r, rgb, isIn) {
  if (!r.width || REDUCED) return;
  const n = quality === 0 ? 60 : quality === 1 ? 110 : 170, parts = [];
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let m = 0; m < n; m++) {
    const x = r.left + R() * r.width, y = r.top + R() * r.height;
    const dx = x - cx, dy = y - cy, sp = (isIn ? 40 : 90) + R() * (isIn ? 80 : 160);
    const len = Math.hypot(dx, dy) || 1;
    parts.push({ x, y, vx: dx / len * sp + (R() - 0.5) * 40, vy: dy / len * sp - R() * 30, life: 0.22 + R() * 0.2, sz: 1.2 + R() * 2.2, wh: R() < 0.4 });
  }
  puffs.push({ t0: performance.now(), rgb, parts, isIn });
}
function drawFlights() {
  if (!puffs.length) { if (flyDirty) { flyCx.clearRect(0, 0, flyCv.width, flyCv.height); flyDirty = false; } return; }
  if (flyCv.width !== innerWidth || flyCv.height !== innerHeight) { flyCv.width = innerWidth; flyCv.height = innerHeight; }
  flyCx.clearRect(0, 0, flyCv.width, flyCv.height); flyDirty = true;
  flyCx.globalCompositeOperation = 'lighter';
  const now = performance.now();
  puffs = puffs.filter(f => (now - f.t0) / 1000 < PUFF_T);
  for (const f of puffs) {
    const tau = (now - f.t0) / 1000;
    for (const q of f.parts) {
      const u = tau / q.life; if (u >= 1) continue;
      const ease = 1 - Math.pow(1 - u, 2);                       // fast out, then slowing as it fades
      const x = q.x + q.vx * q.life * ease, y = q.y + q.vy * q.life * ease;
      const a = (f.isIn ? Math.min(1, u * 8) : 1) * (1 - u) * (1 - u);
      const rad = q.sz * (1 + u);
      const gr = flyCx.createRadialGradient(x, y, 0, x, y, rad * 3);
      const col = q.wh ? '255,255,255' : f.rgb;
      gr.addColorStop(0, `rgba(${col},${(0.95 * a).toFixed(3)})`); gr.addColorStop(1, `rgba(${col},0)`);
      flyCx.fillStyle = gr; flyCx.fillRect(x - rad * 3, y - rad * 3, rad * 6, rad * 6);
    }
  }
}
// ---------------------------------------------------------------- highlights: where you stand, its connections, and the open verses
function setHighlights() {
  const g = groupNow(), on = new Set(g ? g.refs : []);
  for (const s of slots) {
    const i = s.key, road = s.e.road, base = C[s.e.kind]; let c = base.clone(), a = 0.16, gs = 5, sc = 1, gc = base;
    if (i === current) { c.copy(C.path).multiplyScalar(1.2); a = 0.26; gs = 8; sc = 1.35; gc = C.path; }
    else if (open.has(i)) { c.multiplyScalar(1.3); a = 0.32; gs = 8; sc = 1.2; }
    else if (on.has(i)) { gc = road ? C.path : C[g.colour]; c.copy(gc).multiplyScalar(0.95); a = 0.24; gs = 6; }
    else if (W.L.connected.has(i)) { c.multiplyScalar(0.6); a = 0.18; }
    else c.multiplyScalar(road ? 0.7 : 0.45);
    s.rimT.copy(c); s.ST = sc; s.glow = [gc.r * a, gc.g * a, gc.b * a, gs];
  }
  plateDirty = true; ripple.material.uniforms.uCol.value.copy(C.path);
}

// ---------------------------------------------------------------- verse tags: the name and that verse's own Open / Close, never over other words
const tagsEl = $('tags'), tagEls = new Map();
function tagFor(i) {
  let el = tagEls.get(i); if (el) return el;
  el = document.createElement('div'); el.className = 'tag';
  el.style.setProperty('--c', '0,0,0');
  const r = document.createElement('span'); r.className = 'r'; r.textContent = label(i);
  const b = document.createElement('button'); b.type = 'button';
  b.addEventListener('click', () => open.has(i) ? closeVerse(i) : openVerse(i));
  el.append(r, b); tagsEl.appendChild(el); tagEls.set(i, el); return el;
}
const hit = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
let blockRects = [], tagsDue = true;
function blockers() {
  const out = ['key', 'top', 'pad'].map(id => document.getElementById(id)).filter(el => el && getComputedStyle(el).display !== 'none').map(el => el.getBoundingClientRect());
  for (const c of panel.querySelectorAll('.card')) { const r = c.getBoundingClientRect(); if (r.width) out.push(r); }
  return out;
}
const tmpV = new THREE.Vector3(), tmpQ = new THREE.Vector3();
// which 8px squares of the screen a lit thread crosses, worked out again whenever the view has settled somewhere new
const CELL = 8, tmap = { w: 0, h: 0, on: new Uint8Array(0), far: new Uint8Array(0), key: '', at: 0 };
function mapThreads() {
  const now = performance.now(); if (anim) { tmap.key = ''; tmap.w = 0; return; } if (now - tmap.at < 250) { tagsDue = true; return; }
  const c = camera.matrixWorld.elements, key = [c[12], c[13], c[14], c[8], c[9], offY / 10, innerWidth, innerHeight].map(n => n.toFixed(2)).join() + current; if (key === tmap.key) return;
  tmap.key = key; tmap.at = now; tmap.w = Math.ceil(innerWidth / CELL); tmap.h = Math.ceil(innerHeight / CELL); const n = tmap.w * tmap.h;
  if (tmap.on.length < n) { tmap.on = new Uint8Array(n); tmap.far = new Uint8Array(n); } else { tmap.on.fill(0); tmap.far.fill(0); }
  for (const [i, e] of W.far.entries()) {                                                       // the squares covered by plates far off
    const fit = W.farMesh.geometry.attributes.aFit.array[i]; if (!fit) continue;
    tmpQ.set(e.x, e.y + 0.35, e.z).applyMatrix4(camera.matrixWorldInverse); const d = -tmpQ.z; if (d < 1) continue; tmpQ.applyMatrix4(camera.projectionMatrix); if (Math.abs(tmpQ.x) > 1 || Math.abs(tmpQ.y) > 1) continue;
    const x = (tmpQ.x + 1) / 2 * innerWidth, y = (1 - tmpQ.y) / 2 * innerHeight, r = fit * 2.5 * innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / d, u = r * 0.6;
    for (let Y = Math.max(0, Math.floor((y - u) / CELL)); Y <= Math.min(tmap.h - 1, Math.floor((y + u) / CELL)); Y++) for (let X = Math.max(0, Math.floor((x - r) / CELL)); X <= Math.min(tmap.w - 1, Math.floor((x + r) / CELL)); X++) tmap.far[Y * tmap.w + X] = 1;
  }
  const near = W.nearKeys ||= new Set(W.near.map(e => e.key));
  for (const l of [...W.tubes, ...W.flats]) {
    if (!l.group || !(near.has(l.a) || near.has(l.b))) continue; const [a, m, b] = l.curve; let px = null, py = 0;
    for (let k = 0; k <= 16; k++) {
      const t = k / 16, u = 1 - t; tmpQ.set(u * u * a.x + 2 * u * t * m.x + t * t * b.x, u * u * a.y + 2 * u * t * m.y + t * t * b.y, u * u * a.z + 2 * u * t * m.z + t * t * b.z).project(camera);
      if (tmpQ.z > 1 || Math.abs(tmpQ.x) > 3 || Math.abs(tmpQ.y) > 3) { px = null; continue; }
      const x = (tmpQ.x + 1) / 2 * tmap.w, y = (1 - tmpQ.y) / 2 * tmap.h;
      if (px != null) { const s = Math.ceil(Math.max(Math.abs(x - px), Math.abs(y - py))) || 1; for (let q = 0; q <= s; q++) { const X = Math.floor(px + (x - px) * q / s), Y = Math.floor(py + (y - py) * q / s); if (X >= 0 && Y >= 0 && X < tmap.w && Y < tmap.h) tmap.on[Y * tmap.w + X] = 1; } }
      px = x; py = y;
    }
  }
}
const farUnder = r => threadsUnder(r, tmap.far) > 0;
function threadsUnder(r, map = tmap.on) {
  if (!tmap.w) return 0; let n = 0;
  for (let y = Math.max(0, Math.floor(r.top / CELL)); y <= Math.min(tmap.h - 1, Math.floor(r.bottom / CELL)); y++) for (let x = Math.max(0, Math.floor(r.left / CELL)); x <= Math.min(tmap.w - 1, Math.floor(r.right / CELL)); x++) n += map[y * tmap.w + x];
  return n;
}
// Where every near plate is on the screen: its true outline, corner by corner, after the edge rule above.
const HEXV = []; for (let k = 0; k < 6; k++) { const t = k * Math.PI / 3 + Math.PI / 6; for (const y of [0.4, -0.1]) HEXV.push(new THREE.Vector3(Math.cos(t) * 2.34, y, Math.sin(t) * 2.34)); }
const FACE = HEXV.filter(v => v.y > 0).map(v => new THREE.Vector3(v.x * 0.8, 0.4, v.z * 0.8)), pv = new THREE.Matrix4();
// Near outlines include the bevel/rim height; far outlines match the shader's lean and hexagon.
const NEAR_OUTLINES = LEAN.map(q => HEXV.map(v => v.clone().applyQuaternion(q)));
const FAR_OUTLINES = [-1, 0, 1].map(lean => Array.from({ length: 6 }, (_, k) => {
  const t = k * Math.PI / 3 + Math.PI / 6, x = Math.cos(t) * 2.4, z = Math.sin(t) * 2.4;
  const a = lean * 0.38, b = Math.abs(lean) * 0.26, y = x * Math.sin(a);
  return new THREE.Vector3(x * Math.cos(a), y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b));
}));
function plateBlockers() {
  const out = ['key', 'top', 'pad', 'more'].map($).filter(e => e && !e.hidden && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect());
  const visible = panel.getBoundingClientRect();
  for (const card of panel.querySelectorAll('.card.on')) {
    const r = card.getBoundingClientRect();
    // The scroll panel clips cards, so only the part actually covering the web counts.
    out.push({ left: Math.max(r.left, visible.left), top: Math.max(r.top, visible.top), right: Math.min(r.right, visible.right), bottom: Math.min(r.bottom, visible.bottom) });
  }
  for (const card of document.querySelectorAll('.card.poof')) out.push(card.getBoundingClientRect());
  return out;
}
function measureFar(world, m, offsets, region) {
  if (!world) return;
  const attr = world.farMesh.geometry.attributes.aFit, array = attr.array; let changed = false;
  world.far.forEach((e, i) => {
    const fit = fitOf(plateFit(clipCentre(m, e.x, e.y + 0.35, e.z), offsets[(e.lean || 0) + 1], 1, region));
    // More distant plates already wait offscreen if less than half will fit.
    if (Math.abs(fit - array[i]) > 0.0001) { array[i] = fit; changed = true; }
  });
  if (changed) attr.needsUpdate = true;
  return changed;
}
function measurePlates(dt) {
  const W1 = innerWidth, H1 = innerHeight, blocks = plateBlockers(); let changed = plateDirty;
  camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const key = W1 + 'x' + H1 + blocks.map(r => [r.left, r.top, r.right, r.bottom].join(',')).join(';'), last = measurePlates.m ??= [];
  if (key !== measurePlates.key || pv.elements.some((n, i) => !(Math.abs(n - last[i]) < 1e-7))) { if (key !== measurePlates.key) tmap.key = ''; measurePlates.key = key; pv.elements.forEach((n, i) => { last[i] = n; }); changed = true; }
  if (!changed) return false;
  const m = pv.elements, region = fitRegion(W1, H1, blocks, EDGE_PX), near = NEAR_OUTLINES.map(v => clipOffsets(m, v)), far = FAR_OUTLINES.map(v => clipOffsets(m, v));
  if (measureFar(W, m, far, region)) tmap.key = '';
  measureFar(oldW, m, far, region);
  for (const s of slots) {
    const size = s.S * slotGrow(s) * (s.clear ?? 1), p = slotPos(s, tmpP), c = clipCentre(m, p.x, p.y, p.z), corners = near[(s.e.lean || 0) + 1];
    const room = plateFit(c, corners, size, region), goal = s.key === current ? room : fitOf(room);
    // Shrink immediately to stay wholly in view; ease only growth, never unsafe shrinkage.
    const was = s.fit ?? 1, fit = Math.min(goal, was + dt * 5);
    if (Math.abs(fit - goal) > 0.0001) measurePlates.key = '';
    s.box = size * fit > 0.05 ? plateBox(c, corners, size * fit, W1, H1) : null;
    if (Math.abs(fit - was) > 0.0001) { s.fit = fit; plateDirty = true; }
  }
  return true;
}
// the corners of the plate's flat face, to see whether a name fits on it
function faceOf(s) { const p = slotPos(s, tmpP).clone(), q = LEAN[(s.e.lean || 0) + 1]; return FACE.map(h => { const v = h.clone().multiplyScalar(s.box.size).applyQuaternion(q).add(p).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); }
const within = (poly, x, y) => { let sg = 0; for (let k = 0; k < poly.length; k++) { const [ax, ay] = poly[k], [bx, by] = poly[(k + 1) % poly.length], c = (bx - ax) * (y - ay) - (by - ay) * (x - ax); if (c && sg && Math.sign(c) !== sg) return false; if (c) sg = Math.sign(c); } return true; };
function placeTags() {
  const cand = W.tagOrder.map(e => e.key);
  if (tagEls.size > 260) for (const [i, el] of tagEls) if (el.style.display === 'none') { el.remove(); tagEls.delete(i); }
  const placed = [], shown = new Set(), W1 = innerWidth, H1 = innerHeight, EDGE = 12, GAP = 10, seen = [];
  const boxes = slots.filter(s => s.box && slotGrow(s) > 0.2);                                  // every near plate that is on the screen
  for (const i of cand) { const sl = slotAt.get(i); if (sl && sl.box && slotGrow(sl) >= 0.5 && (sl.clear ?? 1) >= 0.5) seen.push({ i, sl, plate: sl.box }); }
  placeTags.seen = seen; mapThreads();
  for (const { i, sl, plate } of seen) {
    if (placed.length >= 36) break;
    const el = tagFor(i);
    el.classList.toggle('here', i === current);
    const kd = kindOf(i); if (el.dataset.k !== kd) { el.dataset.k = kd; el.style.setProperty('--c', RGB[kd]); el.style.setProperty('--t', TXT[kd]); }
    const btn = el.lastChild, isOpen = open.has(i);
    if (btn.textContent !== (isOpen ? 'Close' : 'Open')) { btn.textContent = isOpen ? 'Close' : 'Open'; btn.className = isOpen ? 'close' : ''; }
    const sz = (el.size ||= {})[(i === current) + btn.textContent] ||= (() => {                  // measured once, also while the name is not showing
      const was = el.style.display; el.style.visibility = 'hidden'; el.style.display = 'flex'; const m = [el.offsetWidth, el.offsetHeight]; el.style.display = was; el.style.visibility = ''; return m; })();
    // One rule for every verse: a name goes on its own plate only if the whole name fits on the plate's face; otherwise it stands clear of it, with a
    // set gap, on whichever side has the fewest lit threads. It keeps that gap from every other plate too, never covers another name or a control, and
    // stays off the screen's edges. With no such place free, the name waits until you are nearer; the plate itself is always there.
    const [w, h] = sz, { cx, cy } = plate, face = i === current ? null : faceOf(sl), fy = face && face.reduce((t, q) => t + q[1], 0) / 6, fx = face && face.reduce((t, q) => t + q[0], 0) / 6;
    const inside = face && [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([u, v]) => within(face, fx + u * (w / 2 + 2), fy + v * (h / 2 + 2)));
    const R1 = plate.right + GAP + w / 2, L1 = plate.left - GAP - w / 2, B1 = plate.bottom + GAP + h / 2, T1 = plate.top - GAP - h / 2;
    const spots = i === current ? [['on', cx, cy]] : [...(inside ? [['on', fx, fy]] : []), ['right', R1, cy], ['left', L1, cy], ['below', cx, B1], ['above', cx, T1], ['rb', R1, B1], ['lb', L1, B1], ['ra', R1, T1], ['la', L1, T1]];
    let best = null, r = null;
    for (const [side, sx, sy] of spots) {
      const q = { left: sx - w / 2, top: sy - h / 2, right: sx + w / 2, bottom: sy + h / 2 }, g = { left: q.left - GAP + 1, top: q.top - GAP + 1, right: q.right + GAP - 1, bottom: q.bottom + GAP - 1 };
      if (q.left < EDGE || q.top < EDGE || q.right > W1 - EDGE || q.bottom > H1 - EDGE) continue;
      if (blockRects.some(b => hit(q, b)) || placed.some(b => hit(g, b))) continue;
      if (i !== current) {                                                                       // its own plate must also be the nearest one, so nobody has to guess whose name it is
        const own = side === 'on' ? GAP : Math.hypot(Math.max(0, plate.left - q.right, q.left - plate.right), Math.max(0, plate.top - q.bottom, q.top - plate.bottom)) + 4 + (side.length === 2 ? (plate.bottom - plate.top) * 0.45 : 0);
        const f = { left: q.left - own, top: q.top - own, right: q.right + own, bottom: q.bottom + own }; if (boxes.some(s => s.key !== i && hit(f, s.box)) || farUnder(f)) continue;
      }
      const cost = threadsUnder(q) - (el.dataset.side === side ? 5 : 0);
      if (!best || cost < best.cost) best = { side, cost, x: sx - w / 2, y: sy - h / 2, q };
    }
    if (!best) continue; el.dataset.side = best.side; r = best.q; const { x, y } = best;
    placed.push(r); shown.add(i);
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; el.style.display = 'flex';
  }
  for (const [i, el] of tagEls) if (!shown.has(i)) el.style.display = 'none';
}
// keep the verse you stand on in the part of the screen the cards and controls leave free
let offY = 0;
function freeBottom() {          // the top edge of whatever covers the bottom of the screen
  let cardsTop = innerHeight; for (const c of panel.querySelectorAll('.card.on')) { const r = c.getBoundingClientRect(); if (r.width) cardsTop = Math.min(cardsTop, r.top); }
  return innerWidth > innerHeight ? cardsTop : Math.min(cardsTop, pad.up.getBoundingClientRect().top);
}
function stepOffset(dt) {
  const W = innerWidth, H = innerHeight;
  let want = 0;
  const low = freeBottom();
  if (open.size || (W <= 560 && low < H)) {
    camera.updateMatrixWorld(); tmpV.copy(where(current)); tmpV.project(camera);
    const y0 = (1 - tmpV.y) / 2 * H + offY;               // where the verse would sit with no shift
    const freeTop = W <= 560 ? 104 : 0;                    // on a phone the buttons and the folded key fill the top
    if (open.size || y0 > low - 30) want = Math.max(0, y0 - (freeTop ? (freeTop + low) / 2 : low * 0.55));
  }
  offY += (want - offY) * Math.min(1, dt * 5);
  if (offY > 0.5) camera.setViewOffset(W, H, 0, offY, W, H); else camera.clearViewOffset();
}
function layout() { document.documentElement.style.setProperty('--pad', hereEl.parentNode.offsetHeight + 'px'); blockRects = blockers(); tagsDue = true; }

// ---------------------------------------------------------------- intro: rush in along the path to the verse you came from
{
  W = makeWorld(startKey, { x: 0, z: 0 }); { const p = W.L.nodes.get(startKey), o = { x: -p.x, z: -p.z }; if (W.L.kc) { dropWorld(W); W = makeWorld(startKey, o); } }
  pickThread(W.L); scene.add(W.group); W.u.uFade.value = 1; setSlots(W, true); lightWorld(W, true);
  const f = fwd(), p0 = V(W.L.nodes.get(current));
  const a = p0.clone().addScaledVector(f, -90).setY(0.4), b = p0.clone().addScaledVector(f, -14).setY(0.3);
  const m = a.clone().add(b).multiplyScalar(0.5).add(new THREE.Vector3(8, 1.5, 0));
  const cu = new THREE.QuadraticBezierCurve3(a, m, b);
  camera.position.copy(a).add(new THREE.Vector3(0, 2.3, 0)).addScaledVector(f, -6); controls.target.copy(a).addScaledVector(f, 8);
  setHighlights(); updatePad(); updateKey();
  anim = { cu, len: cu.getLength(), t: 0, t0: performance.now(), dur: 2.0, fromCam: camera.position.clone(), fromTgt: controls.target.clone(), end: idlePose() };
  mode = 'travel'; controls.enabled = false;
}

// ---------------------------------------------------------------- loop
const clock = new THREE.Clock(); frame.idle = 0;
let fpsAcc = 0, fpsN = 0, quality = 2, checkAt = 3;
const LOCKQ = location.search.includes('hq');
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime; U.uTime.value = t;
  const nowMs = performance.now(), wdt = Math.min(0.1, (nowMs - (frame.last || nowMs)) / 1000); frame.last = nowMs;
  if (anim) stepAnim();
  wrapU.value.set(camera.position.x, camera.position.z); skyG.position.set(camera.position.x, 0, camera.position.z);
  stepMorph();
  if (W.h < 1) { W.h = Math.min(1, W.h + dt * 3); W.u.uH.value = W.h; } else W.u.uH.value = 1;
  const pulse = 0.85 + 0.15 * Math.sin(t * 2.4), hot = new THREE.Color();
  slots.forEach((s, i) => {
    const d = s.ST - s.S; if (Math.abs(d) > 0.002) { s.S += d * Math.min(1, dt * 5); plateDirty = true; }
    s.rim.lerp(s.rimT, Math.min(1, dt * 4)); hot.copy(s.rim); if (s.key === current) hot.multiplyScalar(pulse);
    rims.setColorAt(i, hot); topRims.setColorAt(i, hot);
  });
  rims.instanceColor.needsUpdate = topRims.instanceColor.needsUpdate = true;
  // with cards open, the plates you have just passed would stand half hidden behind them; they sink away until the cards are closed or you go back
  { const kc = W.L.kc, cut = open.size ? freeBottom() : Infinity, passed = new Set([1, 2, 3].map(b => BOOK.seq[kc - b]));
    for (const s of slots) {
      let to = 1;
      if (cut < innerHeight && passed.has(s.key)) { const p = slotPos(s, tmpV), d = -tmpQ.copy(p).applyMatrix4(camera.matrixWorldInverse).z, r = d > 0.5 ? 2.6 * innerHeight / 2 / Math.tan(camera.fov * Math.PI / 360) / d : 0; p.project(camera); if (d <= 0.5 || (1 - p.y) / 2 * innerHeight + r * 0.8 > cut) to = 0; }
      const now = s.clear ?? 1; if (now !== to) { s.clear = Math.abs(to - now) < 0.02 ? to : now + (to - now) * Math.min(1, wdt * 9); plateDirty = true; }
    } }
  ripple.position.copy(where(current)).add(new THREE.Vector3(0, -0.12, 0));
  ripple.scale.setScalar(slotAt.get(current)?.S ?? 1);
  if (!anim && goldTrail.visible) { const f = goldTrail.material.uniforms.uFade; f.value -= wdt * 2.5; if (f.value <= 0) goldTrail.visible = false; }
  streakMat.opacity += (Math.min(0.6, speed * 0.8) - streakMat.opacity) * Math.min(1, dt * 6);
  streaks.visible = streakMat.opacity > 0.01;
  if (streaks.visible) {
    for (let i = 0; i < STREAKS; i++) {
      const s = streakD[i]; s.z += dt * (40 + 160 * speed) * s.sp; if (s.z > 2) s.z -= 95;
      const l = s.len * (0.3 + speed);
      streakPos.set([s.x, s.y, s.z, s.x, s.y, s.z - l], i * 6);
    }
    streakGeo.attributes.position.needsUpdate = true;
  }
  camera.fov += ((fovBase + speed * 14) - camera.fov) * Math.min(1, dt * 5); camera.updateProjectionMatrix();
  stepOffset(wdt);
  stepTrail(dt);
  if (R() < dt * 6) { const l = W.tubes[Math.floor(R() * W.tubes.length)]; if (l) { const t = R(), q = 1 - t, [a, m, b] = l.curve; emit({ x: q * q * a.x + 2 * q * t * m.x + t * t * b.x, y: q * q * a.y + 2 * q * t * m.y + t * t * b.y, z: q * q * a.z + 2 * q * t * m.z + t * t * b.z }, 3, 0.4, R() < 0.5); } }
  if (!anim) controls.update();
  const moved = measurePlates(wdt); if (plateDirty) placePlates();
  if (useBloom) composer.render(); else renderer.render(scene, camera);
  frame.still = moved || tagsDue || anim ? 0 : (frame.still || 0) + 1;
  if (moved || tagsDue || ++frame.idle % 10 === 0) { tagsDue = false; placeTags(); }
  drawFlights();
  fpsAcc += dt; fpsN++;
  if (t > checkAt && !LOCKQ) {
    const avg = fpsAcc / fpsN; fpsAcc = 0; fpsN = 0; checkAt = t + 3;
    if (avg > 0.027 && quality === 2) { quality = 1; PR = 1; renderer.setPixelRatio(PR); resize(); }
    else if (avg > 0.033 && quality === 1) { quality = 0; useBloom = false; }
    window.__fps = Math.round(1 / avg);
  }
}
function resize() {
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); composer.setPixelRatio(PR); composer.setSize(innerWidth, innerHeight);
  U.uScale.value = innerHeight * PR * 0.9;
  fitCards(); layout();
}
window.addEventListener('resize', resize);
resize();
frame();

// hooks for automated checks
window.__st = {
  state: () => ({ mode: anim || busy ? 'travel' : mode, still: frame.still, here: label(current), key: current, thread, open: [...open.keys()].map(label), shown: [...panel.querySelectorAll('.card.on .ref')].map(e => e.textContent),
    moves: Object.fromEntries(Object.entries(pad).map(([k, el]) => [k, el.dataset.to ? label(el.dataset.to) : null])), hereBtn: hereEl.textContent, tags: [...tagEls.values()].filter(e => e.style.display !== 'none').length, sunk: slots.filter(s => (s.clear ?? 1) < 0.5).map(s => label(s.key)),
    plates: W.L.nodes.size, near: W.near.length, far: W.far.length, tubes: W.tubes.length, flats: W.flats.length, connected: W.L.connected.size, plated: [...W.L.connected].filter(k => W.L.nodes.has(k)).length,
    groups: W.L.groups.map(g => [g.id, g.refs.length]), back: been.length, fps: window.__fps, quality, calls: renderer.info.render.calls, geos: renderer.info.memory.geometries }),
  plates: () => (placeTags.seen || []).map(p => ({ name: label(p.i), road: p.sl.e.road, r: p.plate })),
  drawn: () => {                 // every plate as drawn: near ones from the matrices sent to the screen, far ones from the shader's rule
    const out = [], M = new THREE.Matrix4(), v = new THREE.Vector3(), put = (k, near, pts) => out.push({ key: k, name: label(k), near, joined: W.L.connected.has(k), pts });
    slots.forEach((s, i) => { rims.getMatrixAt(i, M); const pts = HEXV.map(h => { v.copy(h).applyMatrix4(M).applyMatrix4(camera.matrixWorldInverse); if (v.z > -0.3) return null; v.applyMatrix4(camera.projectionMatrix); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); if (!pts.includes(null)) put(s.key, true, pts); });
    for (const [i, e] of W.far.entries()) {
      const fit = W.farMesh.geometry.attributes.aFit.array[i], k = fit * (0.2 + 0.8 * W.u.uFade.value);
      if (!fit) continue;
      const c = FAR_OUTLINES[(e.lean || 0) + 1].map(h => { v.copy(h).multiplyScalar(k).add(new THREE.Vector3(e.x, e.y + 0.35, e.z)).project(camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }); put(e.key, false, c);
    }
    return out; },
  move: d => pad[d].click(), here: () => hereEl.click(), go: k => travelTo(k), pick: id => { thread = id; lightWorld(W); setHighlights(); updatePad(); updateKey(); }
};
document.body.classList.add('ready');
