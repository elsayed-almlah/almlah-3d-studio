import * as T from 'three';
import {rng,fbm,ridge,sphere,displace,lathe,tube,addColor,mergeGeometries} from './kit.js';
import {pbr} from './pbr.js';
const M=(g,m,n)=>{const o=new T.Mesh(g,m);o.name=n;o.castShadow=o.receiveShadow=true;return o};
const paint=m=>(m.userData.paint=1,m);
const leafMat=c=>{const m=paint(new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}));if(c)m.color.set(c);return m};
export function tree(p={},q=1){const R=rng(p.seed||3),H=p.height||9,tr=H*.035,seg=Math.round(14*q)+6,g=new T.Group();g.name=p.species==='pine'?'صنوبر':'شجرة';
 const pts=[];for(let i=0;i<=12;i++){const t=i/12;pts.push([tr*(1-.55*t)+tr*1.8*Math.exp(-t*14),t*H*(p.species==='pine'?.9:.55)])}
 const tg=displace(lathe(pts,seg),v=>{const a=Math.atan2(v.z,v.x),k=fbm(a*3,v.y*2,1)*.4*tr,r=Math.hypot(v.x,v.z)||1;v.x+=v.x/r*k;v.z+=v.z/r*k});
 g.add(M(tg,pbr('wood',3),'جذع'));
 const gr=(c,x,y,z,top)=>{const t=Math.min(1,Math.max(0,y/top));c.setRGB(.12+.18*t,.3+.25*t,.08+.08*t)};
 if(p.species==='pine'){const parts=[];for(let i=0;i<6;i++){const r=H*.22*(1-i/7),h=H*.3,y=H*(.25+i*.11),c=new T.ConeGeometry(r,h,Math.round(10*q)+6,2,true);c.translate(0,y+h/2,0);
   displace(c,(v)=>{const a=Math.atan2(v.z,v.x),k=1+.22*Math.sin(a*7+i)*(1-(v.y-y)/h);v.x*=k;v.z*=k;v.y+=fbm(v.x,v.y,v.z)*.2});parts.push(addColor(c,(col,x,yy,z)=>gr(col,x,yy,z,H)))}
  g.add(M(mergeGeometries(parts),leafMat(p.color),'تاج'))}
 else{const br=[];for(let k=0;k<5;k++){const a=k*2.4,y=H*(.28+.07*k),dx=Math.cos(a)*H*.2,dz=Math.sin(a)*H*.2;br.push(tube([[0,y,0],[dx*.5,y+H*.06,dz*.5],[dx,y+H*.16,dz]],Math.round(8*q)+3,tr*.35,Math.round(6*q)+3))}
  g.add(M(mergeGeometries(br),pbr('wood',2),'أغصان'));
  const bl=[];for(let i=0;i<9;i++){const a=R()*6.28,d=R()*H*.22,r=H*(.17+R()*.1),b=sphere(r,Math.round(3*q)+1),s=R()*50;
   displace(b,v=>{const k=1+(fbm(v.x/r*1.5+s,v.y/r*1.5,v.z/r*1.5)-.5)*.7;v.multiplyScalar(k);v.y*=.8;v.x+=Math.cos(a)*d;v.z+=Math.sin(a)*d;v.y+=H*(.6+R()*.0+(i%3)*.07)});bl.push(addColor(b,(c,x,y,z)=>gr(c,x,y,z,H*1.1)))}
  g.add(M(mergeGeometries(bl),leafMat(p.color),'تاج'))}
 return g}
export function rock(p={},q=1){const s=p.size||1.5,R=rng(p.seed||5),sd=R()*40,sx=1+R()*.5,sz=1+R()*.5,g=new T.Group();g.name='صخرة';
 const b=displace(sphere(s,Math.round(3*q)+2),v=>{const d=v.clone().normalize(),k=1+(ridge(d.x*1.6+sd,d.y*1.6,d.z*1.6,3)-.4)*.55;v.multiplyScalar(k);v.x*=sx;v.z*=sz;v.y*=.75;if(v.y<-.5*s)v.y=-.5*s});
 b.translate(0,.5*s,0);const m=pbr('rock',2);paint(m);if(p.color)m.color.set(p.color);g.add(M(b,m,'جسم الصخرة'));return g}
