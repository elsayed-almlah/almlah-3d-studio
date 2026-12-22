// أدوات هندسة عضوية: ضوضاء، كرات مُدمجة، إزاحة، مخارط، أنابيب — لا مكعبات
import * as T from 'three';
import {mergeVertices,mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export {mergeGeometries};
export const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const hs=(x,y,z)=>{const n=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return n-Math.floor(n)};
export function n3(x,y,z){const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),s=t=>t*t*(3-2*t),u=s(x-xi),v=s(y-yi),w=s(z-zi),L=(a,b,t)=>a+(b-a)*t;
 return L(L(L(hs(xi,yi,zi),hs(xi+1,yi,zi),u),L(hs(xi,yi+1,zi),hs(xi+1,yi+1,zi),u),v),L(L(hs(xi,yi,zi+1),hs(xi+1,yi,zi+1),u),L(hs(xi,yi+1,zi+1),hs(xi+1,yi+1,zi+1),u),v),w)}
export const fbm=(x,y,z,o=4)=>{let a=0,f=1,m=.5;for(let i=0;i<o;i++){a+=n3(x*f,y*f,z*f)*m;f*=2;m*=.5}return a/(1-Math.pow(.5,o))/1};
export const ridge=(x,y,z,o=4)=>{const r=1-Math.abs(fbm(x,y,z,o)*2-1);return r*r};
// كرة ملحومة الرؤوس (بدون شقوق عند الإزاحة) مع UV كروي
export function sphere(r,detail){const g=new T.IcosahedronGeometry(r,detail);g.deleteAttribute('normal');g.deleteAttribute('uv');const m=mergeVertices(g,1e-4),p=m.attributes.position,uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){uv[i*2]=Math.atan2(p.getZ(i),p.getX(i))/(2*Math.PI)+.5;uv[i*2+1]=p.getY(i)/(2*r)+.5}
 m.setAttribute('uv',new T.BufferAttribute(uv,2));return m}
export function displace(g,fn){const p=g.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i);fn(v,i);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();return g}
export const lathe=(pts,seg)=>new T.LatheGeometry(pts.map(([r,y])=>new T.Vector2(r,y)),seg);
export const tube=(pts,seg,r,rs)=>new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),seg,r,rs);
export function addColor(g,fn){const p=g.attributes.position,c=new Float32Array(p.count*3),col=new T.Color();for(let i=0;i<p.count;i++){fn(col,p.getX(i),p.getY(i),p.getZ(i));c.set([col.r,col.g,col.b],i*3)}g.setAttribute('color',new T.BufferAttribute(c,3));return g}
export const pn=m=>(m.userData.paint=1,m);
export const part=(g,m,n,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.name=n;o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;return o};
export const put=(g,c=[0,0],ry=0,x=0,y=0,z=0)=>{g.translate(c[0],c[1],0);g.rotateY(ry);g.translate(x,y,z);return g};
// صندوق بحواف مستديرة (بثق ملفّ مشطوف) بدل BoxGeometry
export function rbox(w,h,d,r=.03){const e=Math.min(r,w/4,h/4,d/4),a=w-2*e,b=h-2*e,k=Math.min(e,a/2.1,b/2.1),x=a/2,y=b/2,s=new T.Shape();
 s.moveTo(-x+k,-y);s.lineTo(x-k,-y);s.absarc(x-k,-y+k,k,-Math.PI/2,0);s.lineTo(x,y-k);s.absarc(x-k,y-k,k,0,Math.PI/2);s.lineTo(-x+k,y);s.absarc(-x+k,y-k,k,Math.PI/2,Math.PI);s.lineTo(-x,-y+k);s.absarc(-x+k,-y+k,k,Math.PI,1.5*Math.PI);
 const g=new T.ExtrudeGeometry(s,{depth:d-2*e,bevelEnabled:true,bevelThickness:e,bevelSize:e,bevelSegments:2,curveSegments:4});g.translate(0,0,-(d-2*e)/2);return g}
// لوح بفتحات حقيقية (نوافذ/أبواب) — ثقوب في الشكل ثم بثق
export function panel(w,h,t,holes=[]){const s=new T.Shape();s.moveTo(-w/2,-h/2);s.lineTo(w/2,-h/2);s.lineTo(w/2,h/2);s.lineTo(-w/2,h/2);s.closePath();
 for(const[cx,cy,hw,hh]of holes){const p=new T.Path();p.moveTo(cx-hw/2,cy-hh/2);p.lineTo(cx-hw/2,cy+hh/2);p.lineTo(cx+hw/2,cy+hh/2);p.lineTo(cx+hw/2,cy-hh/2);p.closePath();s.holes.push(p)}
 const g=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false});g.translate(0,0,-t/2);return g}
export const poly=(pts,depth,b=.03)=>{const s=new T.Shape();pts.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
 const g=new T.ExtrudeGeometry(s,{depth:depth-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:6});g.translate(0,0,-(depth-2*b)/2);return g};
// مسح مقطع ثنائي الأبعاد على مسار (طرق، أرصفة، جسور)
export function sweep(prof,pts){const n=pts.length,m=prof.length,pos=[],uv=[],idx=[],up=new T.Vector3(0,1,0),tg=new T.Vector3(),sd=new T.Vector3();let dist=0;
 for(let i=0;i<n;i++){tg.subVectors(pts[Math.min(n-1,i+1)],pts[Math.max(0,i-1)]).normalize();sd.crossVectors(up,tg).normalize();if(i)dist+=pts[i].distanceTo(pts[i-1]);
  prof.forEach(([x,y],j)=>{pos.push(pts[i].x+sd.x*x,pts[i].y+y,pts[i].z+sd.z*x);uv.push(j/(m-1),dist/4)})}
 for(let i=0;i<n-1;i++)for(let j=0;j<m-1;j++){const a=i*m+j,c=a+m;idx.push(a,c,a+1,a+1,c,c+1)}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();return g}
export const merged=a=>a.length?mergeGeometries(a):new T.BufferGeometry();
