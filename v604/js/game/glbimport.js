// استيراد موديل GLB من جهاز المستخدم: قراءة العظام والكليبات والمقاس،
// وتجهيزه يقف على y=0 عشان يتركّب مكان الجندي/الوحش/الشبح جوه مصنع الألعاب.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { assets } from './store.js';

const ID = 'importedModel';
let cur = null; // { name, scene, animations, meta }

export function getImported() { return cur; }

function parseBytes(bytes) {
  return new Promise((res, rej) => {
    const L = new GLTFLoader();
    try { L.setMeshoptDecoder(MeshoptDecoder); } catch (e) { }
    L.parse(bytes, '', g => res(g), e => rej(e || new Error('الملف مش GLB صالح')));
  });
}

// قياس من الهندسة نفسها (مش من صندوق SkinnedMesh اللي بيرجع أرقام غلط)
function geoBox(obj) {
  obj.updateWorldMatrix(true, true);
  const bx = new THREE.Box3();
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  return bx;
}

function describe(g) {
  let bones = 0, tris = 0, skinned = 0;
  g.scene.traverse(o => {
    if (o.isBone) bones++;
    if (o.isSkinnedMesh) skinned++;
    if (o.isMesh && o.geometry && o.geometry.index) tris += o.geometry.index.count / 3;
  });
  const clips = (g.animations || []).map(c => c.name);
  return { bones, skinned, tris: Math.round(tris), clips, clipCount: clips.length };
}

// يجهّز المشهد: مقياس معقول + يقف على الأرض + متوسّط على المحور
function normalize(g) {
  const scene = g.scene;
  let bb = geoBox(scene);
  const size = bb.getSize(new THREE.Vector3());
  const h = size.y || 1;
  // لو الموديل عمالق أو قزم بدرجة غريبة نقرّبه لطول منطقي، وإلا نسيبه بمقاسه
  const k = (h > 3.4 || h < 1.1) ? (2.2 / h) : 1;
  if (k !== 1) { scene.scale.multiplyScalar(k); }
  bb = geoBox(scene);
  scene.position.y -= bb.min.y;
  scene.position.x -= (bb.min.x + bb.max.x) / 2;
  scene.position.z -= (bb.min.z + bb.max.z) / 2;
  bb = geoBox(scene);
  const sz = bb.getSize(new THREE.Vector3());
  return { scene, size: [+sz.x.toFixed(2), +sz.y.toFixed(2), +sz.z.toFixed(2)] };
}

// أدوار الكليبات: idle / chase / run / attack / death
const norm = n => String(n).split('|').pop().toLowerCase().replace(/[^a-z0-9]+/g, '');
export function clipRoles(clips) {
  const find = re => (clips || []).find(c => re.test(norm(c.name)));
  return {
    Idle: find(/idle|breath|survey|stand/) || null,
    Walk: find(/walk|move|crawl|creep/) || null,
    Run: find(/run|sprint|charge|gallop|rush/) || null,
    Attack: find(/attack|bite|claw|slash|punch|hit|strike|lunge/) || null,
    Death: find(/death|die|fall|collapse/) || null
  };
}

export async function importFile(file) {
  if (!file) throw new Error('مفيش ملف');
  const buf = await file.arrayBuffer();
  const g = await parseBytes(buf);
  const meta = describe(g);
  const n = normalize(g);
  meta.size = n.size;
  cur = { name: file.name || 'موديل', scene: n.scene, animations: g.animations || [], meta };
  try { await assets.put({ id: ID, name: cur.name, bytes: buf, meta }); } catch (e) { }
  return cur;
}

export async function loadImportedModel() {
  if (cur) return cur;
  try {
    const rec = await assets.get(ID);
    if (!rec || !rec.bytes) return null;
    const g = await parseBytes(rec.bytes);
    const meta = describe(g);
    const n = normalize(g);
    meta.size = n.size;
    cur = { name: rec.name || 'موديل', scene: n.scene, animations: g.animations || [], meta };
    return cur;
  } catch (e) { return null; }
}

export async function forgetImported() {
  cur = null;
  try { await assets.del(ID); } catch (e) { }
}