export const heightAt=(x,z,a,sd)=>(fbm(x/90+sd,0,z/90+sd)*.5+ridge(x/140+sd,5,z/140+sd)*.9)*a-a*.3;
export function terrain(p={},q=1){const S=p.size||240,A=p.amp||28,sd=p.seed||2,ht=(x,z)=>heightAt(x,z,A,sd)*(p.flat?Math.min(1,Math.max(0,(Math.hypot(x,z)-p.flat)/60)):1),seg=Math.round(110*q)+14,g=new T.Group();g.name='تضاريس';
 const geo=new T.PlaneGeometry(S,S,seg,seg).rotateX(-Math.PI/2),pp=geo.attributes.position;
 for(let i=0;i<pp.count;i++)pp.setY(i,ht(pp.getX(i),pp.getZ(i)));geo.computeVertexNormals();
 const nr=geo.attributes.normal,wl=-A*.12;
 addColor(geo,(c,x,y,z)=>{const i=0;c.set(y<wl+.8?'#cdbb8a':y>A*.55?'#f2f4f6':y>A*.3?'#8a8478':'#9ec27f')});
 const m=pbr('grass',S/10);m.vertexColors=true;g.add(M(geo,m,'سطح الأرض'));
 const w=M(new T.PlaneGeometry(S,S).rotateX(-Math.PI/2),new T.MeshPhysicalMaterial({color:'#1b5e7e',roughness:.05,metalness:0,transparent:true,opacity:.85,clearcoat:1}),'ماء');w.position.y=wl;w.castShadow=false;g.add(w);
 if(p.scatter!==false){const R=rng(sd+9),t=tree({height:8,seed:4},.5),N=Math.round(60*q),ms=[];t.updateMatrixWorld(true);
  t.traverse(o=>{if(o.isMesh)ms.push(o)});const inst=ms.map(o=>{const im=new T.InstancedMesh(o.geometry,o.material,N);im.castShadow=true;im.count=0;im.name='أشجار-'+o.name;return im}),D=new T.Matrix4(),P=new T.Matrix4();
  for(let i=0;inst.length&&i<N*6&&inst[0].count<N;i++){const x=(R()-.5)*S*.9,z=(R()-.5)*S*.9,y=ht(x,z),sl=Math.abs(ht(x+2,z)-y)/2;if(y<wl+1.5||y>A*.35||sl>.5)continue;
   const s=.7+R()*.7;D.makeRotationY(R()*6.28).scale(new T.Vector3(s,s,s)).setPosition(x,y,z);inst.forEach((im,j)=>{P.multiplyMatrices(D,ms[j].matrixWorld);im.setMatrixAt(im.count,P);if(j===0)return})
   inst.forEach(im=>im.count=inst[0].count+1)}
  inst.forEach(im=>g.add(im))}
 return g}

export function water(p={},q=1){const S=p.size||80,g=new T.Group();g.name='ماء';const geo=new T.CircleGeometry(S/2,Math.round(64*q)+16).rotateX(-Math.PI/2);
 displace(geo,v=>{const a=Math.atan2(v.z,v.x),r=Math.hypot(v.x,v.z),k=1+(fbm(Math.cos(a)*1.5+3,Math.sin(a)*1.5,1)-.5)*.35*Math.min(1,r/(S/2));v.x*=k;v.z*=k});
 const m=pbr('water',S/8);m.transparent=true;m.opacity=.88;m.metalness=.1;m.userData.flow=[.004,.002];const w=M(geo,m,'سطح الماء');w.castShadow=false;w.position.y=.02;g.add(w);
 const rim=[];for(let i=0;i<14;i++){const a=i/14*6.28,r=S/2*(.98+.08*fbm(a,1,2)),b=displace(sphere(1.2+i%3*.5,Math.round(2*q)+1),v=>{v.y*=.6;v.multiplyScalar(1+(fbm(v.x+i,v.y,v.z)-.5)*.5)});b.translate(Math.cos(a)*r,.2,Math.sin(a)*r);rim.push(b)}
 g.add(M(mergeGeometries(rim),paint(pbr('rock',2)),'صخور الشاطئ'));return g}
