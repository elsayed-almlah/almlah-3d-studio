import * as T from 'three';
import {rbox,sphere,lathe,part,pn} from './kit.js';
import {pbr} from './pbr.js';
const fab=c=>pn(new T.MeshStandardMaterial({color:c||'#6b5b4b',roughness:1}));
const leg=(r,h)=>lathe([[r*.5,0],[r,.02],[r*.8,h]],10);
const G=(n,f)=>{const g=new T.Group();g.name=n;f(g,(geo,m,nm,x=0,y=0,z=0)=>g.add(part(geo,m,nm,x,y,z)));return g};
const legs=(A,m,x,z,h,r=.03)=>{for(const a of[-1,1])for(const b of[-1,1])A(leg(r,h),m,'رجل',a*x,0,b*z)};
export const KINDS={
 sofa:(p)=>G('كنبة',(g,A)=>{const f=fab(p.color),w=pbr('wood',1);A(rbox(2.2,.4,.95,.08),f,'قاعدة',0,.35,0);A(rbox(2.2,.55,.25,.1),f,'ظهر',0,.8,-.35);for(const s of[-1,1]){A(rbox(.25,.35,.95,.08),f,'ذراع',s*1.0,.6,0);A(rbox(.9,.18,.75,.08),f,'وسادة',s*.5,.62,.05)}legs(A,w,1.0,.4,.15)}),
 chair:(p)=>G('كرسي',(g,A)=>{const w=pbr('wood',1);A(rbox(.45,.06,.45,.02),w,'مقعد',0,.45,0);A(rbox(.45,.5,.04,.02),w,'ظهر',0,.75,-.2);legs(A,w,.19,.19,.45,.025)}),
 table:(p)=>G('طاولة',(g,A)=>{const w=pbr('wood',1);A(rbox(1.6,.05,.9,.02),w,'سطح',0,.75,0);legs(A,w,.7,.38,.75,.04)}),
 bed:(p)=>G('سرير',(g,A)=>{const w=pbr('wood',1),f=fab(p.color||'#d8d2c4');A(rbox(1.65,.3,2.1,.04),w,'إطار',0,.3,0);A(rbox(1.5,.25,2,.1),fab('#eee'),'مرتبة',0,.55,0);A(rbox(1.65,.9,.08,.03),w,'ظهر السرير',0,.75,-1.05);A(rbox(1.52,.07,1.3,.03),f,'غطاء',0,.7,.3);for(const s of[-1,1]){const pl=sphere(.3,2);pl.scale(1,.35,.6);A(pl,fab('#fff'),'مخدة',s*.4,.78,-.75)}}),
 wardrobe:(p)=>G('دولاب',(g,A)=>{const w=pbr('wood',1),h=pbr('metal',1);A(rbox(1.2,2.1,.6,.03),w,'هيكل',0,1.05,0);for(const s of[-1,1]){A(rbox(.58,2,.03,.02),w,'باب',s*.3,1.05,.31);const c=new T.CapsuleGeometry(.012,.2,3,6);A(c,h,'مقبض',s*.07,1.05,.34)}}),
 shelf:(p)=>G('مكتبة',(g,A)=>{const w=pbr('wood',1);for(const s of[-1,1])A(rbox(.04,2,.3,.01),w,'جانب',s*.48,1,0);for(let i=0;i<5;i++){A(rbox(.96,.03,.3,.01),w,'رف',0,.1+i*.45,0);if(i<4)for(let j=0;j<5;j++)A(rbox(.07,.28+(j%3)*.03,.2,.01),fab(['#7a2e2e','#2e4a7a','#2e6a3e','#8a6a2e','#555'][j]),'كتاب',-.38+j*.1,.27+i*.45,0)}}),
 lamp:(p)=>G('مصباح',(g,A)=>{const m=pbr('metal',1);A(lathe([[.15,0],[.15,.03],[.02,.06],[.02,1.4]],16),m,'قاعدة',0,0,0);A(new T.CylinderGeometry(.14,.25,.3,24,1,true),new T.MeshStandardMaterial({color:'#f3e7c9',emissive:'#ffd68a',emissiveIntensity:1.2,side:T.DoubleSide}),'غطاء',0,1.5,0)}),
 tv:(p)=>G('تلفاز',(g,A)=>{const d=new T.MeshStandardMaterial({color:'#050505',roughness:.2,metalness:.5});A(rbox(1.25,.72,.05,.02),d,'شاشة',0,1,0);A(rbox(.3,.04,.2,.01),d,'قاعدة',0,.62,0);A(rbox(1.6,.45,.4,.03),pbr('wood',1),'حامل',0,.22,0)}),
 fridge:(p)=>G('ثلاجة',(g,A)=>{const m=pbr('metal',1);A(rbox(.7,1.8,.7,.05),m,'هيكل',0,.9,0);A(rbox(.66,.02,.02,.005),new T.MeshStandardMaterial({color:'#222'}),'فاصل',0,1.2,.36);for(const y of[.6,1.5])A(new T.CapsuleGeometry(.012,.35,3,6),m,'مقبض',.27,y,.38)}),
 washer:(p)=>G('غسالة',(g,A)=>{const m=new T.MeshStandardMaterial({color:'#f2f2f2',roughness:.3,metalness:.1});A(rbox(.6,.85,.6,.04),m,'هيكل',0,.43,0);A(new T.TorusGeometry(.2,.03,12,32),pbr('metal',1),'حلقة',0,.45,.31);const gl=sphere(.18,2);gl.scale(1,1,.3);A(gl,new T.MeshPhysicalMaterial({color:'#1a2a36',roughness:.05,transmission:.3}),'زجاج الباب',0,.45,.31)})};
export const furniture=(p={},q=1)=>(KINDS[p.kind]||KINDS.sofa)(p,q);
