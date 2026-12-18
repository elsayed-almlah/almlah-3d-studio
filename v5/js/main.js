import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OBJLoader} from 'three/addons/loaders/OBJLoader.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {OBJExporter} from 'three/addons/exporters/OBJExporter.js';
import {parse} from './parser.js';
import {makeAsset,engines} from './engine/registry.js';
import {initTree} from './tree.js';
import {textToGLB,imagesToGLB,parseBatchPrompts} from './ai.js';
import {saveBlob,projects,migrate} from './io.js';
const $=s=>document.querySelector(s);
const say=(t,bad)=>{const m=$('#msg');m.textContent=t;m.className=bad?'bad show':'show';clearTimeout(say.t);say.t=setTimeout(()=>m.className='',4000)};
const coarse=matchMedia('(pointer:coarse)').matches;
const R=new THREE.WebGLRenderer({canvas:$('#c'),antialias:!coarse});
R.setPixelRatio(Math.min(devicePixelRatio,coarse?1.5:2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;
const scene=new THREE.Scene();scene.background=new THREE.Color('#0b0b0b');
scene.environment=new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(),.04).texture;
const cam=new THREE.PerspectiveCamera(45,1,.1,5000),ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.maxPolarAngle=Math.PI*.495;
scene.add(new THREE.HemisphereLight('#fff5e0','#202020',.5));
const sun=new THREE.DirectionalLight('#fff1d6',2.2);sun.castShadow=true;sun.shadow.mapSize.set(coarse?1024:2048,coarse?1024:2048);sun.shadow.bias=-.0005;sun.shadow.normalBias=.05;scene.add(sun,sun.target);
const grid=new THREE.GridHelper(400,80,0xd4af37,0x3a3320);grid.position.y=-.02;scene.add(grid);
const catcher=new THREE.Mesh(new THREE.PlaneGeometry(4000,4000).rotateX(-Math.PI/2),new THREE.ShadowMaterial({opacity:.35}));catcher.position.y=-.01;catcher.receiveShadow=true;scene.add(catcher);
const world=new THREE.Group();scene.add(world);
const tree=initTree({$,scene,getModel:()=>model,say,onStruct:()=>dropLOD()});
function dropLOD(){mark();const a=[];model.traverse(o=>o.isLOD&&a.push(o));a.forEach(l=>{const p=l.parent,o=l.levels[0].object;p.add(o);p.remove(l)})}
const mark=()=>{model&&model.userData.asset&&(model.userData.asset.edited=1)};
const flows=[];
const walkL0=(o,f)=>{f(o);(o.isLOD?[o.levels[0].object]:o.children).forEach(c=>walkL0(c,f))};
let model=null;const base=new THREE.Vector3(1,1,1);
function fit(){const m=$('main');R.setSize(m.clientWidth,m.clientHeight,false);cam.aspect=m.clientWidth/m.clientHeight;cam.updateProjectionMatrix()}
new ResizeObserver(fit).observe($('main'));fit();
R.setAnimationLoop(()=>{if(document.body.dataset.tab==='game')return;tree.update();flows.forEach(m=>{for(const t of[m.map,m.normalMap])t&&(t.offset.x+=m.userData.flow[0],t.offset.y+=m.userData.flow[1])});ctl.autoRotate=$('#rot').checked;ctl.update();R.render(scene,cam)});

const mats=()=>{const a=new Set();model&&model.traverse(m=>{if(m.isMesh)[].concat(m.material).forEach(x=>a.add(x))});return[...a]};
const paintSet=()=>{const sn=tree.selectedNodes(),a=sn.length?[...new Set(sn.flatMap(n=>{const r=[];n.traverse(m=>m.isMesh&&r.push(...[].concat(m.material)));return r}))]:mats(),p=a.filter(m=>m.userData&&m.userData.paint);return p.length?p:a};
function seat(){model.position.y=0;model.updateMatrixWorld(true);model.position.y=-new THREE.Box3().setFromObject(model).min.y}
function info(){const b=new THREE.Box3().setFromObject(model),s=b.getSize(new THREE.Vector3());let tri=0;walkL0(model,m=>{if(m.isMesh){const g=m.geometry;tri+=(g.index?g.index.count:g.attributes.position.count)/3}});
 $('#hud').textContent=`${s.x.toFixed(1)}×${s.y.toFixed(1)}×${s.z.toFixed(1)} م | مثلثات: ${Math.round(tri).toLocaleString('ar-EG')}`}
function syncDims(){for(const[k,v]of[['W',base.x],['H',base.y],['D',base.z]])$('#'+k).value=(v*model.scale[{W:'x',H:'y',D:'z'}[k]]).toFixed(2)}
function frame(){const m=Math.max(base.x,base.y,base.z),d=m*1.5+5,s=Math.max(25,m*.9);
 ctl.target.set(0,base.y*.4,0);cam.position.set(d*.8,base.y*.4+d*.5,d*.9);ctl.maxDistance=d*8;
 Object.assign(sun.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:1,far:m*4+300});sun.shadow.camera.updateProjectionMatrix();sun.position.set(s,s*1.6,s*.7)}
