import * as T from 'three';
import {rbox,panel,poly,lathe,part,pn,put,merged,mergeGeometries} from './kit.js';
import {pbr} from './pbr.js';
import {KINDS as FK} from './furniture.js';
const paintM=(m,c)=>{pn(m);if(c)m.color.set(c);return m};
const glassM=()=>new T.MeshPhysicalMaterial({color:'#9cc3e2',metalness:.1,roughness:.05,transparent:true,opacity:.45});
export function house(p={},q=1){
 const f=p.floors||2,w=p.w||12,d=p.d||9,fh=3.15,h=f*fh,t=.28,g=new T.Group();g.name='منزل';
 const y0=h/2+.3, base=.55, col=p.color||'#efe8da';
 const wallM=paintM(pbr('plaster',3),col), stoneM=pbr('concrete',2), woodM=pbr('wood',1), tileM=pbr('brick',1);
 const W2=w/2, D2=d/2, eave=.75, roofH=p.roofH||Math.max(2.2,w*.24), flat=p.roof==='flat';
 const winW=1.32, winH=1.5, doorW=1.35, doorH=2.35;

 g.add(part(rbox(w+.9,base,d+.9,.06),stoneM,'قاعدة حجرية',0,base/2,0));
 g.add(part(rbox(w+.2,.18,d+.2,.03),stoneM,'كورنيش',0,h+.28,0));

 const sides=[
  {W:w,n:3,door:true,ry:0,z:D2,x:0},
  {W:w,n:3,door:false,ry:Math.PI,z:-D2,x:0},
  {W:d,n:2,door:false,ry:Math.PI/2,z:0,x:W2},
  {W:d,n:2,door:false,ry:-Math.PI/2,z:0,x:-W2}
 ];
 const walls=[],glass=[],frames=[],sills=[],doorParts=[];
 for(const sd of sides){
  const holes=[];
  for(let i=0;i<f;i++)for(let j=0;j<sd.n;j++){
   const cx=-sd.W/2+(j+.5)*sd.W/sd.n, cy=-h/2+i*fh+fh*.58;
   if(sd.door&&i===0&&j===Math.floor(sd.n/2))continue;
   holes.push([cx,cy,winW,winH]);
  }
  if(sd.door)holes.push([0,-h/2+doorH/2+.08,doorW,doorH]);
  walls.push(put(panel(sd.W,h,t,holes),[0,0],sd.ry,sd.x,y0,sd.z));
  for(const[cx,cy,hw,hh]of holes){
   if(sd.door&&hh>2){
    const dg=new T.BoxGeometry(doorW-.12,doorH-.06,.09);
    dg.translate(0,0,.02);
    doorParts.push(put(dg,[cx,cy],sd.ry,sd.x,y0,sd.z));
    continue;
   }
   glass.push(put(new T.PlaneGeometry(hw-.06,hh-.06).translate(0,0,-.07),[cx,cy],sd.ry,sd.x,y0,sd.z));
   frames.push(put(panel(hw+.18,hh+.18,.14,[[0,0,hw-.06,hh-.06]]).translate(0,0,-.02),[cx,cy],sd.ry,sd.x,y0,sd.z));
   sills.push(put(rbox(hw+.42,.13,.34,.02),[cx,cy-hh/2-.1],sd.ry,sd.x,y0,sd.z));
  }
 }
 g.add(part(merged(walls),wallM,'جدران'));
 g.add(part(merged(glass),glassM(),'زجاج'));
 g.add(part(merged(frames),woodM,'إطارات النوافذ'));
 g.add(part(merged(sills),stoneM,'حلق النوافذ'));
 if(doorParts.length){
  g.add(part(merged(doorParts),woodM,'باب'));
  g.add(part(rbox(doorW+.5,.16,1.3,.04),stoneM,'درجة الباب',0,.08,D2+.55));
  g.add(part(rbox(doorW+.7,.14,.9,.03),woodM,'مظلة الباب',0,doorH+.55,D2+.42));
 }
 const top=h+.37;
 if(flat){
  g.add(part(rbox(w+.5,.3,d+.5,.05),stoneM,'سطح مسطح',0,top+.15,0));
  for(const[px,pz,pw,pd]of[[0,D2+.2,w+.5,.3],[0,-D2-.2,w+.5,.3],[W2+.2,0,.3,d+.5],[-W2-.2,0,.3,d+.5]])
   g.add(part(rbox(pw,.75,pd,.03),wallM,'حاجز السطح',px,top+.5,pz));
  g.add(part(rbox(.9,1.1,.9,.03),stoneM,'مدخنة',W2*.45,top+.85,-D2*.3));
 } else {
  const x2=W2+eave, z2=D2+eave, slopeLen=Math.hypot(x2,roofH);
  tileM.map.repeat.set((2*z2)/0.45,slopeLen/0.45);
  if(tileM.normalMap)tileM.normalMap.repeat.set((2*z2)/0.45,slopeLen/0.45);
  if(tileM.roughnessMap)tileM.roughnessMap.repeat.set((2*z2)/0.45,slopeLen/0.45);
  const quad=(a,b,c,dd)=>{
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.BufferAttribute(new Float32Array([...a,...b,...c,...a,...c,...dd]),3));
   geo.setAttribute('uv',new T.BufferAttribute(new Float32Array([0,0,1,0,1,1,0,0,1,1,0,1]),2));
   geo.computeVertexNormals();return geo;
  };
  const ridge=top+roofH;
  g.add(part(quad([0,ridge,-z2],[0,ridge,z2],[x2,top,z2],[x2,top,-z2]),tileM,'سقف شرقي'));
  g.add(part(quad([0,ridge,z2],[0,ridge,-z2],[-x2,top,-z2],[-x2,top,z2]),tileM,'سقف غربي'));
  const tri=new T.Shape();tri.moveTo(-x2,0);tri.lineTo(x2,0);tri.lineTo(0,roofH);tri.closePath();
  const triGeo=new T.ExtrudeGeometry(tri,{depth:.14,bevelEnabled:false});
  for(const zz of[z2-.07,-z2-.07]){
   const gm=triGeo.clone();gm.translate(0,top,zz);
   g.add(part(gm,wallM,'جدار السقف'));
  }
  g.add(part(rbox(.42,.24,2*z2+.1,.05),tileM,'قمة السقف',0,ridge+.05,0));
  for(const sx of[1,-1]){
   g.add(part(rbox(.16,.3,2*z2+.1,.03),woodM,'حافة السقف',sx*x2,top-.1,0));
  }
  g.add(part(rbox(.95,1.5,.95,.04),stoneM,'مدخنة',W2*.42,top+.9,-D2*.35));
  if(f>1){
   g.add(part(rbox(3.2,.16,1.3,.03),stoneM,'شرفة',-w*.2,top-.9,D2+.5));
   for(let i=0;i<=7;i++)g.add(part(new T.CapsuleGeometry(.022,1,2,6),stoneM,'درابزين',-w*.2-1.5+i*.44,top-.35,D2+1.1));
  }
 }
 return g}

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
