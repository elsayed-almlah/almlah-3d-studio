import * as T from 'three';
import {rbox,panel,poly,lathe,part,pn,put,merged,mergeGeometries} from './kit.js';
import {pbr} from './pbr.js';
import {KINDS as FK} from './furniture.js';
const paintM=(m,c)=>{pn(m);if(c)m.color.set(c);return m};
const glassM=()=>new T.MeshPhysicalMaterial({color:'#9cc3e2',metalness:.1,roughness:.05,transparent:true,opacity:.45});
export function house(p={},q=1){const f=p.floors||2,w=12,d=9,fh=3.2,h=f*fh,t=.25,g=new T.Group(),y0=h/2+.3;g.name='منزل';
 const holes=(n,W,door)=>{const a=[];for(let i=0;i<f;i++)for(let j=0;j<n;j++){if(door&&i===0&&j===(n>>1))continue;a.push([-W/2+(j+.5)*W/n,-h/2+i*fh+fh*.55,1.3,1.4])}if(door)a.push([0,-h/2+1.1,1.1,2.2]);return a};
 const sides=[[w,3,1,0,d/2,0],[w,3,0,Math.PI,-d/2,0],[d,2,0,Math.PI/2,0,w/2],[d,2,0,-Math.PI/2,0,-w/2]],walls=[],gl=[],fr=[],sills=[];
 for(const[W,n,door,ry,zz,xx]of sides){const H=holes(n,W,door),sx=ry===0?0:ry===Math.PI?0:xx,sz=ry===0||ry===Math.PI?zz:0;
  walls.push(put(panel(W,h,t,H),[0,0],ry,sx,y0,sz));
  for(const[cx,cy,hw,hh]of H){if(door&&hh>2)continue;gl.push(put(new T.PlaneGeometry(hw,hh),[cx,cy],ry,sx,y0,sz));fr.push(put(panel(hw+.16,hh+.16,.12,[[0,0,hw-.04,hh-.04]]),[cx,cy],ry,sx,y0,sz));const sl=put(rbox(hw+.34,.12,.26,.02),[cx,cy-hh/2-.06],ry,sx,y0,sz);sills.push(sl)}}
 g.add(part(merged(walls),paintM(pbr('plaster',4),p.color),'جدران'),part(merged(gl),glassM(),'زجاج'),part(merged(fr),pbr('wood',1),'إطارات'));
 g.add(part(rbox(w+.9,.55,d+.9,.06),pbr('concrete',3),'أساس حجري',0,.27,0));g.add(part(rbox(w+.35,.22,d+.35,.04),pbr('concrete',2),'كورنيش',0,h+.19,0));for(let i=1;i<f;i++)g.add(part(rbox(w+.1,.25,d+.1,.03),pbr('concrete',2),'سقف الطابق',0,.3+i*fh,0));
 g.add(part(poly([[-w/2-1,0],[w/2+1,0],[0,3.4]],d+1.6,.06),pbr('brick',5),'سقف جملوني',0,h+.3,0));g.add(part(rbox(w+2.2,.18,.34,.03),pbr('wood',2),'حافة السقف',0,h+.3,d/2+.8));g.add(part(rbox(.5,.22,d+1.7,.04),pbr('brick',3),'قمة السقف',0,h+3.6,0));
 g.add(part(rbox(1,2.1,.08,.02),pbr('wood',1),'ضلفة الباب',0,1.35,d/2-.05),part(rbox(2.4,.2,1.1,.04),pbr('concrete',1),'درج',0,.4,d/2+.6),part(rbox(.9,2.8,.9,.04),pbr('brick',1),'مدخنة',w*.3,h+1.8,-d*.15));
 if(f>1){g.add(part(rbox(3,.15,1.2,.03),pbr('concrete',1),'شرفة',-w*.25,.3+fh,d/2+.6));for(let i=0;i<=6;i++)g.add(part(new T.CapsuleGeometry(.02,1,2,6),pbr('metal',1),'درابزين',-w*.25-1.4+i*.47,.3+fh+.6,d/2+1.15))}return g}
export function building(p={},q=1){const f=p.floors||20,fh=3.6,g=new T.Group();g.name='برج';const col=p.color||'#7ea0bd',gm=paintM(new T.MeshPhysicalMaterial({color:col,metalness:.85,roughness:.08}),null),sl=pbr('concrete',2),mu=pbr('metal',1);
 let y=0,w=p.w||22,d=p.d||22;g.add(part(rbox(w+8,fh*2,d+8,.4),pbr('concrete',3),'قاعدة',0,fh,0),part(rbox(w*.5,.4,6,.1),mu,'مظلة المدخل',0,fh*1.4,d/2+6));y=fh*2;
 const tiers=[.55,.3,.15];tiers.forEach((fr,ti)=>{const n=Math.max(2,Math.round(f*fr)),h=n*fh,sp=Math.round((2.5/q)*10)/10,mul=[],sls=[];
  g.add(part(rbox(w,h,d,.5),gm,'واجهة زجاجية '+(ti+1),0,y+h/2,0));
  for(let x=-w/2;x<=w/2;x+=sp)for(const z of[-1,1])mul.push(rbox(.14,h,.14,.02).translate(x,y+h/2,z*d/2));
  for(let z=-d/2;z<=d/2;z+=sp)for(const x of[-1,1])mul.push(rbox(.14,h,.14,.02).translate(x*w/2,y+h/2,z));
  for(let i=0;i<=n;i++)sls.push(rbox(w+.2,.25,d+.2,.04).translate(0,y+i*fh,0));
  g.add(part(mergeGeometries(mul),mu,'عوارض رأسية '+(ti+1)),part(mergeGeometries(sls),sl,'بلاطات '+(ti+1)));y+=h;w*=.8;d*=.8});
 g.add(part(lathe([[1.2,0],[.8,3],[.15,14],[.03,22]],Math.round(16*q)+6),mu,'مئذنة هوائي',0,y,0));return g}
export function interior(p={},q=1){const g=new T.Group();g.name='غرفة';const W=6,D=5,H=2.8,t=.15,k=p.kind||'living';
 g.add(part(rbox(W+.3,.15,D+.3,.03),pbr('wood',3),'أرضية',0,-.07,0));const wm=paintM(pbr('plaster',3),p.color||'#e9e2d3');
 const back=panel(W,H,t,[[1.2,.1,1.6,1.3]]),left=panel(D,H,t,[[-1,-.2,.95,2.1]]),right=panel(D,H,t,[]);
 g.add(part(merged([put(back,[0,0],0,0,H/2,-D/2),put(left,[0,0],Math.PI/2,-W/2,H/2,0),put(right,[0,0],-Math.PI/2,W/2,H/2,0)]),wm,'جدران'),part(put(new T.PlaneGeometry(1.6,1.3),[1.2,.1],0,0,H/2,-D/2),glassM(),'زجاج النافذة'));
 const add=(kind,x,z,ry=0,o={})=>{const m=FK[kind]({...o,color:p.color2||o.color},q);m.position.set(x,0,z);m.rotation.y=ry;g.add(m)};
 if(k==='bedroom'){add('bed',0,-1.2);add('wardrobe',-2.2,-2.1);add('lamp',1.3,-2);add('chair',2,.5,-1)}
 else if(k==='kitchen'){add('fridge',-2.4,-2);add('washer',-1.6,-2.1);add('table',0,.2);add('chair',-.6,.9,Math.PI);add('chair',.6,.9,Math.PI)}
 else{add('sofa',0,-1.7);add('table',0,-.3);add('tv',0,2.2,Math.PI);add('shelf',-2.5,-2.2);add('lamp',2.4,-1.8)}return g}