function dispose(o){o.traverse(m=>{if(m.isMesh){m.geometry.dispose()}})}
const ascii=n=>n.replace(/[^A-Za-z0-9._-]+/g,'-').replace(/^-+|-+$/g,'')||'model';
const fbase=()=>'elmallah-'+(model.userData.slug||'model');
function setModel(o,name='مجسم',slug='model'){if(model){world.remove(model);dispose(model)}
 model=o;o.name=name;o.userData.slug=slug;o.scale.set(1,1,1);o.position.set(0,0,0);tree.clear();o.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true}});o.updateMatrixWorld(true);
 new THREE.Box3().setFromObject(o).getSize(base);base.max(new THREE.Vector3(.001,.001,.001));world.add(o);seat();frame();syncDims();info();tree.render();flows.length=0;mats().forEach(m=>m.userData.flow&&flows.push(m))}
function gen(text){const s=parse(text);if(!s)return say('لم أفهم الوصف. جرّب: منزل، برج، سيارة، شاحنة، حافلة، شارع، مدينة، عالم',1);
 const EN={tree:'nature.tree',rock:'nature.rock',terrain:'nature.terrain',water:'nature.water',house:'arch.house',building:'arch.building',room:'arch.interior',vehicle:'vehicle',furn:'furn',road:'infra.road',bridge:'infra.bridge',city:'city.city',world:'city.world'};
 try{const P={seed:1+Math.floor(Math.random()*99),color:s.color,floors:s.floors||undefined,length:s.length||undefined,lanes:s.lanes||undefined,blocks:s.blocks||undefined,kind:s.kind,species:s.species,curve:s.curve};if(s.size){P.height=s.size;P.size=s.size}
  setModel(makeAsset(EN[s.type],P),s.label,s.type);say('تم إنشاء: '+s.label)}catch(e){console.error(e);say('خطأ أثناء الإنشاء: '+e.message,1)}}
$('#gen').onclick=()=>gen($('#txt').value);
document.querySelectorAll('.chips button').forEach(b=>b.onclick=()=>{$('#txt').value=b.dataset.t;gen(b.dataset.t)});
document.querySelectorAll('.category-card').forEach(b=>b.onclick=()=>{
 $('#aiPrompt').value=b.dataset.t||'';$('#aiCategory').value=b.dataset.cat||'general';
 if(matchMedia('(max-width:800px)').matches){$('#panel').classList.add('open');$('#tgl').setAttribute('aria-expanded','true')}
 $('#aiCreateTitle').scrollIntoView({behavior:'smooth',block:'start'});say('تم اختيار القسم. أضف وصفك ثم اضغط إنشاء بالذكاء الاصطناعي.');
});
$('#tgl').onclick=()=>{const p=$('#panel');p.classList.toggle('open');$('#tgl').setAttribute('aria-expanded',p.classList.contains('open')?'true':'false')};
$('#panelClose').onclick=()=>{$('#panel').classList.remove('open');$('#tgl').setAttribute('aria-expanded','false')};
$('#rst').onclick=()=>model&&frame();

