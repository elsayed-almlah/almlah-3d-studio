import * as T from 'three';
import {rbox,rng,part} from './kit.js';
import {pbr} from './pbr.js';
import {house,building} from './arch.js';
import {vehicle} from './vehicle.js';
import {road} from './infra.js';
import {tree,terrain} from './nature.js';
export function city(p={},q=1){const n=Math.min(p.blocks||4,8),R=rng(p.seed||7),g=new T.Group(),B=44,RW=14,S=B+RW,half=n*S/2,span=n*S+RW;g.name='مدينة';
 const arche=[house({floors:2,color:'#efe8da'},q*.5),house({floors:3,color:'#d8c9a8'},q*.5),building({floors:12,w:14,d:14},q*.5),building({floors:24,w:16,d:16,color:'#8fb0cc'},q*.5),building({floors:40,w:18,d:18,color:'#6f8fae'},q*.5)];
 const cars=['sedan','suv','pickup','bus'].map((k,i)=>vehicle({kind:k,color:['#b3261e','#1f4e9c','#f2f2f0','#e6b800'][i]},q*.5)),tr=tree({height:8},q*.5);
 if(!p.noGround){const gr=new T.Mesh(new T.PlaneGeometry(span+80,span+80).rotateX(-Math.PI/2),pbr('grass',span/10));gr.name='أرض';gr.position.y=-.05;gr.receiveShadow=true;g.add(gr)}
 const rd=road({length:span,lanes:3},q*.5);rd.name='شوارع';
 for(let i=0;i<=n;i++){const a=rd.clone(),b=rd.clone();a.position.z=-half+i*S;b.rotation.y=Math.PI/2;b.position.x=-half+i*S;g.add(a,b)}
 const pad=pbr('concrete',3);
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){const cx=-half+(i+.5)*S,cz=-half+(j+.5)*S,dist=Math.hypot(cx,cz)/half;g.add(part(rbox(B-8,.3,B-8,.08),pad,'رصيف الحي',cx,.15,cz));
  for(const[a,b]of[[-1,-1],[1,-1],[-1,1],[1,1]]){const k=R()*R()*(1.3-dist),u=arche[k<.15?(R()<.5?0:1):k<.4?2:k<.7?3:4].clone();u.position.set(cx+a*10.5,.3,cz+b*10.5);u.rotation.y=R()<.5?0:Math.PI;g.add(u)}
  const t1=tr.clone();t1.position.set(cx,.3,cz);g.add(t1)}
 for(let i=0;i<Math.min(30,n*6);i++){const c=cars[i%4].clone(),r=(R()*(n+1)|0)*S-half,al=(R()-.5)*span*.9,s=R()<.5?-1:1;if(R()<.5){c.position.set(al,.02,r+s*2.5);c.rotation.y=s>0?0:Math.PI}else{c.position.set(r+s*2.5,.02,al);c.rotation.y=s>0?-Math.PI/2:Math.PI/2}g.add(c)}return g}
export function world(p={},q=1){const g=new T.Group();g.name='عالم';g.add(terrain({size:420,flat:130,amp:30,seed:p.seed||4},q),city({blocks:3,noGround:true,seed:11},q*.7));return g}
