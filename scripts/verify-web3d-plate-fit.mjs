// Regression for the 3D viewport/control clipping calculation; no data or
// renderer changes, and no network required.
import assert from 'node:assert/strict';
import * as THREE from '../public/web3d/vendor/three.module.min.js';
import { clipCentre, clipOffsets, fitRegion, plateFit, plateBox } from '../public/web3d/plate-fit.js';

const rect = (left, top, right, bottom) => ({left, top, right, bottom});
const hit = (a, b) => a.left < b.right - 1e-7 && a.right > b.left + 1e-7 && a.top < b.bottom - 1e-7 && a.bottom > b.top + 1e-7;
const flat = [{x:-.4,y:-.3,w:0},{x:.4,y:-.3,w:0},{x:.4,y:.3,w:0},{x:-.4,y:.3,w:0}];
const W=1000,H=800, pad=6;
const box=(c, offsets, size)=>plateBox(c,offsets,size,W,H);
const base=fitRegion(W,H,[],pad);
assert.equal(plateFit({x:0,y:0,w:1},flat,1,base),1);
const edge={x:-.89,y:0,w:1};
const f=plateFit(edge,flat,1,base);
assert(f>0&&f<.5); assert(box(edge,flat,f).left>=pad-1e-7);
const covered=fitRegion(W,H,[rect(0,0,325,500)],pad);
assert.equal(plateFit({x:-.7,y:0,w:1},flat,1,covered),0);
const beside={x:-.1,y:0,w:1};
const fit=plateFit(beside,flat,1,covered);
assert(fit>0&&fit<1); assert(!hit(box(beside,flat,fit),rect(0,0,325,500)));
assert.equal(plateFit({x:0,y:0,w:.2},flat,1,base),0);

// Independently project actual vertices after fitting, not the helper's box.
// Vary camera orientations, viewport, size, position, and control arrangements.
const near=[];
for(let k=0;k<6;k++){const t=k*Math.PI/3+Math.PI/6;for(const y of [.4,-.1]) near.push(new THREE.Vector3(Math.cos(t)*2.34,y,Math.sin(t)*2.34));}
let cases=0, visible=0, shrunk=0, hidden=0;
for(const [w,h] of [[1440,900],[1280,720],[390,844]]) {
 const obstacles=[rect(12,12,Math.min(332,w-12),h*.38),rect(w-260,12,w-12,62),rect(12,h-175,Math.min(w-12,330),h-12),rect(w*.47,h*.68,w-12,h-8)];
 for(const cam of [[0,9.5,15],[8,3,11],[-12,20,8]]) {
  const camera=new THREE.PerspectiveCamera(56,w/h,.1,2000);camera.position.set(...cam);camera.lookAt(0,0,-13);camera.updateMatrixWorld();
  const m=new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
  const region=fitRegion(w,h,obstacles,pad);
  for(const lean of [-1,0,1]) {
   const q=new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.abs(lean)*.26,0,lean*.38,'XYZ'));
   const outlines=[near.map(v=>v.clone().applyQuaternion(q)),Array.from({length:6},(_,k)=>{const t=k*Math.PI/3+Math.PI/6;const x=2.4*Math.cos(t),z=2.4*Math.sin(t),a=lean*.38,b=Math.abs(lean)*.26,y=x*Math.sin(a);return new THREE.Vector3(x*Math.cos(a),y*Math.cos(b)-z*Math.sin(b),y*Math.sin(b)+z*Math.cos(b));})];
   for(const corners of outlines){
    const offsets=clipOffsets(m,corners);
    for(let xx=-22;xx<=22;xx+=2)for(let zz=-35;zz<=18;zz+=2)for(const size of [.6,1,1.8]){
      cases++;
      const centre=new THREE.Vector3(xx,0,zz);const c=clipCentre(m,centre.x,centre.y,centre.z),f=plateFit(c,offsets,size,region);
      assert(Number.isFinite(f)&&f>=0&&f<=1);
      if(f<.5){hidden++;continue;} visible++;if(f<.9999)shrunk++;
      const pts=corners.map(v=>v.clone().multiplyScalar(size*f).add(centre).project(camera)).map(v=>[(v.x+1)*w/2,(1-v.y)*h/2]);
      const actual=rect(Math.min(...pts.map(v=>v[0])),Math.min(...pts.map(v=>v[1])),Math.max(...pts.map(v=>v[0])),Math.max(...pts.map(v=>v[1])));
      assert(actual.left>=pad-1e-5&&actual.top>=pad-1e-5&&actual.right<=w-pad+1e-5&&actual.bottom<=h-pad+1e-5,'outline crosses screen edge');
      assert(!obstacles.some(r=>hit(actual,r)),'outline intersects control');
      const measured=plateBox(c,offsets,size*f,w,h);
      for(const k of ['left','right','top','bottom'])assert(Math.abs(actual[k]-measured[k])<1e-5,'diagnostic box does not match actual projection');
    }
   }
  }
 }
}
assert(visible>0&&shrunk>0&&hidden>0);
console.log(`PASS: ${cases} near/far perspective cases; ${visible} visible, ${shrunk} safely resized, ${hidden} wait off-screen/under controls; zero projected edge or control intersections.`);
