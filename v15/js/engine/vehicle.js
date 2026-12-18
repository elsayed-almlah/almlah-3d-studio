import * as T from 'three';
import {rbox,poly,sphere,part,pn,merged} from './kit.js';
const V={sedan:{W:1.85,low:[[-2.35,.42],[-2.35,.88],[-2,.98],[1.1,.98],[2,.92],[2.35,.72],[2.35,.42]],cab:[[-1.15,.98],[-.7,1.46],[.5,1.46],[1.2,.98]],ax:[1.45,-1.4],r:.34},
 suv:{W:1.95,low:[[-2.45,.5],[-2.45,1.2],[1.3,1],[2.05,.95],[2.45,.75],[2.45,.5]],cab:[[-2.3,1.2],[-2,1.75],[.7,1.75],[1.35,1]],ax:[1.55,-1.5],r:.4},
 pickup:{W:2,low:[[-2.6,.5],[-2.6,1.05],[-.3,1.05],[1.6,1],[2.6,.75],[2.6,.5]],cab:[[-.35,1.05],[0,1.7],[1,1.7],[1.55,1.05]],ax:[1.7,-1.7],r:.4,bed:1},
 truck:{W:2.4,low:[[-4,.7],[-4,1],[3.2,1],[3.5,.8],[3.5,.7]],cab:[[2,1],[2.1,2.8],[3.35,2.8],[3.5,1.1]],ax:[2.9,-1.6,-3],r:.5,cargo:1},
 bus:{W:2.5,low:[[-5.5,.5],[-5.5,2.9],[5.2,2.9],[5.5,2.4],[5.5,.5]],ax:[3.4,-3.4],r:.5,band:1}};
export const KINDS=Object.keys(V);
const MT=(c,m,r)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r});
function wheel(r,q){const g=new T.Group(),dk=MT('#111',0,.9),ch=MT('#cfd3d7',1,.25);g.name='عجلة';
 g.add(part(new T.TorusGeometry(r*.78,r*.22,Math.round(10*q)+6,Math.round(24*q)+10),dk,'إطار'),part(new T.CylinderGeometry(r*.6,r*.6,.2,Math.round(20*q)+8).rotateX(Math.PI/2),ch,'جنط'));
 if(q>.4)for(let i=0;i<5;i++){const s=new T.CapsuleGeometry(.03,r*.9,3,6);s.rotateZ(i*Math.PI*2/5);g.add(part(s,ch,'برمق'))}return g}
export function vehicle(p={},q=1){const k=V[p.kind]||V.sedan,g=new T.Group(),W=k.W;g.name=V[p.kind]?p.kind:'sedan';
 const paint=pn(new T.MeshPhysicalMaterial({color:p.color||'#b3261e',metalness:.6,roughness:.25,clearcoat:1,clearcoatRoughness:.08})),glass=new T.MeshPhysicalMaterial({color:'#0a141c',metalness:.9,roughness:.04}),dark=MT('#141414',0,.7);
 const xf=Math.max(...k.low.map(a=>a[0])),xr=Math.min(...k.low.map(a=>a[0])),top=Math.max(...k.low.map(a=>a[1]));
 g.add(part(poly(k.low,W,.08),paint,'هيكل'));g.add(part(rbox(xf-xr-.3,.18,W-.3,.04),dark,'قاع',(xf+xr)/2,.42,0));
 if(k.cab){g.add(part(poly(k.cab,W-.3,.03),glass,'زجاج'));const[a,b]=[k.cab[1],k.cab[2]];g.add(part(poly([[a[0]+.1,a[1]+.02],[b[0]-.1,b[1]+.02],[b[0]-.1,b[1]-.05],[a[0]+.1,a[1]-.05]],W-.2,.02),paint,'سقف'))}
 if(k.band){g.add(part(rbox(xf-xr-.8,.95,W+.02,.05),glass,'زجاج جانبي',-.3,2.3,0),part(rbox(.06,1.3,W-.3,.02),glass,'زجاج أمامي',xf+.01,2.2,0))}
 if(k.cargo)g.add(part(rbox(5.6,2.5,W,.08),MT('#dcdcdc',0,.6),'صندوق الحمولة',-1.9,2.3,0));
 if(k.bed){for(const z of[-1,1])g.add(part(rbox(2.2,.35,.06,.02),paint,'جدار الصندوق',-1.6,1.2,z*(W/2-.03)));g.add(part(rbox(.06,.35,W-.1,.02),paint,'باب خلفي',-2.58,1.2,0))}
 const lamp=(c,x,s)=>{for(const z of[-1,1]){const e=sphere(.14,Math.round(2*q)+1);e.scale(.6,.7,1.5);g.add(part(e,new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:1.6}),s,x,Math.min(top-.25,1.0),z*W*.32))}};
 lamp('#fff6d8',xf-.05,'مصباح أمامي');lamp('#ff1a1a',xr+.05,'مصباح خلفي');
 const bp=new T.CapsuleGeometry(.1,W-.5,4,8);bp.rotateX(Math.PI/2);g.add(part(bp,dark,'مصد أمامي',xf-.05,.5,0),part(bp.clone(),dark,'مصد خلفي',xr+.05,.5,0),part(rbox(.05,.22,W*.5,.04),dark,'شبك',xf+.02,.7,0));
 if(k.cab)for(const z of[-1,1])g.add(part(sphere(.08,Math.round(2*q)+1).scale(1.4,.9,1),paint,'مرآة',k.cab[3][0]-.15,k.cab[0][1]+.05,z*(W/2+.08)));
 for(const x of k.ax)for(const z of[-1,1]){const w=wheel(k.r,q);w.position.set(x,k.r,z*(W/2-.12));g.add(w)}return g}
