// خامات PBR إجرائية سلسة التكرار: ألبيدو + خريطة نورمال + خريطة خشونة (بدون تحميل أي صور)
import * as T from 'three';
const hs=(x,y,s)=>{const n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453;return n-Math.floor(n)};
const vn=(x,y,s,P)=>{const xi=Math.floor(x),yi=Math.floor(y),u=x-xi,v=y-yi,m=i=>((i%P)+P)%P,g=(i,j)=>hs(m(i),m(j),s),sm=t=>t*t*(3-2*t),a=sm(u),b=sm(v);
 return g(xi,yi)*(1-a)*(1-b)+g(xi+1,yi)*a*(1-b)+g(xi,yi+1)*(1-a)*b+g(xi+1,yi+1)*a*b};
const fb=(x,y,s,F)=>{let t=0,f=F,m=.5;for(let i=0;i<4;i++){t+=vn(x*f,y*f,s,f)*m;f*=2;m*=.5}return t/.9375};
const RC={asphalt:{c:[48,48,52],v:.35,F:16,r:.92,b:2},concrete:{c:[160,158,152],v:.25,F:8,r:.88,b:1.5},plaster:{c:[235,230,218],v:.1,F:12,r:.9,b:.8},
 grass:{c:[70,120,48],v:.5,F:24,r:.95,b:2.5},rock:{c:[120,115,108],v:.5,F:6,r:.9,b:5,ridge:1},wood:{c:[110,76,46],v:.35,F:4,r:.7,b:2,stripe:1},
 metal:{c:[190,194,198],v:.08,F:3,r:.3,b:.3,metal:1,brush:1},water:{c:[22,90,125],v:.6,F:10,r:.08,b:3},brick:{c:[150,70,52],v:.3,F:8,r:.85,b:3,brick:1},sand:{c:[188,150,96],v:.3,F:9,r:.96,b:1.4,ripple:1}};
export const KINDS=Object.keys(RC);
const cvs=new Map(),N=256;
function gen(k){if(cvs.has(k))return cvs.get(k);const R=RC[k],mk=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c},A=mk(),Nm=mk(),Rg=mk();
 const H=new Float32Array(N*N),mor=new Uint8Array(N*N),ai=A.getContext('2d').createImageData(N,N),ri=Rg.getContext('2d').createImageData(N,N);
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N,v=y/N;let h=fb(u,v,1,R.F);
  if(R.ridge)h=1-Math.abs(h*2-1);
  if(R.stripe)h=.5+.5*Math.sin(2*Math.PI*(8*v+3*fb(u,v,2,4)));
  if(R.brush)h=.5*hs(Math.floor(v*N),0,3)+.5*h;
  if(R.ripple)h=.62*h+.38*(.5+.5*Math.sin(2*Math.PI*(v*9+.55*fb(u,v,3,3))));
  if(R.brick){const row=Math.floor(v*8),xo=((u*4+(row%2)*.5)%1+1)%1,yy=(v*8)%1;if(yy<.1||xo<.04||xo>.96){mor[y*N+x]=1;h=0}else h=.6+.4*h}
  H[y*N+x]=h;const i=(y*N+x)*4,k2=mor[y*N+x]?[190,185,175]:R.c,f=1-R.v+R.v*2*h;
  ai.data.set([k2[0]*f,k2[1]*f,k2[2]*f,255],i);const rr=Math.min(255,(R.r+(h-.5)*.2)*255);ri.data.set([rr,rr,rr,255],i)}
 A.getContext('2d').putImageData(ai,0,0);Rg.getContext('2d').putImageData(ri,0,0);
 const ni=Nm.getContext('2d').createImageData(N,N),h=(x,y)=>H[((y+N)%N)*N+((x+N)%N)];
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){let nx=(h(x-1,y)-h(x+1,y))*R.b,ny=(h(x,y-1)-h(x,y+1))*R.b,nz=1;const l=Math.hypot(nx,ny,nz);ni.data.set([(nx/l*.5+.5)*255,(ny/l*.5+.5)*255,(nz/l*.5+.5)*255,255],(y*N+x)*4)}
 Nm.getContext('2d').putImageData(ni,0,0);const o={A,Nm,Rg,R};cvs.set(k,o);return o}
// خامات حقيقية من Poly Haven (CC0) — تُحمّل كصور، والتكرار بالمتر حسب كل سطح.
const REAL_SRC={sand:{file:'dense_sand'},plaster:{file:'beige_wall_001'},brick:{file:'clay_roof_tiles'},wood:{file:'oak_wood_planks'}};
const _ld=new T.TextureLoader(), _tc=new Map();
function realTex(file,suffix,srgb){
 const key=file+'|'+suffix;
 if(!_tc.has(key)){
  const url=new URL('../../../assets/tex/s_'+file+'_'+suffix+'.jpg',import.meta.url).href;
  const t=_ld.load(url); t.wrapS=t.wrapT=T.RepeatWrapping; t.anisotropy=8;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  _tc.set(key,t);
 }
 return _tc.get(key);
}
export function pbr(kind,rep=1){
 const cfg=REAL_SRC[kind];
 if(cfg){
  const mk=(suffix,srgb)=>{const t=realTex(cfg.file,suffix,srgb).clone();t.needsUpdate=true;t.repeat.set(rep,rep);return t};
  return new T.MeshStandardMaterial({map:mk('diff',1),normalMap:mk('nor'),roughnessMap:mk('rough'),roughness:1,metalness:0});
 }
 return pbrProc(kind,rep);
}
function pbrProc(kind,rep=1){const{A,Nm,Rg,R}=gen(kind),t=(c,s)=>{const x=new T.CanvasTexture(c);x.wrapS=x.wrapT=T.RepeatWrapping;x.repeat.set(rep,rep);x.anisotropy=4;if(s)x.colorSpace=T.SRGBColorSpace;return x};
 return new T.MeshStandardMaterial({map:t(A,1),normalMap:t(Nm),roughnessMap:t(Rg),roughness:1,metalness:R.metal?.95:0})}