// الأبعاد والخامات
const need=()=>model||(say('أنشئ أو استورد مجسمًا أولًا',1),null);
for(const k of['W','H','D'])$('#'+k).oninput=()=>{if(!model)return;const v=parseFloat($('#'+k).value);if(!(v>0))return;
 model.scale[{W:'x',H:'y',D:'z'}[k]]=v/base[{W:'x',H:'y',D:'z'}[k]];seat();info()};
$('#col').oninput=e=>need()&&(model.userData.asset&&(model.userData.asset.color=e.target.value),1)&&paintSet().forEach(m=>m.color&&m.color.set(e.target.value));
$('#rough').oninput=e=>need()&&paintSet().forEach(m=>{if('roughness'in m)m.roughness=+e.target.value});
$('#metal').oninput=e=>need()&&paintSet().forEach(m=>{if('metalness'in m)m.metalness=+e.target.value});
$('#wire').onchange=e=>need()&&mats().forEach(m=>m.wireframe=e.target.checked);
$('#shd').onchange=e=>{sun.castShadow=e.target.checked;catcher.visible=e.target.checked;model&&mats().forEach(m=>m.needsUpdate=true)};
$('#sun').oninput=e=>sun.intensity=+e.target.value;

// الصورة المرجعية
let imgFile=null;let img=null,imgUrl=null,avg='#d4af37';
$('#img').onchange=e=>{const f=e.target.files[0];if(!f)return;imgFile=f;imgUrl&&URL.revokeObjectURL(imgUrl);imgUrl=URL.createObjectURL(f);const im=new Image();
 im.onload=()=>{img=im;$('#prev').src=imgUrl;const c=document.createElement('canvas');c.width=c.height=1;const x=c.getContext('2d');x.drawImage(im,0,0,1,1);const[r,g,b]=x.getImageData(0,0,1,1).data;avg='#'+[r,g,b].map(v=>v.toString(16).padStart(2,'0')).join('');say('تم تحميل الصورة')};
 im.onerror=()=>say('تعذر قراءة الصورة',1);im.src=imgUrl};
$('#relief').onclick=()=>{if(!img)return say('اختر صورة أولًا',1);const w=128,h=Math.max(8,Math.round(128*img.height/img.width)),c=document.createElement('canvas');c.width=w;c.height=h;
 const x=c.getContext('2d');x.drawImage(img,0,0,w,h);const px=x.getImageData(0,0,w,h).data,dep=+$('#depth').value,W=20,Hh=W*h/w;
 const geo=new THREE.PlaneGeometry(W,Hh,w-1,h-1),p=geo.attributes.position,col=new Float32Array(p.count*3);
 for(let i=0;i<p.count;i++){const r=px[i*4]/255,g=px[i*4+1]/255,b=px[i*4+2]/255;p.setZ(i,(.299*r+.587*g+.114*b)*dep);col.set([r,g,b],i*3)}
 geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.computeVertexNormals();
 const grp=new THREE.Group(),m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.6});m.userData.paint=1;
 const a=new THREE.Mesh(geo,m);a.position.y=Hh/2+.3;const frame_=new THREE.Mesh(new THREE.BoxGeometry(W+.8,Hh+.8,.4),new THREE.MeshStandardMaterial({color:'#d4af37',metalness:.9,roughness:.3}));frame_.position.set(0,Hh/2+.3,-.25);
 grp.add(a,frame_);setModel(grp,'نقش من صورة','relief');say('تم إنشاء النقش البارز')};
$('#imgtex').onclick=()=>{if(!need())return;if(!img)return say('اختر صورة أولًا',1);const t=new THREE.TextureLoader().load(imgUrl);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;
 paintSet().forEach(m=>{m.map=t;m.vertexColors=false;m.color&&m.color.set('#ffffff');m.needsUpdate=true});say('طُبّقت الصورة كخامة')};
$('#imgcol').onclick=()=>{if(!img)return say('اختر صورة أولًا',1);$('#col').value=avg;$('#col').oninput({target:$('#col')});};

