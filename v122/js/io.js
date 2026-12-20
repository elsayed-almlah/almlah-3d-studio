// طبقة التنزيل والتخزين — بدون اعتماد على Three.js (قابلة للاختبار في المتصفح)
export function saveBlob(data,name,type){
 name=name.replace(/[^\x20-\x7E]/g,'_'); // اسم غير ASCII يُفقد معه الامتداد في بعض المتصفحات (مثبت بالاختبار)
 const url=URL.createObjectURL(new Blob([data],{type}));
 const a=document.createElement('a');a.href=url;a.download=name;a.style.display='none';document.body.append(a);a.click();a.remove();
 const box=document.getElementById('dlbox');
 if(box){box.textContent='';const l=document.createElement('a');l.href=url;l.download=name;l.textContent='إن لم يبدأ التنزيل اضغط هنا: '+name;box.append(l);box.hidden=false;clearTimeout(saveBlob.t);saveBlob.t=setTimeout(()=>box.hidden=true,20000)}
 setTimeout(()=>URL.revokeObjectURL(url),120000);return url}
const open=()=>new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('IndexedDB غير متاح في هذا المتصفح/الوضع'));
 const q=indexedDB.open('elmallah3d',1);q.onupgradeneeded=()=>q.result.createObjectStore('projects',{keyPath:'name'});q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)});
const tx=async(mode,fn)=>{const db=await open();return new Promise((res,rej)=>{const t=db.transaction('projects',mode),r=fn(t.objectStore('projects'));
 t.oncomplete=()=>{db.close();res(r&&r.result)};t.onerror=t.onabort=()=>{db.close();rej(t.error||new Error('فشلت عملية التخزين (قد تكون المساحة ممتلئة)'))}})};
export const projects={put:rec=>tx('readwrite',s=>s.put(rec)),get:n=>tx('readonly',s=>s.get(n)),all:()=>tx('readonly',s=>s.getAll()),del:n=>tx('readwrite',s=>s.delete(n))};
// ترحيل مشاريع النسخة السابقة (localStorage) إلى IndexedDB دون فقدانها
export async function migrate(){const K='elmallah3d.projects';let o;try{o=JSON.parse(localStorage.getItem(K)||'null')}catch{return 0}
 if(!o)return 0;let n=0;for(const k in o){await projects.put({name:k,t:o[k].t||Date.now(),json:JSON.stringify(o[k].d)});n++}localStorage.removeItem(K);return n}
