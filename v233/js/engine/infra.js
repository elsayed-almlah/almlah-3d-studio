import * as T from 'three';
import {tube,lathe,rbox,sweep,part,merged,mergeGeometries} from './kit.js';
import {pbr} from './pbr.js';
const V3=a=>a.map(p=>new T.Vector3(...p));
const curve=(c,L)=>new T.CatmullRomCurve3(V3(c==='s'?[[-L/2,0,0],[-L/6,0,L*.12],[L/6,0,-L*.12],[L/2,0,0]]:c==='bend'?[[-L/2,0,0],[0,0,0],[L*.35,0,L*.25],[L*.5,0,L*.6]]:[[-L/2,0,0],[0,0,0],[L/2,0,0]]));
const DS=T.DoubleSide,mk=(m)=>{m.side=DS;return m};
export function road(p={},q=1){const L=p.length||80,n=Math.min(p.lanes||2,8),W=n*3.6,g=new T.Group(),c=curve(p.curve,L),N=Math.round(L/2*q)+10,P=c.getPoints(N);g.name='شارع';
 g.add(part(sweep([[-W/2,.02],[W/2,.02]],P),mk(pbr('asphalt',1)),'أسفلت'));
 g.add(part(merged([1,-1].map(s=>sweep([[s*W/2,.02],[s*W/2,.17],[s*(W/2+.2),.17],[s*(W/2+3),.17],[s*(W/2+3),.02]],P))),mk(pbr('concrete',1)),'أرصفة'));
 const wh=new T.MeshStandardMaterial({color:'#eee',roughness:.6,side:DS}),yl=new T.MeshStandardMaterial({color:'#e6b800',roughness:.6,side:DS}),ln=(x)=>sweep([[x-.08,.03],[x+.08,.03]],P);
 g.add(part(merged([ln(-W/2+.3),ln(W/2-.3)]),wh,'خطوط الحافة'));
 const dash=[];for(let i=1;i<n;i++){const x=-W/2+i*3.6;if(n%2===0&&i===n/2){g.add(part(merged([ln(x-.15),ln(x+.15)]),yl,'خط أصفر مزدوج'));continue}for(let j=0;j+2<P.length;j+=4)dash.push(sweep([[x-.08,.03],[x+.08,.03]],[P[j],P[j+1],P[j+2]]))}
 if(dash.length)g.add(part(merged(dash),wh,'خطوط متقطعة'));
 if(q>.3){const pole=[],lamps=[],step=Math.max(6,Math.round(25*N/L)),m=new T.MeshStandardMaterial({color:'#333',metalness:.8,roughness:.5});
  for(let i=step;i<P.length-1;i+=step){const tg=P[i+1].clone().sub(P[i-1]).normalize(),sd=new T.Vector3(0,1,0).cross(tg).normalize(),s=(i/step)%2?1:-1,o=P[i].clone().addScaledVector(sd,s*(W/2+1.5));
   pole.push(lathe([[.12,0],[.08,.3],[.07,7]],8).translate(o.x,.17,o.z),tube([[o.x,7.1,o.z],[o.x-sd.x*s*.5,7.6,o.z-sd.z*s*.5],[o.x-sd.x*s*1.6,7.4,o.z-sd.z*s*1.6]],6,.04,5));
   lamps.push(new T.SphereGeometry(.22,10,8).scale(1.4,.6,1).translate(o.x-sd.x*s*1.6,7.3,o.z-sd.z*s*1.6))}
  if(pole.length)g.add(part(mergeGeometries(pole),m,'أعمدة إنارة'),part(mergeGeometries(lamps),new T.MeshStandardMaterial({color:'#fff1c0',emissive:'#fff1c0',emissiveIntensity:3}),'مصابيح'))}
 return g}
export function bridge(p={},q=1){const L=p.length||90,W=12,g=new T.Group(),k=p.kind||'beam',P=curve('',L).getPoints(Math.round(30*q)+8);g.name='جسر';const co=pbr('concrete',2),st=pbr('metal',1);
 g.add(part(sweep([[-W/2,0],[W/2,0],[W/2,-1.2],[-W/2,-1.2],[-W/2,0]],P),mk(co),'جسم الجسر'),part(sweep([[-W/2+.8,.03],[W/2-.8,.03]],P),mk(pbr('asphalt',1)),'سطح الطريق'));
 const rl=[];for(const s of[-1,1]){rl.push(tube(P.map(a=>[a.x,1.1,s*(W/2-.2)]),P.length,.05,5));for(let i=0;i<P.length;i+=3)rl.push(new T.CylinderGeometry(.04,.04,1.1,6).translate(P[i].x,.55,s*(W/2-.2)))}
 g.add(part(mergeGeometries(rl),st,'درابزين'));const col=[],cab=[];
 const pier=x=>lathe([[1.3,-10],[.9,-9],[.9,-2],[1.5,-1.2]],Math.round(14*q)+6).translate(x,0,0);
 if(k==='arch'){const A=[];for(let i=0;i<=24;i++){const x=-L/2+i*L/24;A.push([x,-1.2-10*Math.pow(2*x/L,2),0])}for(const z of[-1,1]){cab.push(tube(A.map(a=>[a[0],a[1],z*(W/2-1)]),30,.6,Math.round(8*q)+4));for(let i=2;i<24;i+=2)cab.push(new T.CylinderGeometry(.12,.12,A[i][1]*-1-1.2,6).translate(A[i][0],(A[i][1]-1.2)/2,z*(W/2-1)))}col.push(pier(-L/2),pier(L/2))}
 else if(k==='suspension'){for(const x of[-.3,.3])for(const z of[-1,1])col.push(lathe([[.9,-10],[.6,0],[.45,22]],10).translate(x*L,0,z*(W/2+.3)));
  for(const z of[-1,1]){const C=[];for(let i=0;i<=20;i++){const x=-L/2+i*L/20,e=x/L,y=Math.abs(e)>.3?22-(Math.abs(e)-.3)*(22-.2)/.2*0-((Math.abs(e)-.3)/.2)*21.8:22-Math.pow(e/.3,2)*18;C.push([x,Math.max(y,1.2),z*(W/2+.3)])}cab.push(tube(C,40,.15,6));for(let i=1;i<20;i++)cab.push(new T.CylinderGeometry(.04,.04,C[i][1]-.1,5).translate(C[i][0],C[i][1]/2,C[i][2]))}}
 else{for(const x of[-.33,0,.33])col.push(pier(x*L))}
 if(col.length)g.add(part(mergeGeometries(col),co,'أعمدة وأبراج'));if(cab.length)g.add(part(mergeGeometries(cab),st,'أقواس وكابلات'));return g}