const PROXYK='elmallah3d.ai.threews.proxy';
$('#threeWsProxy').value=localStorage.getItem(PROXYK)||'https://el-sayed-mallah-3d-proxy.mnzxgh1.workers.dev';
function updateAIStatus(){const ready=!!$('#threeWsProxy').value.trim();$('#aiStatus').dataset.state=ready?'configured':'off';$('#aiStatusText').textContent=ready?'اتصال خادم التوليد محفوظ — النص والصورة والجودة القياسية متاحة حسب الحصة':'أدخل رابط Cloudflare Worker المنشور لتفعيل التوليد'}
$('#threeWsProxy').addEventListener('change',()=>{try{const u=$('#threeWsProxy').value.trim();if(u)localStorage.setItem(PROXYK,u);else localStorage.removeItem(PROXYK)}catch{}updateAIStatus()});updateAIStatus();
function parseAIGLB(buffer,label){return new Promise((resolve,reject)=>new GLTFLoader().parse(buffer,'',g=>{g.scene.name=label;resolve(g.scene)},reject))}
function showAIGroup(items){const group=new THREE.Group();for(const item of items)group.add(item);setModel(group,items.length>1?'دفعة مجسمات بالذكاء الاصطناعي':items[0]?.name||'مجسم مولّد','ai-batch');say(`تم تحميل ${items.length} مجسم حقيقي داخل المشهد`)}
async function runTextBatch(){let prompts;try{prompts=parseBatchPrompts($('#aiPrompt').value,$('#aiBatch').value,8)}catch(e){return say(e.message,1)}const proxy=$('#threeWsProxy').value.trim();if(!proxy)return say('أدخل رابط Cloudflare Worker المنشور أولًا',1);const btn=$('#aiTextGo'),items=[];btn.disabled=true;updateAIStatus();try{for(let i=0;i<prompts.length;i++){say(`بدء المجسم ${i+1} من ${prompts.length}...`);try{const b=await textToGLB(prompts[i],proxy,{category:$('#aiCategory').value,tier:$('#aiQuality').value,onStatus:t=>say(`(${i+1}/${prompts.length}) ${t}`)});items.push(await parseAIGLB(b,`مجسم ${i+1}: ${prompts[i].slice(0,40)}`))}catch(e){say(`تعذر إنشاء المجسم ${i+1}: ${e.message}`,1);if(/طلبت دفعًا|رفضت الطلب|حد الاستخدام المجاني/.test(e.message))break}}if(items.length)showAIGroup(items);else say('لم ينجح أي طلب في هذه الدفعة',1)}finally{btn.disabled=false;btn.textContent='✦ أنشئ المجسم / نفّذ الأوامر'}}
$('#aiTextGo').onclick=runTextBatch;
$('#aiImageGo').onclick=async()=>{const files=$('#aiImages').files,proxy=$('#threeWsProxy').value.trim();if(!files.length)return say('اختر صورة واحدة على الأقل',1);if(!proxy)return say('أدخل رابط Cloudflare Worker المنشور أولًا',1);const btn=$('#aiImageGo');btn.disabled=true;try{const b=await imagesToGLB(files,proxy,{prompt:$('#aiImagePrompt').value,tier:$('#aiQuality').value,onStatus:say});const obj=await parseAIGLB(b,'مجسم مولّد من الصور');showAIGroup([obj])}catch(e){say('لم يكتمل تحويل الصورة: '+e.message,1)}finally{btn.disabled=false;btn.textContent='▧ حوّل الصور إلى مجسم 3D'}};
// استيراد وتصدير
$('#imp').onchange=async e=>{const f=e.target.files[0];if(!f)return;const ext=f.name.split('.').pop().toLowerCase(),nm=f.name.replace(/\.\w+$/,'');
 try{if(ext==='obj'){const o=new OBJLoader().parse(await f.text());o.traverse(m=>{if(m.isMesh)m.material=new THREE.MeshStandardMaterial({color:'#b8b8b8',roughness:.6,metalness:.1})});setModel(o,nm,ascii(nm));say('تم استيراد OBJ')}
  else if(ext==='glb'||ext==='gltf'){const d=ext==='glb'?await f.arrayBuffer():await f.text();
   new GLTFLoader().parse(d,'',g=>{setModel(g.scene,nm,ascii(nm));say('تم الاستيراد')},er=>say('فشل الاستيراد (قد يحتاج ملفات خارجية): '+(er.message||er),1))}
  else say('صيغة غير مدعومة',1)}catch(er){say('فشل الاستيراد: '+er.message,1)}e.target.value=''};
const lodOff=()=>{const a=[];model.traverse(o=>o.isLOD&&a.push(o));a.forEach(l=>{l.autoUpdate=false;l.levels.forEach((v,i)=>v.object.visible=i===0)});return()=>a.forEach(l=>l.autoUpdate=true)};
const exp=(bin,cb)=>{if(!need())return;const back=lodOff();try{new GLTFExporter().parse(model,r=>{back();cb(r)},er=>{back();say('فشل التصدير: '+(er&&er.message||er),1)},{binary:bin})}catch(er){back();say('فشل التصدير: '+er.message,1)}};
$('#eglb').onclick=()=>exp(true,r=>saveBlob(r,fbase()+'.glb','model/gltf-binary'));
$('#egltf').onclick=()=>exp(false,r=>saveBlob(JSON.stringify(r),fbase()+'.gltf','model/gltf+json'));
$('#eobj').onclick=()=>{if(!need())return;const back=lodOff();try{saveBlob(new OBJExporter().parse(model),fbase()+'.obj','text/plain')}catch(er){say('فشل تصدير OBJ: '+er.message,1)}back()};

// المشاريع (IndexedDB)
const errm=e=>(e&&e.message)||String(e);
async function list(){try{const a=(await projects.all()).sort((x,y)=>y.t-x.t),s=$('#plist');s.innerHTML='';for(const p of a){const o=document.createElement('option');o.value=p.name;o.textContent=p.name+' — '+new Date(p.t).toLocaleString('ar');s.append(o)}}catch(e){say('تعذر فتح قاعدة المشاريع: '+errm(e),1)}}
$('#psave').onclick=()=>{if(model&&model.userData.asset)model.userData.asset.scale=model.scale.toArray()};
$('#psave').addEventListener('click',()=>exp(true,async r=>{const n=$('#pname').value.trim()||'مشروع '+new Date().toLocaleString('ar');try{await projects.put({name:n,t:Date.now(),glb:r});await list();say('تم حفظ المشروع: '+n)}catch(e){say('تعذر الحفظ: '+errm(e),1)}}));
$('#popen').onclick=async()=>{const k=$('#plist').value;if(!k)return say('اختر مشروعًا',1);try{const p=await projects.get(k);if(!p)return say('المشروع غير موجود',1);
 new GLTFLoader().parse(p.glb||p.json,'',g=>{let a=null;g.scene.traverse(o=>{if(!a&&o.userData&&o.userData.asset)a=o.userData.asset});
  if(a&&!a.edited&&engines.has(a.engine)){setModel(makeAsset(a.engine,a.params),k,a.params.kind||'project');if(a.scale){model.scale.fromArray(a.scale);seat();syncDims();info()}if(a.color)paintSet().forEach(m=>m.color&&m.color.set(a.color));say('أُعيد بناء المجسم مع مستويات LOD')}else setModel(g.scene,k,ascii(k)==='model'?'project':ascii(k));$('#pname').value=k;say('تم فتح: '+k)},er=>say('فشل الفتح: '+errm(er),1))}catch(e){say('فشل الفتح: '+errm(e),1)}};
$('#pdel').onclick=async()=>{const k=$('#plist').value;if(!k)return say('اختر مشروعًا',1);try{await projects.del(k);await list();say('تم الحذف')}catch(e){say('تعذر الحذف: '+errm(e),1)}};
addEventListener('error',e=>say('خطأ: '+e.message,1));addEventListener('unhandledrejection',e=>say('خطأ: '+errm(e.reason),1));
migrate().catch(e=>console.warn('migrate',e)).then(list);gen('فيلا من طابقين بيضاء');
window.__studio={getModel:()=>model,setModel:(o,n,s2)=>setModel(o,n,s2)};
