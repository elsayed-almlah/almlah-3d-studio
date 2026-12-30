// محرك اللعب: بيبني المشهد من إعدادات اللعبة ويشغّل اللعب الفعلي.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildProp, buildGhost, buildMonster, buildDragon, animateCreature, skyTexture, streetTex, mistTex, buildWeaponMesh, setOakMaps } from './models.js';
import { assets } from './store.js';
import { makeAsset } from '../engine/registry.js';
import { makeCharacter, makeHF } from '../chars.js';
import { sfxSettings, saveSfx } from './settings.js';
import { loadImportedModel } from './glbimport.js';

export const SOLDIER_URL = new URL('../../assets/soldier.glb', import.meta.url).href;
export const CREATURE_URL = new URL('../../assets/creature.glb', import.meta.url).href;
export const GHOST_URL = new URL('../../assets/people/mage.glb', import.meta.url).href;
export const CIVIL_URL = new URL('../../assets/people/rigged_martial.glb', import.meta.url).href;
export const DRAGON_URL = new URL('../../assets/people/dragon_scary.glb', import.meta.url).href;
export const MONSTER_URL = new URL('../../assets/people/monster_scary.glb', import.meta.url).href;
// الإنسان الواقعي الافتراضي (ريمي): جسم حقيقي بكليباته (Idle/Walk/Run) — صفر إعادة استهداف
export const HUMAN_URL = new URL('../../assets/people/remy.glb', import.meta.url).href;
// مسارات بديلة: الموقع الحى بيحمّل نسخة v604 من نفس المجلد، فمسار import.meta بيروح لـv604/assets
// (مش موجود) ويفشل التحميل بصمت → اللاعب يبقى جسم رمادى والأعداء مجسم تانى. بنجرّب كل المسارات.
export const HUMAN_URLS = (() => {
  const out = [HUMAN_URL];
  const add = u => { try { const s = new URL(u, document.baseURI).href; if (!out.includes(s)) out.push(s); } catch (e) { } };
  // مسار الصفحة نفسها (بتغطى حالة ما الصفحة فى الجذر والمحرك فى v604)
  add('assets/people/remy.glb');
  // مستويات أعلى **من ملف المحرك** (مش من الصفحة): v604/js/game/ + ../../../ = جذر الموقع
  const addM = u => { try { const s = new URL(u, import.meta.url).href; if (!out.includes(s)) out.push(s); } catch (e) { } };
  addM('../../../assets/people/remy.glb');
  addM('../../../../assets/people/remy.glb');
  // مسار الصفحة بعد شيل مجلد v604 لو موجود
  try { add(new URL(document.baseURI.replace('/v604/', '/').replace(/[^/]*$/, '') + 'assets/people/remy.glb', document.baseURI).href); } catch (e) { }
  return out;
})();
export function loadHumanGLB() {
  const list = HUMAN_URLS;
  return new Promise((resolve, reject) => {
    let i = 0;
    const next = () => {
      if (i >= list.length) { reject(new Error('remy.glb: كل المسارات فشلت')); return; }
      const url = list[i++];
      gltfMeshopt().load(url, g => { try { fixHumanRig(g.scene); } catch (e) { } resolve(g); },
        undefined, () => { try { console.warn('remy.glb فشل على', url); } catch (e) { } next(); });
    };
    next();
  });
}
function gltfMeshopt() { const L = new GLTFLoader(); try { L.setMeshoptDecoder(MeshoptDecoder); } catch (e) { } return L; }
// ريمى متصدَّر من FBX بالسنتيمتر: عظامه أكبر من الميش ~180 مرة، فالجلد بيتفجّر (شرايط/كتلة سودة).
// بنقيس ارتفاع العظام وارتفاع الميش ونظبّط مقياس جذر الهيكل مرة واحدة عند التحميل.
export function fixHumanRig(root) {
  try {
    root.updateWorldMatrix(true, true);
    let firstBone = null;
    root.traverse(o => { if (!firstBone && o.isBone) firstBone = o; });
    if (!firstBone || !firstBone.parent) return;
    const bx = new THREE.Box3();
    root.traverse(o => {
      if (o.isMesh && o.geometry) {
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
      }
    });
    const mh = bx.max.y - bx.min.y;
    let lo = 1e9, hi = -1e9; const v = new THREE.Vector3();
    root.traverse(o => { if (o.isBone) { o.getWorldPosition(v); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); } });
    const bh = hi - lo;
    if (!(mh > .2 && bh > .2)) return;
    const k = mh / bh;
    if (k > .5 && k < 2) return;           // متوافقين أصلاً
    firstBone.parent.scale.multiplyScalar(k);
    root.updateWorldMatrix(true, true);
  } catch (e) { }
}


// الأرقام لاتينية في كل حاجة (قاعدة المستخدم): العداد والنقط والموجة والذخيرة كلهم لاتيني،
// فلو الأرقام في النصوص كانت عربية-هندية بيبقى فيه خليط. الدالة سايبينها بنفس الاسم.
// أرقام لاتينية في كل اللعبة: ٥ العربي بيتلخبط مع ٠ على شاشة صغيرة
function arNum(n) {
  return String(n);
}

const USE_GHOST_MODEL = false; // مجسم mage اتراجع: شكله مش إنسان واقف واضح

export const WEAPONS = {
  pistol: { name: 'مسدس', dmg: 34, ammo: 12, rate: .32, reload: 1.1, spread: .004, auto: false, range: 90 },
  rifle: { name: 'رشاش', dmg: 26, ammo: 30, rate: .12, reload: 1.6, spread: .006, auto: true, range: 110 },
  shotgun: { name: 'خرطوش', dmg: 16, ammo: 6, rate: .8, reload: 2.1, spread: .045, auto: false, range: 45, pellets: 7 },
  smg: { name: 'رشاش سريع', dmg: 12, ammo: 45, rate: .07, reload: 1.7, spread: .014, auto: true, range: 70 },
  sniper: { name: 'قناصة', dmg: 95, ammo: 5, rate: 1.05, reload: 2.6, spread: .0015, auto: false, range: 220 },
  sword: { name: 'سيف', dmg: 70, ammo: 0, rate: .55, reload: 0, spread: 0, auto: true, range: 2.8, melee: true }
};

// جداول الموجات: في المحرك مش في اللينك.
// اللينك القديم فيه نسخة متشفّرة من الجدول، فأي تعديل كان بيحتاج لينك جديد —
// وسيد طالب اللينك يفضل ثابت. الجدول هنا بياخد الأولوية، فاللينك يبقى معرّف لعبة بس.
export const ENEMY_TYPES = {
  soldier: { name: 'جندي', hp: 130, speed: 2.6, dmg: 4, range: 1.9, rate: 1.6, sight: 34, radius: .5, tint: null, model: 'soldier', proj: 'bullet', projDmg: 4, projRange: 24, projSpeed: 34, projRate: 2.4 },
  zombie: { name: 'زومبي', hp: 200, speed: 1.95, dmg: 4, range: 1.8, rate: 1.9, sight: 26, radius: .55, tint: '#59604e', model: 'soldier' },
  ghost: { name: 'شبح', hp: 80, speed: 3.3, dmg: 16, range: 2.1, rate: 1.7, sight: 30, radius: .55, model: 'ghost' },
  monster: { name: 'وحش', hp: 220, speed: 2.1, dmg: 10, range: 2.6, rate: 2.0, sight: 28, radius: .7, tint: '#4b4a44', model: 'monster', proj: 'rock', projDmg: 7, projRange: 20, projSpeed: 15, projRate: 4.2 },
  sniper: { name: 'قناص', hp: 120, speed: 2.2, dmg: 5, range: 2.0, rate: 1.8, sight: 60, radius: .5, tint: '#3d4c66', model: 'soldier', proj: 'bullet', projDmg: 11, projRange: 70, projSpeed: 70, projRate: 3.4, keep: 2.5 },
  rusher: { name: 'مهاجم سريع', hp: 70, speed: 4.3, dmg: 7, range: 1.9, rate: 1.0, sight: 46, radius: .5, tint: '#5e241d', model: 'soldier' },
  shield: { name: 'حامل درع', hp: 210, speed: 1.45, dmg: 12, range: 2.2, rate: 1.5, sight: 34, radius: .62, tint: '#2f3d52', model: 'soldier', shield: true },
  thrower: { name: 'رامي قنابل', hp: 140, speed: 1.9, dmg: 5, range: 2.0, rate: 2.0, sight: 34, radius: .55, tint: '#5b5a2f', model: 'soldier', proj: 'grenade', projDmg: 18, projRange: 26, projSpeed: 11, projRate: 4.6, keep: 5 },
  stalker: { name: 'المخلوق', hp: 170, speed: 2.9, dmg: 13, range: 2.1, rate: 1.5, sight: 48, radius: .55, tint: '#31382f', model: 'stalker' },
  dragon: { name: 'تنين', hp: 300, speed: 3.1, dmg: 11, range: 3.2, rate: 2.1, sight: 40, radius: .8, tint: '#6b4a2f', model: 'dragon', proj: 'fire', projDmg: 6, projRange: 28, projSpeed: 18, projRate: 3.4 }
};



// بعض المجسمات بتترّكب عظامها بأسماء من غير بادئة، فالميكسر مابيلاقيهاش بالاسم.
// بنعيد كتابة مسار كل تراك على UUID العظمة نفسها — ده بيلزم الربط ويخلي الأنيميشن يشتغل.
// أسماء عضم Mixamo بتيجي بأشكال مختلفة (mixamorig:Hips / mixamorig_Hips / mixamorigHips)
function normBone(n) { return String(n || '').replace(/^mixamorig[:_]?/i, '').toLowerCase(); }
// جسم بشرى بسيط غامق — بديل لما موديل اللاعب ما يحمّلش (كان بيطلع كبسولة زرقا)
function buildFallbackHuman() {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#4a4a4c', roughness: .95, metalness: .05 });
  const cloth = new THREE.MeshStandardMaterial({ color: '#2b2f33', roughness: 1 });
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
  };
  add(new THREE.SphereGeometry(.115, 16, 12), skin, 0, 1.62, 0);
  add(new THREE.CylinderGeometry(.06, .07, .12, 10), skin, 0, 1.48, 0);
  const torso = add(new THREE.CapsuleGeometry(.20, .42, 6, 12), cloth, 0, 1.12, 0);
  torso.scale.set(1, 1, .78);
  add(new THREE.CapsuleGeometry(.16, .14, 6, 12), cloth, 0, .82, 0);
  for (const sd of [-1, 1]) {
    const arm = add(new THREE.CapsuleGeometry(.055, .48, 6, 10), cloth, sd * .25, 1.10, 0);
    arm.rotation.z = sd * .10;
    add(new THREE.CapsuleGeometry(.05, .40, 6, 10), skin, sd * .30, .70, .02);
    const leg = add(new THREE.CapsuleGeometry(.075, .62, 6, 10), cloth, sd * .11, .42, 0);
    add(new THREE.CapsuleGeometry(.065, .55, 6, 10), skin, sd * .12, .14, 0);
  }
  g.userData.isFallback = true;
  return g;
}

function geoBoxOf(obj) {
  obj.updateWorldMatrix(true, true);
  const bx = new THREE.Box3();
  obj.traverse(o => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
  });
  return bx;
}

function bindClipsTo(body, clips, rotOnly, srcBody) {
  const out = [];
  const boneIndex = {};
  body.traverse(o => { if (o.name) { const k = normBone(o.name); if (!(k in boneIndex)) boneIndex[k] = o; } });
  const srcIndex = {};
  if (srcBody) srcBody.traverse(o => { if (o.name) { const k = normBone(o.name); if (!(k in srcIndex)) srcIndex[k] = o; } });
  for (const clip of clips) {
    const tracks = [];
    for (const t of clip.tracks) {
      // إعادة الاستهداف: ناخد الدوران بس ونرمي الإزاحة والمقاس،
      // وإلا عضم الهيكل التاني بيتفرّق على عشرات الأمتار
      if (rotOnly && !/\.quaternion$/.test(t.name)) continue;
      if (rotOnly && srcBody) {
        // تعويض وضع الراحة: الهيكل التاني مش بنفس اتجاهات العضم،
        // فبنلفّ الكليب بفرق وضع الراحة بين الهيكلين بدل ما نحطه خام
        const rawName = t.name.split('.')[0];
        const node0 = body.getObjectByName(rawName) || boneIndex[normBone(rawName)];
        const src0 = srcBody.getObjectByName(rawName) || srcIndex[normBone(rawName)];
        if (node0 && src0) {
          const delta = node0.quaternion.clone().multiply(src0.quaternion.clone().invert());
          const nt = t.clone();
          const q = new THREE.Quaternion();
          for (let i = 0; i < nt.values.length; i += 4) {
            q.fromArray(nt.values, i).premultiply(delta).toArray(nt.values, i);
          }
          nt.name = node0.uuid + '.quaternion';
          tracks.push(nt);
        }
        continue;
      }
      const parts = t.name.split('.');
      const nodeName = parts.shift();
      const node = body.getObjectByName(nodeName) || boneIndex[normBone(nodeName)];
      if (!node) { tracks.push(t); continue; }
      const nt = t.clone();
      nt.name = node.uuid + '.' + parts.join('.');
      tracks.push(nt);
    }
    out.push(new THREE.AnimationClip(clip.name, clip.duration, tracks));
  }
  return out;
}

function skyGradient(L) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, L.skyTop || L.sky);
  grd.addColorStop(.55, L.sky);
  grd.addColorStop(1, L.horizon || L.sky);
  g.fillStyle = grd; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let blobTexShared = null;
function blobTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,1)');
  gr.addColorStop(.55, 'rgba(0,0,0,.55)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// تكستشرات حقيقية من assets/tex (كانت في المشروع من الأول ومش مستخدمة،
// واللعبة كلها كانت بتشتغل بألوان مسطحة + خرائط مرسومة بالكود)
// الليل والنهار: تعريف واحد بدل 3 نسخ متفرقة
// env.dark هو المكان الصح؛ rules.dark بيتقرا كمان عشان اللينكات القديمة اللي في إيد اللاعبين
export const isNight = (env, rules) => !!((env && (env.light === 'night' || env.dark)) || (rules && rules.dark));
// نسخة أوسع: الزق والليل — للضباب ومعايرة الظل بس
export const isDim = (env, rules) => !!((env && (env.light === 'night' || env.light === 'alley' || env.dark)) || (rules && rules.dark));
// مقاس الساحة الافتراضي: رقم واحد بدل 5 نسخ من || 70
const ENV_SIZE_DEFAULT = 70;
export const arenaSize = env => (env && env.size) || ENV_SIZE_DEFAULT;

// نوع الأرض: قرار واحد (مدينة / طبيعي) — كان مكتوب 5 مرات بـ5 صيغ مختلفة
const URBAN_GROUNDS = ['street', 'asphalt'];
export const isUrbanGround = g => URBAN_GROUNDS.includes(g || 'sand');
export const isRockyGround = g => !isUrbanGround(g);

const TEX_FILES = {
  sandD: new URL('../../assets/tex/s_dense_sand_diff.jpg', import.meta.url).href,
  sandN: new URL('../../assets/tex/s_dense_sand_nor.jpg', import.meta.url).href,
  sandR: new URL('../../assets/tex/s_dense_sand_rough.jpg', import.meta.url).href,
  wallD: new URL('../../assets/tex/s_beige_wall_001_diff.jpg', import.meta.url).href,
  wallN: new URL('../../assets/tex/s_beige_wall_001_nor.jpg', import.meta.url).href,
  wallR: new URL('../../assets/tex/s_beige_wall_001_rough.jpg', import.meta.url).href,
  woodD: new URL('../../assets/tex/s_oak_wood_planks_diff.jpg', import.meta.url).href,
  woodN: new URL('../../assets/tex/s_oak_wood_planks_nor.jpg', import.meta.url).href,
  // أسفلت وأرضية خرسانة (CC0 من Poly Haven) — الشارع كان لون رمادي مسطح
  aspD: new URL('../../assets/tex/ph_asphalt_02_diff.jpg', import.meta.url).href,
  aspN: new URL('../../assets/tex/ph_asphalt_02_nor_gl.jpg', import.meta.url).href,
  aspR: new URL('../../assets/tex/ph_asphalt_02_rough.jpg', import.meta.url).href,
  conD: new URL('../../assets/tex/ph_concrete_floor_02_diff.jpg', import.meta.url).href,
  conN: new URL('../../assets/tex/ph_concrete_floor_02_nor_gl.jpg', import.meta.url).href,
  conR: new URL('../../assets/tex/ph_concrete_floor_02_rough.jpg', import.meta.url).href
};
// واجهة مبنى بشبابيك مولّعة: بتخلي الكتلة تقرا مدينة بالغروب
// (مبنى بلا شبابيك = كتلة سودة، مهما كان لونها)
let _facadeCache = null;
function facadeMaps(variant) {
  _facadeCache = _facadeCache || [];
  const vi = (variant || 0) % 3;
  if (_facadeCache[vi]) return _facadeCache[vi];
  const N = 512;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const dc = mk(), ec = mk();
  const d = dc.getContext('2d'), e = ec.getContext('2d');
  // قاعدة الطوب
  d.fillStyle = '#6d5a45'; d.fillRect(0, 0, N, N);
  for (let y = 0; y < N; y += 16) {
    const off = (y / 16) % 2 ? 16 : 0;
    for (let x = -16; x < N; x += 32) {
      const l = 78 + Math.random() * 34;
      d.fillStyle = `rgb(${l + 18},${l - 2},${l - 22})`;
      d.fillRect(x + off + 1, y + 1, 30, 14);
    }
  }
  e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  // شبابيك: ٥ أعمدة × ٧ صفوف
  const cols = 5, rows = 7, wW = 58, wH = 40;
  const gx = (N - cols * wW) / (cols + 1), gy = (N - rows * wH) / (rows + 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = gx + c * (wW + gx), y = gy + r * (wH + gy);
      const lit = Math.random() < .34;
      d.fillStyle = lit ? '#ffd79a' : '#171310';
      d.fillRect(x, y, wW, wH);
      d.strokeStyle = 'rgba(0,0,0,.55)'; d.lineWidth = 2;
      d.strokeRect(x, y, wW, wH);
      if (lit) {
        const g2 = e.createLinearGradient(x, y, x, y + wH);
        g2.addColorStop(0, 'rgba(255,214,150,1)');
        g2.addColorStop(1, 'rgba(255,176,96,.85)');
        e.fillStyle = g2; e.fillRect(x, y, wW, wH);
      }
    }
  }
  const dt = new THREE.CanvasTexture(dc); dt.colorSpace = THREE.SRGBColorSpace;
  const et = new THREE.CanvasTexture(ec); et.colorSpace = THREE.SRGBColorSpace;
  for (const t of [dt, et]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  _facadeCache[vi] = { d: dt, e: et };
  return _facadeCache[vi];
}

const _texCache = new Map();
function loadTex(url, repeat, srgb) {
  const key = url + '|' + repeat + '|' + (srgb ? 's' : 'l');
  if (_texCache.has(key)) return _texCache.get(key);
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  _texCache.set(key, t);
  return t;
}

function detailTex(lightOk) {
  // طبقة تفاوت كبيرة فوق الأرض: بتكسر تكرار البلاط/الشقوق بشبكة تانية مختلفة المقاس
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 256);
  // بقع غامقة أغمق من الأرض = تفاصيل سطح العين تمسكها
  for (let i = 0; i < 95; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 5 + Math.random() * 15;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = .09 + Math.random() * .10;
    gr.addColorStop(0, `rgba(18,14,10,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // بقع فاتحة: على سطح فاتح بس. البقعة الفاتحة على أرض غامقة بتقرا عيب في السطح
  if (lightOk) for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = 4 + Math.random() * 12;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = .012 + Math.random() * .026;
    gr.addColorStop(0, `rgba(255,250,238,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // خطوط/حواف خفيفة: تكسر السطح الواحد
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * 256, y = Math.random() * 256;
    const len = 14 + Math.random() * 52, ang = Math.random() * Math.PI;
    g.strokeStyle = `rgba(24,18,12,${.05 + Math.random() * .05})`;
    g.lineWidth = 1 + Math.random() * 1.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function groundTexture(kind) {
  const base = { sand: '#b9a479', asphalt: '#3a3d42', grass: '#3f6b3a', stone: '#8d8a84' }[kind] || '#b9a479';
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d');
  g.scale(2, 2);
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, r = Math.random() * 2.2 + .35;
    g.globalAlpha = Math.random() * .30;
    g.fillStyle = Math.random() > .5 ? '#ffffff' : '#000000';
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  // خطوط/شقوق خفيفة
  // بقع أغمق/أفتح كبيرة
  for (let i = 0; i < 40; i++) {
    g.globalAlpha = .035 + Math.random() * .035;
    g.fillStyle = Math.random() > .5 ? '#ffffff' : '#000000';
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 14, 0, 7); g.fill();
  }
  // بقع لونية كبيرة عشان الأرض متبقاش لون واحد
  const tint = { sand: '#9d8760', asphalt: '#4b515a', grass: '#31552c', stone: '#7c7972', street: '#b9bdc4' }[kind] || '#000000';
  for (let i = 0; i < 30; i++) {
    g.globalAlpha = .05 + Math.random() * .07;
    g.fillStyle = Math.random() > .45 ? tint : '#ffffff';
    g.beginPath(); g.arc(Math.random() * 256, Math.random() * 256, 10 + Math.random() * 22, 0, 7); g.fill();
  }
  // شقوق خفيفة ومتقطعة — تباين واطي عشان متقراش كخربشة مرسومة فوق البلاط
  g.globalAlpha = .085; g.strokeStyle = '#000'; g.lineWidth = 1.15;
  for (let i = 0; i < 14; i++) {
    let x = Math.random() * 256, y = Math.random() * 256;
    const segs = 2 + (Math.random() > .6 ? 1 : 0);
    for (let k = 0; k < segs; k++) {
      g.beginPath();
      g.moveTo(x, y);
      x += (Math.random() - .5) * 30; y += (Math.random() - .5) * 30;
      g.lineTo(x, y);
      g.stroke();
    }
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const GROUNDS = {
  sand: { color: '#b9a479', rough: 1 },
  asphalt: { color: '#585c64', rough: .92 },
  grass: { color: '#3f6b3a', rough: 1 },
  stone: { color: '#8d8a84', rough: .9 },
  street: { color: '#cfd3d9', rough: .95, tex: true }
};

const LIGHTS = {
  day: { sky: '#9ec5e8', skyTop: '#5b8fc6', horizon: '#e6eef4', fog: '#c6d8e6', hemi: 1.1, sun: 2.4, sunColor: '#fff4de' },
  dusk: { sky: '#3b2a44', skyTop: '#181329', horizon: '#c9714d', fog: '#5a4356', hemi: .8, sun: 1.5, sunColor: '#ffb06a' },
  golden: { sky: '#8a7392', skyTop: '#4c3f63', horizon: '#e2b78d', fog: '#9a8296', hemi: .95, sun: 2.0, sunColor: '#ffd3a2' },
  alley: { sky: '#04060c', skyTop: '#010104', horizon: '#1f2a3c', fog: '#0f1a2c', hemi: .45, sun: .5, sunColor: '#5a6c8c' },
  night: { sky: '#080c16', skyTop: '#02030c', horizon: '#2b3854', fog: '#1c2740', hemi: .85, sun: 1.25, sunColor: '#9dc0ff' }
};

let creatureCache = null;
export function loadCreature() {
  if (creatureCache) return creatureCache;
  creatureCache = new Promise((res, rej) => {
    new GLTFLoader().load(CREATURE_URL, g => res(g), undefined, e => { creatureCache = null; rej(e); });
  });
  return creatureCache;
}

let dragonCache = null, monsterCache = null;
export function loadDragon() {
  if (dragonCache) return dragonCache;
  dragonCache = new Promise((res, rej) => { new GLTFLoader().load(DRAGON_URL, g => res(g), undefined, e => { dragonCache = null; rej(e); }); });
  return dragonCache;
}
export function loadMonster() {
  if (monsterCache) return monsterCache;
  monsterCache = new Promise((res, rej) => { new GLTFLoader().load(MONSTER_URL, g => res(g), undefined, e => { monsterCache = null; rej(e); }); });
  return monsterCache;
}

let civilCache = null;
export function loadCivilian() {
  if (civilCache) return civilCache;
  civilCache = new Promise((res, rej) => {
    new GLTFLoader().load(CIVIL_URL, g => res(g), undefined, e => rej(e));
  });
  return civilCache;
}

let ghostCache = null;
export function loadGhostModel() {
  if (ghostCache) return ghostCache;
  ghostCache = new Promise((res, rej) => {
    new GLTFLoader().load(GHOST_URL, g => res(g), undefined, e => rej(e));
  });
  return ghostCache;
}

let soldierCache = null;
export function loadSoldier() {
  if (soldierCache) return soldierCache;
  // لو الملف فشل مرة (شبكة موبايل بطيئة) اللعبة كانت بتطلع بكبسولة زرقاء —
  // فبنعيد المحاولة قبل ما نستسلم، والكبسولة بقت آخر حل مش أول حل
  const attempt = (n) => new Promise((res, rej) => {
    new GLTFLoader().load(SOLDIER_URL, g => res(g), undefined, e => {
      if (n <= 0) { rej(e); return; }
      setTimeout(() => attempt(n - 1).then(res, rej), 900 * (5 - n));
    });
  });
  soldierCache = attempt(4);
  soldierCache.catch(() => { soldierCache = null; });
  return soldierCache;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- أصوات حقيقية مولّدة في المتصفح (بدون ملفات ولا اشتراك) ----------
class Sfx {
  constructor() { this.ctx = null; this.nbuf = null; this.amb = null; this.stepAcc = 0; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = sfxSettings.muted ? 0 : sfxSettings.vol;
        this.master.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    if (this.master) this.master.gain.value = sfxSettings.muted ? 0 : sfxSettings.vol;
    return this.ctx;
  }
  setVol(vol, muted) {
    sfxSettings.vol = Math.max(0, Math.min(1, vol));
    sfxSettings.muted = !!muted;
    saveSfx();
    if (this.master) this.master.gain.value = sfxSettings.muted ? 0 : sfxSettings.vol;
  }
  noiseBuf() {
    const c = this.ensure(); if (!c) return null;
    if (!this.nbuf) {
      const n = Math.floor(c.sampleRate * 1.5);
      const b = c.createBuffer(1, n, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n * .35);
      this.nbuf = b;
    }
    return this.nbuf;
  }
  burst(dur = .12, vol = .2, freq = 1400, q = 1, type = 'lowpass', slideTo = 0) {
    const c = this.ensure(), buf = this.noiseBuf(); if (!c || !buf) return;
    const src = c.createBufferSource(); src.buffer = buf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain();
    const t0 = c.currentTime;
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t0 + dur);
    src.connect(f).connect(g).connect(this.master || c.destination);
    src.start(t0); src.stop(t0 + dur + .03);
  }
  tone(freq, dur, type = 'sine', vol = .15, slide = 0) {
    const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur);
    o.connect(g).connect(this.master || c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  shot(kind) {
    if (kind === 'shotgun') { this.burst(.18, .3, 1300, .9, 'lowpass', 220); this.tone(90, .2, 'sine', .16, -40); }
    else if (kind === 'rifle') { this.burst(.1, .24, 2000, .8, 'lowpass', 340); this.tone(120, .1, 'square', .1, -70); }
    else { this.burst(.08, .2, 1800, .9, 'lowpass', 400); this.tone(150, .09, 'square', .09, -80); }
  }
  hit() { this.burst(.06, .14, 2400, 1.6, 'bandpass'); this.tone(620, .05, 'triangle', .07, -320); }
  impact() { this.burst(.07, .1, 900, 2.2, 'bandpass'); }
  hurt() { this.burst(.2, .16, 700, .8, 'lowpass', 180); this.tone(120, .22, 'sawtooth', .1, -60); }
  die() { this.tone(320, .34, 'triangle', .11, -240); this.burst(.26, .1, 600, .7, 'lowpass', 150); }
  step() { this.burst(.055, .045, 420, 1.6, 'bandpass'); }
  reload() { this.burst(.035, .1, 2400, 2.4, 'bandpass'); setTimeout(() => this.burst(.045, .11, 1600, 2.2, 'bandpass'), 140); }
  growl() { this.tone(72, .5, 'sawtooth', .07, 26); this.burst(.42, .07, 320, 1.1, 'lowpass', 120); }
  pickup() { this.tone(760, .1, 'sine', .1, 320); this.tone(1140, .12, 'sine', .07, 200); }
  win() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, .3, 'sine', .12), i * 130)); }
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, .35, 'sine', .13), i * 170)); }
  startAmbience(dark) {
    const c = this.ensure(), buf = this.noiseBuf(); if (!c || !buf || this.amb) return;
    const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dark ? 320 : 620; f.Q.value = .6;
    const g = c.createGain(); g.gain.value = dark ? .028 : .018;
    src.connect(f).connect(g).connect(this.master || c.destination);
    try { src.start(); } catch (e) { }
    this.amb = { src, g };
  }
  stopAmbience() { if (this.amb) { try { this.amb.src.stop(); } catch (e) { } this.amb = null; } }
}

export class GameRuntime {
  constructor(host, cfg, hooks = {}) {
    this.host = host;
    this.cfg = cfg;
    this.hooks = hooks;
    this.enemies = [];
    this.projs = [];
    this.tracers = [];
    this.pickups = [];
    this.keys = new Set();
    this.disposed = false;
    this.state = { phase: 'idle', health: 0, ammo: 0, kills: 0, total: 0, time: 0, objective: '', score: 0, elapsed: 0 };
    this.best = 0;
    this._bestKey = 'almlah_best_score_' + ((cfg && (cfg.id || cfg.name)) || 'game');
    try { this.best = +(localStorage.getItem(this._bestKey) || 0) || 0; } catch (e) { this.best = 0; }
    this.sfx = new Sfx();
    // موديل المستورد: لو المستخدم رفع GLB في المصنع، بيحل مكان الموديلات الجاهزة
    this.importModel = null;
    loadImportedModel().then(m => { if (m) this.importModel = m; }).catch(() => { });
    try { window.__almlahRT = this; } catch (e) { }
  }

  async load() {
    const cfg = this.cfg;
    const coarse = matchMedia('(pointer:coarse)').matches || /[?&]touch=1/.test(location.search);
    this.coarse = coarse;
    const host = this.host;
    host.innerHTML = '';
    const step = p => { try { if (this.hooks && this.hooks.onStep) this.hooks.onStep(p); } catch (e) { } };
    step(8);

    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    host.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
    const basePR = Math.min(devicePixelRatio, coarse ? 1.4 : 2);
    renderer.setPixelRatio(basePR);
    renderer.shadowMap.enabled = true;
    // دقة متكيفة: بتقلّل الجودة لو الفريم بطيء وترجّعها لو بقى سريع
    this.prBase = basePR;
    // الدقة ما تنزلش أبداً تحت دقة الجهاز: اللعبة الناعمة أسوأ من لعبة أقل فريمات حادة.
    // الحارس بيقلّل الظلال بس (applyQuality) مش البيكسلات.
    this.prLevels = [basePR, basePR, basePR];
    this.prLevel = 0;
    this.perf = { fps: 0, calls: 0, tris: 0, pr: basePR, level: 0 };
    this._tmpV = new THREE.Vector3();
    this._ft = [];
    this._slowT = 0;
    this._fastT = 0;
    this._perfT = 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = .95;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    const env = cfg.env || {};
    const L = Object.assign({}, LIGHTS[env.light] || LIGHTS.day, env.sky ? { sky: env.sky, skyTop: env.skyTop || env.sky } : null);
    // قبة سما متدرجة: غامق فوق ويدوب في لون الأفق عند الأرض
    const skyTopC = new THREE.Color(L.skyTop || L.sky);
    const skyMidC = new THREE.Color(L.sky);
    const skyHorC = new THREE.Color(L.horizon || L.sky);
    scene.background = skyHorC.clone();
    {
      const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { top: { value: skyTopC }, mid: { value: skyMidC }, hor: { value: skyHorC } },
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec3 vP; uniform vec3 top; uniform vec3 mid; uniform vec3 hor;' +
          'void main(){ float h = normalize(vP).y;' +
          ' vec3 c = mix(hor, mid, smoothstep(0.0, 0.55, h));' +
          ' c = mix(c, top, smoothstep(0.50, 1.0, h));' +
          ' gl_FragColor = vec4(c, 1.0); }'
      });
      const skyDome = new THREE.Mesh(new THREE.SphereGeometry(arenaSize(env) * 3, 32, 16), skyMat);
      skyDome.renderOrder = -10;
      skyDome.frustumCulled = false;
      scene.add(skyDome);
      // عمق للسما: نجوم باهتة + قمر + غيمة أفق
      // نجوم بس لما الأفق يبقى غامق فعلًا — نجوم في سما غروب حمرا كانت بتقرا غلط
      const horLum = skyHorC.r * .3 + skyHorC.g * .59 + skyHorC.b * .11;
      // نصف قطر السما: صيغة واحدة للقمر والنجوم (كانت مكتوبة مرتين)
      const skyR = arenaSize(env) * 2.6;
      // مشهد الغروب: قمر منخفض دافي — السما كانت مسطحة فاضية
      if (/dusk/i.test(env.light || '')) {
        const R = skyR;
        const dm = new THREE.Mesh(new THREE.CircleGeometry(R * .028, 28),
          new THREE.MeshBasicMaterial({ color: '#ffd9a0', transparent: true, opacity: .55, fog: false, depthWrite: false }));
        dm.position.set(-R * .16, R * .26, -R * .86);
        dm.lookAt(0, 0, 0); dm.renderOrder = -8; scene.add(dm);
        const dh = new THREE.Mesh(new THREE.CircleGeometry(R * .052, 28),
          new THREE.MeshBasicMaterial({ color: '#ffcf94', transparent: true, opacity: .10, fog: false, depthWrite: false }));
        dh.position.copy(dm.position); dh.lookAt(0, 0, 0); dh.renderOrder = -8; scene.add(dh);
      }
      const dark = (L.hemi || 1) < .72 && horLum < .34;
      if (dark) {
        const R = skyR;
        const N = 260, pos = new Float32Array(N * 3);
        for (let i = 0; i < N; i++) {
          const th = Math.random() * Math.PI * 2, ph = Math.random() * .85 + .08;
          const r = R;
          pos[i * 3] = Math.cos(th) * Math.cos(ph) * r;
          pos[i * 3 + 1] = Math.sin(ph) * r;
          pos[i * 3 + 2] = Math.sin(th) * Math.cos(ph) * r;
        }
        const sg = new THREE.BufferGeometry();
        sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: '#cfd8ea', size: R * .008, sizeAttenuation: true, transparent: true, opacity: .7, fog: false, depthWrite: false }));
        stars.renderOrder = -9; stars.frustumCulled = false;
        scene.add(stars);
        // قمر باهت بعيد
        const moon = new THREE.Mesh(new THREE.CircleGeometry(R * .028, 24), new THREE.MeshBasicMaterial({ color: '#e8eefb', transparent: true, opacity: .38, fog: false, depthWrite: false }));
        moon.position.set(-R * .55, R * .52, -R * .62);
        moon.lookAt(0, 0, 0); moon.renderOrder = -8;
        scene.add(moon);
        const halo = new THREE.Mesh(new THREE.CircleGeometry(R * .05, 24), new THREE.MeshBasicMaterial({ color: '#9fb4d8', transparent: true, opacity: .05, fog: false, depthWrite: false }));
        halo.position.copy(moon.position); halo.lookAt(0, 0, 0); halo.renderOrder = -8;
        scene.add(halo);
      }
    }
    const fogAmt = env.fog == null ? .15 : env.fog;
    const isCityScene = isUrbanGround(env.ground);
    // معايرة الضباب ومداه الطويل للقوالب المفتوحة بس — شوارع المدينة شكلها اتقفل ومسّناهوش
    this._fogOpen = !isCityScene;
    // مدى الضباب: في القوالب المفتوحة بنمده لآخر الأرض تقريبًا عشان التدرّج يبقى طويل وناعم
    // (مدى قصير = شريط فاتح عند الأفق). آخر الأرض = size*9/2، فبنقف قبلها.
    const far = isCityScene ? arenaSize(env) * 1.55 : arenaSize(env) * 9 * .42 * (1.05 - fogAmt * .5);
    // الضباب يميل أكتر للون الأفق: الأرض البعيدة تدوب في السما بدل ما يبان خط حاد بينهم
    // لون الضباب = لون الأفق بالظبط، والمدى أقصر من حرف الأرض — الأرض تدوب في السما ومفيش خط
    // الضباب = خليط الأفق والسما الوسطانية: الأرض تدوب في لون السما اللي فوقها مش في شريط فاتح
    // لون الضباب = لون السما بالظبط عند خط الأفق (من غير أي خلط)
    const fogCol = isCityScene ? new THREE.Color('#9fb0bf').lerp(skyHorC, .22) : skyHorC.clone();
    scene.fog = new THREE.Fog(fogCol, Math.max(6, far * (isCityScene ? .42 : .24)), Math.max(20, far * (isCityScene ? 1 : .96)));

    const lmul = (this.cfg.env && this.cfg.env.lightMul) || 1;
    const hemi = new THREE.HemisphereLight(L.sunColor, '#5c5348', L.hemi * 1.15 * lmul);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(L.sunColor, L.sun * (lmul > 1 ? 1 + (lmul - 1) * .45 : lmul));
    sun.position.set(28, 46, 18);
    sun.castShadow = true;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(coarse ? 512 : 1024, coarse ? 512 : 1024);
      sun.shadow.radius = coarse ? 2 : 3;
      const s = arenaSize(env) * .75;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 220 });
      sun.shadow.bias = -.0006;
    }
    scene.add(sun, sun.target);
    this.sun = sun;

    // أرضية
    const gInfo = GROUNDS[env.ground] || GROUNDS.sand;
    const size = arenaSize(env);
    // ضوء تعبئة للأرض بس (إضاءة ذاتية على مادة الأرض — مش بتلمس الشخصيات ولا الأجسام).
    // الشمس بزاوية منخفضة مش بتلقط على أرض أفقية، فالأرض كانت رمادية في سما حمرا.
    // اللون دافي مأخوذ من لون الأفق نفسه عشان لون الأرض يقرب من السما بدل ما يبقى رمادي.
    const gEmis = env.light === 'day' ? 0 : 1;
    const gEmisCol = env.light === 'day' ? new THREE.Color('#000000')
      : new THREE.Color(skyHorC).multiplyScalar(.13).add(new THREE.Color(gInfo.color).multiplyScalar(.06));
    const gMat = new THREE.MeshStandardMaterial({
      color: gInfo.color, roughness: gInfo.rough, metalness: gInfo.tex ? .06 : 0,
      emissive: gEmisCol
    });
    // الأرض هي أول حاجة العين بتشوفها: تكستشر حقيقي بخرائط (لون + نتوء + خشونة)
    {
      const rep = Math.max(24, Math.round(size * 2.6));
      const gk = env.ground || 'sand';
      let dT = null, nT = null, rT = null, tint = null;
      if (isUrbanGround(gk)) {
        dT = TEX_FILES.aspD; nT = TEX_FILES.aspN; rT = TEX_FILES.aspR; tint = '#a8a6a2';
      } else if (gk === 'stone') {
        dT = TEX_FILES.conD; nT = TEX_FILES.conN; rT = TEX_FILES.conR; tint = '#b6b2aa';
      } else {
        dT = TEX_FILES.sandD; nT = TEX_FILES.sandN; rT = TEX_FILES.sandR; tint = '#cdb894';
      }
      gMat.map = loadTex(dT, rep, true);
      gMat.normalMap = loadTex(nT, rep, false);
      gMat.normalScale = new THREE.Vector2(.8, .8);
      gMat.roughnessMap = loadTex(rT, rep, false);
      if (tint) gMat.color.set(tint);
      gMat.roughness = 1;
      // مشهد ليلي: الأرض بتفضل فاتحة أكتر من اللازم — تشبع أقل ودرجة أغمق
      // (الواقعية بتيجي من ألوان مطفية، مش من ألوان قوية)
      if (isNight(env, this.cfg.rules)) {
        const c = gMat.color.clone();
        const l = c.r * .3 + c.g * .59 + c.b * .11;
        c.lerp(new THREE.Color().setRGB(l, l, l), .5);
        c.multiplyScalar(.52);
        gMat.color.copy(c);
      }
    }
    {
      const tx = gInfo.tex ? streetTex() : (gMat.map || groundTexture(env.ground));
      if (!gMat.map) tx.repeat.set(size * (gInfo.tex ? .42 : .38), size * (gInfo.tex ? .42 : .38));
      // بلاط مكرر بشكل باين في القوالب المفتوحة: مرايا بدل تكرار حاد + أنيسوتروبي
      if (!gInfo.tex) { tx.wrapS = tx.wrapT = THREE.MirroredRepeatWrapping; tx.anisotropy = 8; }
      gMat.map = tx;
    }
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 9, size * 9, 1, 1).rotateX(-Math.PI / 2),
      gMat
    );
    ground.receiveShadow = true;
    scene.add(ground);
    // طبقة تفاوت بمقاس مختلف فوق الأرض — بتكسر أي تكرار باين
    {
      const gc = new THREE.Color(gInfo.color);
      const gLum = gc.r * .3 + gc.g * .59 + gc.b * .11;
      const dTex = detailTex(gLum > .42);
      dTex.repeat.set(6, 6);
      const night = env.light === 'night' || env.light === 'alley' || env.light === 'dusk';
      const dMat = new THREE.MeshBasicMaterial({ map: dTex, transparent: true, opacity: night ? .16 : .5, depthWrite: false });
      const dl = new THREE.Mesh(new THREE.PlaneGeometry(size * 9, size * 9).rotateX(-Math.PI / 2), dMat);
      dl.position.y = .012;
      dl.renderOrder = 1;
      dl.receiveShadow = false;
      scene.add(dl);
    }
    const grid = new THREE.GridHelper(size * 4, Math.round(size * 2), 0xffffff, 0xffffff);
    grid.material.opacity = .03; grid.material.transparent = true;
    grid.position.y = .01;
    scene.add(grid);

    // الأفق المتكسر اتشال بالكامل: كان بيبان كحيطة/جبال رمادية في القوالب المفتوحة

    // حصى وصخور صغيرة على الأرض عشان الأرض مش لون واحد
    // كثافة الحصى لكل قالب: صفر على الأرض المرصوفة، رقم صغير على الأرض الطبيعية
    const groundDetail = env.groundDetail != null ? env.groundDetail
      : isUrbanGround(env.ground) ? 0 : 24;
    if (groundDetail > 0) {
      // الحصى أغمق من الأرض شوية — الحصاة الفاتحة كانت بتشد العين أول حاجة في الكادر
      const stoneMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(gInfo.color).multiplyScalar(.74), roughness: .98, metalness: 0 });
      const stones = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stoneMat, groundDetail);
      const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), v4 = new THREE.Vector3(), s4 = new THREE.Vector3();
      for (let i = 0; i < groundDetail; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * size * .95;
        const sc = rnd(.16, .62);
        e4.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        q4.setFromEuler(e4);
        v4.set(Math.cos(a) * r, sc * .42, Math.sin(a) * r);
        s4.set(sc, sc * .82, sc);
        m4.compose(v4, q4, s4);
        stones.setMatrixAt(i, m4);
      }
      stones.instanceMatrix.needsUpdate = true;
      stones.castShadow = false; stones.receiveShadow = true;
      stones.userData.noBlock = true;
      scene.add(stones);
    }

    // نور ريم مخصص للأعداء (طبقة ١) — يبيّن الكتف والسلاح من غير ما ينوّر المشهد
    const eRim = new THREE.DirectionalLight('#cfd3d8', 1.15);
    eRim.layers.set(1);
    scene.add(eRim);
    scene.add(eRim.target);
    this.enemyRim = eRim;
    // نور مالئ محايد للأعداء بس (طبقة ١) — عشان الجنب والضهر ما يبقوش سيلويت
    const eFill = new THREE.HemisphereLight('#9aa0a8', '#3a3630', .85);
    eFill.layers.set(1);
    scene.add(eFill);
    this.enemyFill = eFill;

    // المشهد من الإعدادات
    const propDefs = (cfg.props || []);
    const libIds = [...new Set(propDefs.filter(p => p.lib).map(p => p.lib))];
    const libData = new Map();
    for (const id of libIds) {
      try { const rec = await assets.get(id); if (rec && rec.glb) libData.set(id, rec.glb); } catch (e) { }
    }
    for (const p of propDefs) {
      let obj;
      if (p.lib && libData.has(p.lib)) {
        try {
          const gltf = await new Promise((res, rej) => new GLTFLoader().parse(libData.get(p.lib), '', res, rej));
          obj = gltf.scene;
          obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        } catch (e) { obj = buildProp('box'); }
      } else if (p.char) {
        try { const c = await makeCharacter(p.char); obj = c.obj; } catch (e) { obj = buildProp('box'); }
      } else if (p.engine) {
        try { obj = makeAsset(p.engine, p.params || {}); } catch (e) { obj = buildProp('box'); }
      } else {
        obj = buildProp(p.type || 'box');
      }
      obj.position.set(p.pos[0], 0, p.pos[1]);
      obj.rotation.y = (p.rot || 0) * Math.PI / 180;
      if (p.s) obj.scale.set(p.s[0], p.s[1], p.s[2]);
      else obj.scale.setScalar(p.scale || 1);
      // غطس: نسبة من ارتفاع الجسم بتدخل تحت الأرض — الحجر يبان طالع من الأرض مش كورة واقفة عليها
      if (p.sink) { try { const bbS = new THREE.Box3().setFromObject(obj); obj.position.y -= Math.max(.02, bbS.max.y - bbS.min.y) * p.sink; } catch (e) { } }
      if (obj.userData.lamp) {
        // كشاف واحد بس بيتنقّل لأقرب عمود — بدل ٨ بوينت لايت (أغلى حاجة على الموبايل)
        (this.lampSpots || (this.lampSpots = [])).push(obj);
      }
      // الأفق البعيد (skyline) ديكور مش حاجز — صندوقه بيغطي الميدان كله فيقفل شبكة المسارات
      obj.userData.blocks = !p.noBlock && p.type !== 'path' && p.type !== 'skyline';
      // قطع رقيقة (وصمات، مواسير، يافطات صغيرة) مش محتاجة تدخل حساب الظل — بتوفر نداءات رسم
      obj.traverse(o => {
        if (!o.isMesh || !o.geometry || !o.castShadow) return;
        if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
        const bb = o.geometry.boundingBox;
        if (!bb) return;
        const sx = bb.max.x - bb.min.x, sy = bb.max.y - bb.min.y, sz = bb.max.z - bb.min.z;
        if (Math.min(sx, sy, sz) < .16) o.castShadow = false;
      });
      scene.add(obj);
      // ظل تلامس خفيف: بيخلّي الجسم يبان واقف على الأرض مش طاير
      try {
        if (obj.userData.blocks) {
          const bb = new THREE.Box3().setFromObject(obj);
          const sx = Math.max(.5, (bb.max.x - bb.min.x) * 1.15);
          const sz = Math.max(.5, (bb.max.z - bb.min.z) * 1.15);
          if (sx < 40 && sz < 40) {
            if (!blobTexShared) blobTexShared = blobTex();
            const sh = new THREE.Mesh(
              new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2),
              new THREE.MeshBasicMaterial({ map: blobTexShared, transparent: true, opacity: .5, depthWrite: false, color: '#000000' })
            );
            sh.position.set((bb.min.x + bb.max.x) / 2, .02, (bb.min.z + bb.max.z) / 2);
            sh.renderOrder = 2;
            sh.userData.noBlock = true;
            scene.add(sh);
          }
        }
      } catch (e) {}
      (this.props || (this.props = [])).push(obj);
    }

    // منصات اللاعب يقدر يطلعها (ارتفاع)
    this.walks = (this.props || []).filter(o => o.userData && o.userData.walk);
    try { this.dressStreet(); } catch (e) { console.warn('dress skipped', e); }

    // دمج المجسمات الثابتة: مجسم واحد لكل خامة بدل مئات النداءات
    try { this.mergeStaticProps(); } catch (e) { console.warn('merge skipped', e); }

    // بخار على الأرض
    if (env.mist) {
      const mt = mistTex();
      this.mists = [];
      for (let i = 0; i < 5; i++) {
        const m = new THREE.Mesh(
          new THREE.PlaneGeometry(size * 1.6, size * 1.6).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ map: mt, transparent: true, opacity: .08, depthWrite: false })
        );
        m.position.set(rnd(-size * .4, size * .4), .25 + i * .06, rnd(-size * .4, size * .4));
        m.userData.drift = rnd(.1, .3);
        scene.add(m);
        this.mists.push(m);
      }
    }

    step(52);
    this.buildNav();
    // سور حوالين حدود اللعب: اللاعب ما يشوفش أفق فاضي مهما مشي (كان بيوصل لحافة الملعب ويبص على فراغ)
    try { this.buildArenaRing(); } catch (e) { }
    try { this.buildArenaCover(); } catch (e) { }

    // اللاعب
    const player = new THREE.Group();
    scene.add(player);
    this.player = player;
    const p0 = cfg.player && cfg.player.pos ? cfg.player.pos : [0, size * .6];
    player.position.set(p0[0], 0, p0[1]);
    player.rotation.y = 0;
    this.playerRadius = .45;

    let soldier = null;
    try { soldier = await loadSoldier(); } catch (e) { soldier = null; }
    this.soldier = soldier;
    // جسم بشري حقيقي مُرتّب من مكتبة الورشة (HumanForge) — تجربة تحت ?pbody=hf_m1
    let hfBody = null;
    const pbMatch = (location.search.match(/[?&]pbody=([\w-]+)/) || [])[1];
    if (pbMatch) {
      try {
        hfBody = await new Promise((res, rej) => {
          new GLTFLoader().load(new URL(`people/${pbMatch}.glb`, SOLDIER_URL).href, g => res(g.scene), undefined, rej);
        });
      } catch (e) { hfBody = null; }
    }
    this.hfBody = hfBody;
    // مصدر كليبات بديل: ?pclips=xbot — حركات إنسانية (idle/walk/run) بدل كليبات الجندي
    let clipSrc = null;
    const pcMatch = (location.search.match(/[?&]pclips=([\w-]+)/) || [])[1];
    if (pcMatch) {
      try {
        clipSrc = await new Promise((res, rej) => {
          new GLTFLoader().load(new URL(`people/${pcMatch}.glb`, SOLDIER_URL).href, g => res(g), undefined, rej);
        });
      } catch (e) { clipSrc = null; }
    }
    this.clipSrc = clipSrc;
    // جسم بشري للأعداء: ?enemybody=casual_m (أو hf_m2 …)
    let enemyHuman = null;
    const ebMatch = (location.search.match(/[?&]enemybody=([\w-]+)/) || [])[1];
    if (ebMatch) {
      try {
        enemyHuman = await new Promise((res, rej) => {
          new GLTFLoader().load(new URL(`people/${ebMatch}.glb`, SOLDIER_URL).href, g => res(g.scene), undefined, rej);
        });
      } catch (e) { enemyHuman = null; }
    }
    this.enemyHuman = enemyHuman;
    // اللاعب الافتراضي: إنسان واقعي مُرتّب بكليباته هو (quat_m) — صفر إعادة استهداف
    let humanModel = null;
    try {
      humanModel = await loadHumanGLB();
    } catch (e) { humanModel = null; }
    this.humanModel = humanModel;
    // مجسم الشبح: شخص مخطوف/بالطو مش جندي مدرّع
    try { setOakMaps({ d: loadTex(TEX_FILES.woodD, 1, true), n: loadTex(TEX_FILES.woodN, 1, false) }); } catch (e) { }
    try { this.ghostModel = await loadGhostModel(); } catch (e) { this.ghostModel = null; }
    // شخصية مدنية للقوالب اللي مش عسكرية (الرعب)
    try { this.civilModel = await loadCivilian(); } catch (e) { this.civilModel = null; }
    step(74);

    // قالب أعداء واقعي (HumanForge) بلبس عسكري غامق
    try {
      this.enemyHF = null; // مؤقتًا (نفس سبب اللاعب)
      const b = this.enemyHF.obj;
      const bb = new THREE.Box3().setFromObject(b);
      this.enemyHFHeight = Math.max(.1, bb.max.y - bb.min.y);
    } catch (e) { this.enemyHF = null; }

    const needsCreature = (cfg.enemies || []).some(e => e.type === 'dragon' || e.type === 'monster');
    // تحميل المخلوقات قبل ما شاشة البداية تظهر — مفيش تحميل في الخلفية واللعبة شغالة
    // (كان بيحصل سباق: أول عدو يبدأ التحميل والباقي يقع على المجسم الإجرائي بصمت)
    const loadWithRetry = async (fn, label) => {
      for (let i = 0; i < 2; i++) {
        try { const m = await fn(); if (m) return m; } catch (e) { }
      }
      console.error('[almlah] فشل تحميل موديل ' + label + ' بعد محاولتين — المشهد هيستخدم المجسم الإجرائي. السبب: الشبكة أو الملف ناقص.');
      return null;
    };
    if (needsCreature) {
      this.creatureModel = await loadWithRetry(loadCreature, 'المخلوق');
      this.dragonModel = await loadWithRetry(loadDragon, 'التنين');
      this.monsterModel = await loadWithRetry(loadMonster, 'الوحش');
    }
    // اللاعب: إنسان واقعي من مكتبة الورشة (HumanForge) — وسيلة احتياطية الجندي القديم
    let hfPlayer = null; // مؤقتًا: مجسمات HumanForge أنيميشنها مش بيتربط في المحرك

    if (hfPlayer) {
      const body = hfPlayer.obj;
      body.traverse(o => { if (o.isMesh) { o.castShadow = !coarse; o.receiveShadow = false; o.frustumCulled = false; } });
      const fit = new THREE.Box3().setFromObject(body);
      const hgt = Math.max(.1, fit.max.y - fit.min.y);
      const k = 1.82 / hgt;
      body.scale.setScalar(body.scale.x * k);
      const fit2 = new THREE.Box3().setFromObject(body);
      body.position.y -= fit2.min.y;
      player.add(body);
      this.playerBody = body;
      const hfClips = bindClipsTo(body, hfPlayer.clipList || []);
      this.playerMixer = new THREE.AnimationMixer(body);
      const pickClip = re => hfClips.find(c => re.test(c.name.toLowerCase()));
      // كليب مسلّح الأول — الإيد تبقى على السلاح مش مرمية على الجناب
      const armedClip = re => hfClips.find(c => /gun|shoot|aim|rifle/i.test(c.name) && re.test(c.name.toLowerCase()));
      const idleC = armedClip(/idle/) || pickClip(/idle|survey|breath/) || hfClips[0];
      const walkC = armedClip(/walk/) || pickClip(/walk/) || idleC;
      const runC = armedClip(/run/) || pickClip(/run|jog/) || walkC;
      this.playerActs = {
        Idle: idleC ? this.playerMixer.clipAction(idleC) : null,
        Walk: walkC ? this.playerMixer.clipAction(walkC) : null,
        Run: runC ? this.playerMixer.clipAction(runC) : null
      };
      if (this.playerActs.Idle) this.playerActs.Idle.reset().play();
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      const hand = body.getObjectByName('RightHand') || body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorigRightHand');
      if (hand) {
        this.gunHand = hand;
        gun.scale.setScalar(.62);
        gun.rotation.set(0, Math.PI, 0);
        gun.position.set(.26, 1.05, .1);
        player.add(gun);
        this.gunInHand = true;
      } else {
        gun.position.set(.34, 1.25, .45);
        player.add(gun);
        this.gunInHand = false;
      }
      this.gunMesh = gun;
    } else if (soldier && this.civilModel && ((cfg.player && cfg.player.model === 'civilian') || /[?&]model=civilian/.test(location.search))) {
      // شخصية مدنية (مش جندي مدرّع) بكليبات المشي من مجسم الجندي
      const body = skeletonClone(this.civilModel.scene);
      body.traverse(o => { if (o.isMesh) { o.castShadow = !coarse; o.receiveShadow = false; o.frustumCulled = false; } });
      // إعادة ربط الشبكة بهيكل النسخة — متعطّلة: كانت بتعيد الربط بعضم الأصل فتوقف الحركة (T-pose)
      try { if (0) {
        body.updateWorldMatrix(true, true);
        const boneByName = {};
        body.traverse(o => { if (o.isBone) boneByName[o.name] = o; });
        body.traverse(o => {
          if (!o.isSkinnedMesh || !o.skeleton) return;
          const bones = o.skeleton.bones.map(b => boneByName[b.name] || b);
          if (bones.some(b => !b)) return;
          o.skeleton = new THREE.Skeleton(bones, o.skeleton.boneInverses);
          o.bind(o.skeleton, o.bindMatrix);
        });
      } } catch (e) {}
      // القياس من عضم الهيكل نفسه (صندوق الرسم على SkinnedMesh بيرجّع رقم غلط)
      const boneSpan = () => {
        body.updateWorldMatrix(true, true);
        const v = new THREE.Vector3(); let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
        body.traverse(o => { if (o.isBone) { v.setFromMatrixPosition(o.matrixWorld); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } });
        return { y: y1 - y0, z: z1 - z0 };
      };
      // بعض ملفات Mixamo عضمها Z-up فالمجسم بينام على الأرض — نلفّه ونختار الوضع اللي بيوقف صح
      let sp = boneSpan();
      if (sp.z > sp.y * 1.2) {
        body.rotation.x = -Math.PI / 2; const a = boneSpan().y;
        body.rotation.x = Math.PI / 2; const b2 = boneSpan().y;
        body.rotation.x = a >= b2 ? -Math.PI / 2 : Math.PI / 2;
        sp = boneSpan();
      }
      const ch0 = Math.max(.01, sp.y);
      body.scale.multiplyScalar(1.82 / ch0);
      const cbb = new THREE.Box3().setFromObject(body);
      body.position.y -= cbb.min.y;
      player.add(body);
      this.playerBody = body;
      const cclips = bindClipsTo(body, soldier.animations || []);
      this.playerMixer = new THREE.AnimationMixer(body);
      this.playerActs = {};
      for (const c of cclips) this.playerActs[c.name] = this.playerMixer.clipAction(c);
      this.playPlayer('Idle');
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      // موديل quat_m مفيهوش عظمة إيد — بنمسك آخر الساعد ونكمّل بطول الذراع
      const hand = body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorigRightHand') || body.getObjectByName('RightHand');
      const fore = body.getObjectByName('LowerArm.R') || body.getObjectByName('mixamorig:RightForeArm') || body.getObjectByName('RightForeArm');
      if (hand || fore) {
        this.gunHand = hand || fore;
        this.gunWrist = !hand && !!fore;
        gun.scale.setScalar(.62);
        gun.rotation.set(0, Math.PI, 0);
        gun.position.set(.26, 1.05, .1);
        player.add(gun);
        this.gunInHand = true;
      } else {
        gun.position.set(.34, 1.25, .45);
        player.add(gun);
        this.gunInHand = false;
      }
      this.gunMesh = gun;
    } else if (hfBody) {
      // جسم بشري مُرتّب + كليبات الجندي (Mixamo) بتربط على عضمه بالاسم
      const body = hfBody;
      body.traverse(o => { if (o.isMesh) { o.castShadow = !coarse; o.receiveShadow = false; o.frustumCulled = false; } });
      // القياس من هندسة الميشات نفسها في وضع الربط (مش Box3 على SkinnedMesh ومش العضم)
      const geoBox = () => {
        body.updateWorldMatrix(true, true);
        const box = new THREE.Box3();
        body.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        });
        return box;
      };
      let gb = geoBox();
      let gh = gb.max.y - gb.min.y;
      // المجسمات الجاهزة بالمقاس الحقيقي (~١٫٨ م) — بنظبّط بس لو بعيدة عن كده
      if (gh > .2 && (gh < 1.4 || gh > 2.4)) { body.scale.multiplyScalar(1.8 / gh); gb = geoBox(); gh = gb.max.y - gb.min.y; }
      body.position.y -= gb.min.y;
      player.add(body);
      this.playerBody = body;
      const src = clipSrc || soldier;
      const hclips = bindClipsTo(body, src.animations || [], true, src.scene);
      this.playerMixer = new THREE.AnimationMixer(body);
      this.playerActs = {};
      for (const c of hclips) {
        // أسماء كليبات xbot حروف صغيرة — نوحّدها على Idle / Walk / Run
        const nm = /idle/i.test(c.name) ? 'Idle' : /run/i.test(c.name) ? 'Run' : /walk/i.test(c.name) ? 'Walk' : c.name;
        this.playerActs[nm] = this.playerMixer.clipAction(c);
      }
      this.playPlayer('Idle');
      // بعد أول وضع للأنيميشن: ننزّل الجسم لحد ما أقصى عظمة تلمس الأرض
      try {
        this.playerMixer.update(.08);
        body.updateWorldMatrix(true, true);
        const vv = new THREE.Vector3(); let low = 1e9;
        body.traverse(o => { if (o.isBone) { o.getWorldPosition(vv); low = Math.min(low, vv.y); } });
        if (low > -1 && low < 3) body.position.y -= low;
      } catch (e) {}
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      const hand = body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorigRightHand') || body.getObjectByName('RightHand');
      if (hand) {
        this.gunHand = hand;
        gun.scale.setScalar(1.0);
        gun.rotation.set(0, Math.PI, 0);
        gun.position.set(.26, 1.05, .1);
        player.add(gun);
        this.gunInHand = true;
      } else {
        gun.position.set(.34, 1.25, .45);
        player.add(gun);
        this.gunInHand = false;
      }
      this.gunMesh = gun;
    } else if (humanModel) {
      // إنسان واقعي بكليباته الجاهزة (CharacterArmature|Idle / Walk / Run …)
      const body = skeletonClone(humanModel.scene);
      body.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = !coarse; o.receiveShadow = false; o.frustumCulled = false;
        o.material = o.material.clone();
        // لمعة خفيفة من جوه الهدوم عشان اللاعب يبان على أي أرضية (رملة أو أسفلت)
        if (o.material.emissive) {
          o.material.emissive = new THREE.Color('#2b2622');
          o.material.emissiveIntensity = .5;
          o.material.userData.baseEmissive = .5;
        }
      });
      const gbH = () => {
        body.updateWorldMatrix(true, true);
        const bx = new THREE.Box3();
        body.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        });
        return bx;
      };
      let bH = gbH();
      const hH = bH.max.y - bH.min.y;
      if (hH > .2 && (hH < 1.4 || hH > 2.4)) { body.scale.multiplyScalar(1.82 / hH); bH = gbH(); }
      body.position.y -= bH.min.y;
      player.add(body);
      this.playerBody = body;
      this.playerMixer = new THREE.AnimationMixer(body);
      this.playerActs = {};
      for (const clip of (humanModel.animations || [])) {
        const nm = String(clip.name).split('|').pop();
        this.playerActs[nm] = this.playerMixer.clipAction(clip);
        // أسماء بديلة عشان الكود يلاقي اللي بيدوّر عليه
        // مطابقة بالاسم الظبط عشان ما ناخدش Run_Shoot أو Idle_Gun بالغلط
        if (/^idle$/i.test(nm)) this.playerActs.Idle = this.playerActs[nm];
        if (/^walk$/i.test(nm)) this.playerActs.Walk = this.playerActs[nm];
        if (/^run$/i.test(nm)) this.playerActs.Run = this.playerActs[nm];
      }
      this.playPlayer('Idle');
      try {
        this.playerMixer.update(.08);
        body.updateWorldMatrix(true, true);
        const vv = new THREE.Vector3(); let low = 1e9;
        body.traverse(o => { if (o.isBone) { o.getWorldPosition(vv); low = Math.min(low, vv.y); } });
        if (low > -1 && low < 3) body.position.y -= low;
      } catch (e) {}
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      const hand = body.getObjectByName('RightHand') || body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorigRightHand');
      if (hand) {
        this.gunHand = hand;
        gun.scale.setScalar(.9);
        gun.rotation.set(0, Math.PI, 0);
        player.add(gun);
        this.gunInHand = true;
      } else {
        gun.position.set(.34, 1.25, .45);
        player.add(gun);
        this.gunInHand = false;
      }
      this.gunMesh = gun;
    } else if (soldier) {
      const body = skeletonClone(soldier.scene);
      body.traverse(o => { if (o.isMesh) { o.castShadow = !coarse; o.receiveShadow = false; } });
      // لبس اللاعب: غامق في الزق والليل، فاتح في النهار عشان يبان إنه هو
      const outfitHex = (cfg.player && cfg.player.outfit) || '#6b5b46';
      const outfitBase = new THREE.Color(outfitHex);
      const outfitDark = outfitBase.clone().multiplyScalar(.72);
      let pv = 0;
      body.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const shade = m => {
          // الفيزور بيفضل مضيء — أقوى علامة بتخلي الشخصية تتقرأ كجندي مش كتلة
          if (/visor/i.test(m.name || '')) {
            const v = m.clone();
            v.color = new THREE.Color('#0b2833');
            v.emissive = new THREE.Color('#35d3ff');
            v.emissiveIntensity = 1.7;
            v.metalness = .25;
            v.roughness = .3;
            return v;
          }
          const c = m.clone();
          // التكسشر المبقع بيدوّب شكل الجندي: بنشيل الألوان ونستخدم لون الزي الموحّد،
          // وبنسيب الخرائط التانية (normal / ao) عشان التفاصيل تفضل موجودة
          if (c.map) c.map = null;
          c.color = outfitBase.clone().multiplyScalar(.9);
          c.roughness = .92;
          c.metalness = .08;
          return c;
        };
        o.material = Array.isArray(o.material) ? o.material.map(shade) : shade(o.material);
      });
      body.scale.setScalar(.92);
      player.add(body);
      this.playerBody = body;
      // توحيد طول اللاعب على 1.75 م مقاس من الهيكل (بدل رقم ثابت بيطلع أقصر من الأعداء)
      try {
        body.updateWorldMatrix(true, true);
        const v = new THREE.Vector3(); let py0 = 1e9, py1 = -1e9;
        body.traverse(o => { if (o.isBone) { v.setFromMatrixPosition(o.matrixWorld); py0 = Math.min(py0, v.y); py1 = Math.max(py1, v.y); } });
        const ph = py1 - py0;
        if (ph > .3) body.scale.multiplyScalar(1.86 / ph);
      } catch (e) {}
      this.playerMixer = new THREE.AnimationMixer(body);
      this.playerActs = {};
      for (const clip of soldier.animations) {
        const a = this.playerMixer.clipAction(clip);
        this.playerActs[clip.name] = a;
      }
      this.playPlayer('Idle');
      // سلاح في إيد الشخصية
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      gun.scale.setScalar(2.0);
      const hand = body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorigRightHand') || body.getObjectByName('RightHand') || body.getObjectByName('mixamorigRightHandIndex1');
      if (hand) {
        // السلاح بيتعلّق بمجموعة اللاعب وبيتظبط كل فريم على مكان الإيد (عشان يفضل أفقي ومظبوط)
        this.gunHand = hand;
        gun.scale.setScalar(1.0);
        gun.traverse(o => {
          if (!o.isMesh || !o.material) return;
          const m2 = o.material.clone();
          if (m2.color) m2.color = m2.color.clone().multiplyScalar(1.5).lerp(new THREE.Color('#8d949c'), .35);
          if (m2.emissive) m2.emissiveIntensity = .9;
          o.material = m2;
        });
        gun.rotation.set(0, Math.PI, 0);
        gun.position.set(.26, 1.05, .1);
        player.add(gun);
        this.gunInHand = true;
      } else {
        gun.position.set(.34, 1.25, .45);
        gun.rotation.set(0, 0, 0);
        player.add(gun);
        this.gunInHand = false;
      }
      this.gunMesh = gun;
    } else {
      // الموديل الأصلي مش محمّل: بديل بشرى غامق — مش كبسولة زرقا
      const body = buildFallbackHuman();
      player.add(body);
      this.playerBody = body;
      const gun = buildWeaponMesh((cfg.rules && cfg.rules.weapon) || 'pistol');
      gun.position.set(.3, 1.05, .3); player.add(gun); this.gunMesh = gun;
      this.usedFallbackBody = true;
    }

    // نور من ورا اللاعب — يحدد الكتف والضهر. دايركشنال مش بوينت: نفس الشكل بتكلفة أقل بكتير
    const rim = new THREE.DirectionalLight('#a8ccff', 1.35);
    rim.position.set(-1.4, 2.4, -1.8);
    scene.add(rim, rim.target);
    this.rimLight = rim;
    // الفيل البوينت اتشال: الهيميسفير + الكاميرا بيكفّوا (توفير ضوء كامل لكل بكسل)

    // كشاف في الرعب/الليل
    if (isNight(env, cfg.rules)) {
      const torch = new THREE.SpotLight('#ffe9c0', 14, 34, Math.PI / 7, .5, 1.5);
      torch.position.set(0, 1.5, 0);
      torch.target.position.set(0, 1.2, -6);
      player.add(torch, torch.target);
      this.torch = torch;
    }

    // كاميرا
    const camera = new THREE.PerspectiveCamera(62, 1, .1, 600);
    scene.add(camera);
    this.camera = camera;
    // كشاف ملازم للكاميرا: اللاعب لازم يبان على أي أرضية (رملة فاتحة أو أسفلت غامق)
    const camLight = new THREE.PointLight('#ffe6c4', 9, 42, 2);
    camLight.position.set(.8, .4, 1.2);
    camera.add(camLight);
    this.camLight = camLight;
    if (/[?&]dbg=1/.test(location.search)) window.__dbg = this;
    this.yaw = 0; this.pitch = -.06;
    this.camDist = 6.6;

    // أعداء
    const enemyDefs = cfg.enemies || [];
    for (const e of enemyDefs) await this.spawnEnemy(e);

    this.state.total = this.enemies.length;
    try { this.mergeAllCharacters(); } catch (e) { console.warn('char merge skipped', e); }

    // أهداف
    const rules = cfg.rules || {};
    this.useGhostModel = false; // مجسم ماجي للشبح: شغّله بعد ضبط المقاس والهالة
    this.weaponList = ['pistol', 'rifle', 'smg', 'shotgun', 'sniper'].filter(k => WEAPONS[k]);
    this.weaponKey = WEAPONS[rules.weapon] ? rules.weapon : 'pistol';
    this.weapon = WEAPONS[this.weaponKey];
    if (this.el && this.el.weap) this.el.weap.textContent = 'السلاح: ' + this.weapon.name;
    this.state.ammo = this.weapon.ammo;
    // لعبة كاملة محتاجة محتوى: ٣ موجات بتخلص في ثواني — أقل حاجة ٥ موجات
    // عدد الموجات: الجدول في القالب هو المصدر، وrules.waves احتياطي — مفيش clamp بيقصّ لـ5 ويحدّ لـ5
    const wtn = rules.waveTable ? Object.keys(rules.waveTable).length : 0;
    const wnum = wtn || Math.round(rules.waves || 0);
    this.waveTotal = wnum ? Math.max(1, Math.min(12, wnum)) : 0;
    this.wave = 1;
    this.waveBase = (cfg.enemies || []).map(e => ({ type: e.type }));
    this.state.health = rules.health || 100;
    this.maxHealth = rules.health || 100;
    this.speed = rules.speed || 5.5;
    this.objective = rules.objective || 'kill_all';
    this.timeLimit = rules.time || 0;
    this.state.time = this.timeLimit;

    if (this.objective === 'collect') {
      const fixed = (cfg.rules && Array.isArray(cfg.rules.pickups) && cfg.rules.pickups.length) ? cfg.rules.pickups
        : (Array.isArray(cfg.pickups) && cfg.pickups.length ? cfg.pickups : null);
      const n = fixed ? fixed.length : Math.max(3, Math.min(8, Math.round((cfg.enemies || []).length + 3)));
      this.pickupTotal = n;
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(.55, .55, .55),
          new THREE.MeshStandardMaterial({ color: '#f3d97a', emissive: '#d4af37', emissiveIntensity: .8, metalness: .6, roughness: .3 }));
        const a = (i / n) * Math.PI * 2 + rnd(-.3, .3);
        const r = size * rnd(.35, .8);
        if (fixed) m.position.set(fixed[i][0], .45, fixed[i][1]);
        else m.position.set(Math.cos(a) * r, .45, Math.sin(a) * r);
        m.castShadow = true;
        scene.add(m);
        this.pickups.push({ mesh: m, got: false });
      }
    }
    if (this.objective === 'collect') {
      const ex = (cfg.rules && cfg.rules.exit) || [0, -17.5];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.9, .14, 8, 30),
        new THREE.MeshStandardMaterial({ color: '#f3d97a', emissive: '#d4af37', emissiveIntensity: 1.1 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(ex[0], .12, ex[1]);
      ring.visible = false;
      scene.add(ring);
      this.goalRing = ring;
      this.goalPos = new THREE.Vector3(ex[0], 0, ex[1]);
      this.exitReady = false;
    }
    if (this.objective === 'reach') {
      const gp = cfg.goal || [size * .6, -size * .6];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .16, 8, 32),
        new THREE.MeshStandardMaterial({ color: '#7cf0a0', emissive: '#2bd36b', emissiveIntensity: 1.2 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(gp[0], .12, gp[1]);
      scene.add(ring);
      this.goalRing = ring;
      this.goalPos = new THREE.Vector3(gp[0], 0, gp[1]);
    }

    this.buildHud();
    this.bindInput(canvas);
    this.buildDrops();
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.clock = new THREE.Clock();
    this.started = false;
    if (/[?&]debug=1/.test(location.search)) window.__rt = this;
    return this;
  }

  armedAct(name) {
    // الكليب المسلّح الأول عشان الإيد تبقى على السلاح
    const map = { Idle: ['Idle_Gun', 'Idle_Gun_Pointing', 'Idle_Neutral', 'Idle'], Walk: ['Walk_Gun', 'Walk'], Run: ['Run_Shoot', 'Run'] };
    for (const n of (map[name] || [name])) if (this.playerActs && this.playerActs[n]) return n;
    return name;
  }

  playPlayer(name) {
    if (!this.playerActs) return;
    const next = this.playerActs[this.armedAct(name)] || this.playerActs[name];
    if (!next || next === this.currentAct) return;
    if (this.currentAct) this.currentAct.fadeOut(.18);
    next.reset().fadeIn(.18).play();
    this.currentAct = next;
  }

  async spawnEnemy(def) {
    const t = ENEMY_TYPES[def.type] || ENEMY_TYPES.soldier;
    const scale = def.scale || (def.type === 'dragon' ? 1.15 : def.type === 'monster' ? 1.1 : def.type === 'shield' ? 1.18 : def.type === 'thrower' ? 1.08 : def.type === 'rusher' ? .92 : 1);
    // تحميل التنين الحقيقي عند الحاجة فقط (مش في كل لعبة)
    if ((t.model === 'dragon' || t.model === 'monster') && !this.creatureModel && !this.creatureTried) {
      this.creatureTried = true;
      try { this.creatureModel = await loadCreature(); } catch (e) { this.creatureModel = null; }
      if (!this.creatureModel) console.error('[almlah] الوحش اتبنى بالمجسم الإجرائي — موديل المخلوق مش محمّل.');
    }
    let root;
    if (this.importModel && (!this.cfg || this.cfg.importModel !== false)) {
      // أي GLB رفعه المستخدم: نلبسه على العدو بدل soldier/creature/mage
      const imp = this.importModel;
      const body0 = skeletonClone(imp.scene);
      root = new THREE.Group();
      root.add(body0);
      const wantH = (t.model === 'monster' || t.model === 'dragon') ? 2.4 : 1.85;
      let gb = geoBoxOf(body0);
      const gh0 = Math.max(.1, gb.max.y - gb.min.y);
      body0.scale.multiplyScalar((wantH * (scale || 1)) / gh0);
      gb = geoBoxOf(body0);
      body0.position.y -= gb.min.y;
      const tintI = t.tint ? new THREE.Color(t.tint) : null;
      body0.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = !this.coarse;
        o.frustumCulled = false;
        o.material = Array.isArray(o.material) ? o.material.map(m => m.clone()) : o.material.clone();
        if (tintI && o.material.color) o.material.color.lerp(tintI, .18);
      });
      root.userData.body = body0;
      root.userData.clips = imp.animations || [];
      root.userData.noProj = true; // مخلوق مستورد = ضربة قريبة، مش رماية
    } else if (t.model === 'soldier' && this.enemyHF) {
      const body0 = skeletonClone(this.enemyHF.obj);
      const k = 1.8 / (this.enemyHFHeight || 1.8) * (scale || 1);
      body0.scale.setScalar(body0.scale.x * k);
      root = new THREE.Group();
      root.add(body0);
      const bb0 = new THREE.Box3().setFromObject(body0);
      body0.position.y -= bb0.min.y;
      root.userData.body = body0;
      const tintCol = t.tint ? new THREE.Color(t.tint) : null;
      body0.traverse(o => {
        if (!o.isMesh) return;
        if (/^backpack/i.test(o.name || '')) { o.visible = false; return; }
        o.castShadow = !this.coarse;
        o.frustumCulled = false;
        if (tintCol) {
          o.material = Array.isArray(o.material) ? o.material.map(m => m) : o.material.clone();
          const apply = m => { const c = m.clone(); if (c.color) c.color.lerp(tintCol, .45); c.roughness = .95; return c; };
          o.material = Array.isArray(o.material) ? o.material.map(apply) : apply(o.material);
        }
      });
    } else if (t.model === 'soldier' && this.enemyHuman) {
      // عدو بجسم بشري حقيقي + كليبات إنسانية (نفس إعادة الاستهداف بتاعة اللاعب)
      const body0 = skeletonClone(this.enemyHuman);
      root = new THREE.Group();
      root.add(body0);
      const geoBoxE = () => {
        body0.updateWorldMatrix(true, true);
        const bx = new THREE.Box3();
        body0.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        });
        return bx;
      };
      let gbE = geoBoxE();
      const ghE = gbE.max.y - gbE.min.y;
      if (ghE > .2) { body0.scale.multiplyScalar((1.8 * (scale || 1)) / ghE); gbE = geoBoxE(); }
      body0.position.y -= gbE.min.y;
      const tintE = t.tint ? new THREE.Color(t.tint) : null;
      body0.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = !this.coarse;
        o.layers.enable(1);
        o.frustumCulled = false;
        o.material = o.material.clone();
        if (tintE && o.material.color) o.material.color.lerp(tintE, .16);
        o.material.roughness = .9;
        o.material.metalness = .06;
      });
      root.userData.body = body0;
      const csE = this.clipSrc || this.soldier;
      root.userData.clips = bindClipsTo(body0, csE.animations || [], true, csE.scene);
    } else if (t.model === 'stalker' && this.humanModel) {
      // ===== المخلوق: نفس هيكل الإنسان (صفر زيادة فى الحجم) بجلد غامق وعيون لامعة =====
      const body0 = skeletonClone(this.humanModel.scene);
      root = new THREE.Group();
      root.add(body0);
      const gbS = () => {
        body0.updateWorldMatrix(true, true);
        const bx = new THREE.Box3();
        body0.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        });
        return bx;
      };
      let bS = gbS();
      const hS = bS.max.y - bS.min.y;
      if (hS > .2) { body0.scale.multiplyScalar((2.02 * (scale || 1)) / hS); bS = gbS(); }
      body0.position.y -= bS.min.y;
      body0.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = !this.coarse;
        o.layers.enable(1);
        o.frustumCulled = false;
        o.material = o.material.clone();
        // نفس تكستشر الجلد بيتفضل، بس غامق ولامع (مبلول) — مش كتلة سودة
        if (o.material.color) o.material.color = o.material.color.clone().multiplyScalar(.30).lerp(new THREE.Color(t.tint || '#39423a'), .55);
        o.material.roughness = .34;
        o.material.metalness = .05;
        o.material.emissive = new THREE.Color('#0d1412');
        o.material.emissiveIntensity = .55;
      });
      let headB = null;
      body0.traverse(o => {
        if (!o.isBone) return;
        const n = o.name || '';
        if (!headB && /^head$/i.test(n)) headB = o;
        // الإيدين ممدودة: عضم Mixamo بيمتد على محور Y المحلى
        if (/^lowerarm\.?[lr]$/i.test(n)) o.scale.y *= 1.24;
        if (/^upperarm\.?[lr]$/i.test(n)) o.scale.y *= 1.10;
        if (/^spine1?$/i.test(n)) o.rotation.x += .14;
      });
      // بعد تعديل العضم لازم نعيد تثبيته على الأرض — الجسم كان بيبان طاير
      body0.updateWorldMatrix(true, true);
      try { body0.position.y -= gbS().min.y; } catch (e) { }
      if (headB) {
        const eyeMat = new THREE.MeshStandardMaterial({ color: '#efe7c6', emissive: '#ffe9a0', emissiveIntensity: 2.6, roughness: .2 });
        for (const sx of [-1, 1]) {
          const eye = new THREE.Mesh(new THREE.SphereGeometry(.030, 10, 8), eyeMat);
          eye.position.set(sx * .038, .042, .075);
          eye.layers.enable(1);
          headB.add(eye);
        }
      }
      root.userData.body = body0;
      root.userData.clips = this.humanModel.animations || [];
    } else if (t.model === 'soldier' && this.humanModel) {
      // عدو بجسم إنسان واقعي بكليباته الجاهزة (نفس ملف اللاعب)
      const body0 = skeletonClone(this.humanModel.scene);
      root = new THREE.Group();
      root.add(body0);
      const gbE = () => {
        body0.updateWorldMatrix(true, true);
        const bx = new THREE.Box3();
        body0.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
          bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));
        });
        return bx;
      };
      let bE = gbE();
      const hE = bE.max.y - bE.min.y;
      if (hE > .2) { body0.scale.multiplyScalar((1.84 * (scale || 1)) / hE); bE = gbE(); }
      body0.position.y -= bE.min.y;
      const tintE2 = t.tint ? new THREE.Color(t.tint) : null;
      body0.traverse(o => {
        if (!o.isMesh) return;
        o.castShadow = !this.coarse;
        o.layers.enable(1);
        o.frustumCulled = false;
        o.material = o.material.clone();
        // العدو لابس هدوم غامقة (مش جسم عريان): نضرب لون الجلد في غامق ونميله لزيتي/كحلي
        if (o.material.color) {
          o.material.color = o.material.color.clone().multiplyScalar(.38)
            .lerp(tintE2 || new THREE.Color('#262626'), .85);
        }
        o.material.roughness = .95;
        o.material.metalness = .04;
        o.material.emissive = new THREE.Color('#2a2a2a');
        o.material.emissiveIntensity = .45;
        o.material.userData.baseEmissive = .45;
        // البنطلون أغمق من القميص بدرجتين — الجسم يقرا لبس مش كتلة واحدة
        if (!o.material.userData.legShade) {
          o.material.userData.legShade = true;
          o.material.onBeforeCompile = (sh) => {
            sh.vertexShader = sh.vertexShader
              .replace('#include <common>', '#include <common>\nvarying float vWY;')
              .replace('#include <project_vertex>', 'vWY = (modelMatrix * vec4(transformed, 1.0)).y;\n#include <project_vertex>');
            sh.fragmentShader = sh.fragmentShader
              .replace('#include <common>', '#include <common>\nvarying float vWY;')
              .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.42, 1.0, smoothstep(0.68, 1.02, vWY));');
          };
        }
      });
      // علامة حمرا عريضة على الصدر تتقري من ٧ متر + سلاح في الإيد
      let chestB = null, armB = null, upB = null;
      body0.traverse(o => {
        if (!o.isBone) return;
        const n = o.name || '';
        if (!chestB && /^chest$/i.test(n)) chestB = o;
        if (!armB && /lowerarm\.?r/i.test(n)) armB = o;
        if (!upB && /upperarm\.?r/i.test(n)) upB = o;
      });
      const wsOf = (b) => { body0.updateWorldMatrix(true, true); const v = new THREE.Vector3(); b.getWorldScale(v); return v.x || 1; };
      if (chestB) {
        // شريط رفيع بيلف على الصدر — مش لوح قدام الجسم
        const bandGeo = new THREE.TorusGeometry(.168, .022, 8, 22);
        bandGeo.rotateX(Math.PI / 2);
        bandGeo.scale(1, 1, .78);
        const band = new THREE.Mesh(
          bandGeo,
          new THREE.MeshStandardMaterial({ color: '#7d1010', emissive: '#cf2419', emissiveIntensity: .7, roughness: .8, metalness: .05 })
        );
        band.layers.enable(1);
        root.add(band);
        root.userData.band = band;
        root.userData.bandBone = chestB;
      }
      if (armB) {
        const sc = scale || 1;
        const gun = new THREE.Group();
        // بندقية مقروءة: ماسورة ٤٨ سم + مخزن + كتف + ناشئ، ولون فاتح على الجسم الغامق
        const mat = new THREE.MeshStandardMaterial({ color: '#3e4349', roughness: .9, metalness: .08, emissive: '#1a1e23', emissiveIntensity: .3 });
        const dark = new THREE.MeshStandardMaterial({ color: '#262b30', roughness: .9, metalness: .08, emissive: '#12161a', emissiveIntensity: .3 });
        gun.scale.setScalar(.7);
        const barrel = new THREE.Mesh(new THREE.BoxGeometry(.085, .115, .48), mat);
        barrel.position.z = .22;
        const barrel2 = new THREE.Mesh(new THREE.BoxGeometry(.06, .06, .16), mat);
        barrel2.position.z = .50;
        const stock = new THREE.Mesh(new THREE.BoxGeometry(.10, .17, .28), dark);
        stock.position.set(0, -.01, -.16);
        const grip = new THREE.Mesh(new THREE.BoxGeometry(.08, .20, .10), dark);
        grip.position.set(0, -.14, -.02);
        const mag = new THREE.Mesh(new THREE.BoxGeometry(.07, .22, .13), mat);
        mag.position.set(0, -.17, .10);
        const sight = new THREE.Mesh(new THREE.BoxGeometry(.05, .07, .06), dark);
        sight.position.set(0, .11, .10);
        gun.add(barrel, barrel2, stock, grip, mag, sight);
        gun.traverse(o => { if (o.isMesh) o.layers.enable(1); });
        root.add(gun);
        root.userData.gun = gun;
        root.userData.gunBone = armB;
        root.userData.upBone = upB;
        root.userData.bodyRef = body0;
        root.userData.gunLen = .02 * sc;
      }
      root.userData.body = body0;
      root.userData.clips = this.humanModel.animations || [];
    } else if (t.model === 'soldier' && this.soldier) {
      const body0 = skeletonClone(this.soldier.scene);
      body0.scale.setScalar(scale);
      root = new THREE.Group();
      root.add(body0);
      // الجسم لازم يقف على الأرض بالظبط (مش طاير)
      const bb0 = new THREE.Box3().setFromObject(body0);
      body0.position.y -= bb0.min.y;
      root.userData.body = body0;
      body0.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          o.layers.enable(1);
          {
            o.material = o.material.clone();
            const base = new THREE.Color(t.tint || '#39442b');
            // العدو يبقى زيّ عسكري غامق (مش لحم) — بنلوّن التكستشر نفسه
            if (o.material.color) o.material.color = new THREE.Color('#5a6642').lerp(base, .18);
            o.material.roughness = .92;
            o.material.metalness = .08;
            // العدو لازم يبان على الأرض الغامقة: لمعة خفيفة من جوه الجسم
            o.material.emissive = new THREE.Color('#4a3a24');
            o.material.emissiveIntensity = .5;
            // قناع/وش العدو يلمع أحمر خفيف
            if (/visor|face|head|eye/i.test(o.material.name || '') && o.material.emissive) {
              o.material.emissive = new THREE.Color('#c81a1a');
              o.material.emissiveIntensity = 1.15;
            }
          }
        }
      });
    } else if (t.model === 'ghost' && this.ghostModel && USE_GHOST_MODEL) {
      // شبح بإنسان بالطو (مش جندي مدرّع) بخامة دخانية شفافة
      const gbody = skeletonClone(this.ghostModel.scene);
      // المجسم فيه أجزاء مش متحركة (قبعة/عصاية/كاب) بتفضل في مكانها مع الأنيميشن فتبان معلّقة — نخفيها
      gbody.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) o.visible = false; });
      // نقيس الأجزاء المتحركة بس (الجسم والراس) عشان التطبيع ميبقاش على العصاية/القبعة
      const bbS = new THREE.Box3();
      let firstS = true;
      gbody.traverse(o => {
        if (o.isMesh && o.isSkinnedMesh) {
          o.geometry.computeBoundingBox();
          if (o.geometry.boundingBox) {
            if (firstS) { bbS.copy(o.geometry.boundingBox); firstS = false; }
            else bbS.union(o.geometry.boundingBox);
          }
        }
      });
      const bodyH0 = Math.max(.6, bbS.max.y - bbS.min.y);
      gbody.scale.multiplyScalar(1.85 / bodyH0);
      const bodyH = bodyH0 * (1.85 / bodyH0);
      gbody.position.y -= bbS.min.y * (1.85 / bodyH0);
      root = new THREE.Group();
      root.add(gbody);
      root.userData.body = gbody;
      root.userData.clips = this.ghostModel.animations || [];
      root.userData.grounded = true;
      const gMat = new THREE.MeshStandardMaterial({ color: '#3b434e', transparent: true, opacity: .5, roughness: 1, metalness: 0, depthWrite: false });
      gMat.userData.ghost = true;
      gbody.traverse(o => { if (o.isMesh) { o.castShadow = false; o.material = gMat; } });
      // هالة محسوبة من مقاس الجسم نفسه: قطرها أكبر من الطول بـ~٢٠٪
      // هالة خفيفة حوالين الجسم نفسه + ضباب على الأرض — مش كرة كبيرة
      {
        // ضباب عند الرجلين بس — مفيش كورة حوالين الجسم
        const gm = new THREE.MeshBasicMaterial({ color: '#2f3843', transparent: true, opacity: .13, depthWrite: false, fog: true });
        gm.userData.ghost = true;
        const haze = new THREE.Mesh(new THREE.SphereGeometry(bodyH * .40, 16, 10), gm);
        haze.scale.set(1, .16, 1);
        haze.position.y = bodyH * .04;
        haze.userData.ghost = true;
        root.add(haze);
      }
    } else if (t.model === 'ghost' && this.soldier) {
      // شبح واقعي: مجسم الجندي نفسه بخامة شفافة مزرقة
      const gbody = skeletonClone(this.soldier.scene);
      gbody.scale.setScalar(scale * .95);
      root = new THREE.Group();
      root.add(gbody);
      const gbb = new THREE.Box3().setFromObject(gbody);
      gbody.position.y -= gbb.min.y;
      root.userData.body = gbody;
      // خامة الشبح: رمادي باهت شبه دخان — مش أزرق مضيء (ده اللي كان بيقوله «بلاستيك»)
      const gMat = new THREE.MeshStandardMaterial({
        color: '#aebacd', transparent: true, opacity: .42, roughness: 1,
        metalness: 0, depthWrite: false, emissive: '#8fa6bd', emissiveIntensity: .28
      });
      gMat.userData.ghost = true;
      gbody.traverse(o => {
        if (o.isMesh) { o.castShadow = false; o.material = gMat; }
      });
      // ضباب عند الرجلين بدل الكورة الكبيرة حوالين الجسم
      const gh = Math.max(1.6, (gbb.max.y - gbb.min.y));
      const hazeM = new THREE.MeshBasicMaterial({ color: '#3a444f', transparent: true, opacity: .12, depthWrite: false, fog: true });
      hazeM.userData.ghost = true;
      const haze = new THREE.Mesh(new THREE.SphereGeometry(gh * .34, 16, 10), hazeM);
      haze.scale.set(1, .16, 1);
      haze.position.y = gh * .05;
      haze.userData.ghost = true;
      root.add(haze);
    } else if (t.model === 'ghost') {
      root = buildGhost();
    } else if (!def.proc && this.creatureModel && (t.model === 'dragon' || t.model === 'monster')) {
      // كائن حقيقي (GLB) بخامات واقعية — موديل منفصل للتنين والوحش لو متاح
      const src = (t.model === 'dragon' ? this.dragonModel : this.monsterModel) || this.creatureModel;
      root = new THREE.Group();
      const body = skeletonClone(src.scene);
      const junk = [];
      body.traverse(o => { if (o.isMesh && /cloth|backdrop/i.test(o.name || '')) junk.push(o); });
      junk.forEach(o => o.parent && o.parent.remove(o));
      body.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          // لايت الحواف (eRim/eFill) على layer 1 — من غيره الوحش الغامق بيبقى عتمة على عتمة
          o.layers.enable(1);
          o.frustumCulled = false;
          if (t.model === 'monster' && o.material) {
            o.material = o.material.clone();
            if (o.material.color) o.material.color.multiplyScalar(.62);
            o.material.emissiveIntensity = 0;
          }
        }
      });
      // المقاس من عضم الهيكل (صندوق الرسم على SkinnedMesh بيرجّع أرقام غلط)
      const boneY = () => {
        body.updateWorldMatrix(true, true);
        const v = new THREE.Vector3(); let a = 1e9, b = -1e9, any = false;
        body.traverse(o => { if (o.isBone) { any = true; v.setFromMatrixPosition(o.matrixWorld); a = Math.min(a, v.y); b = Math.max(b, v.y); } });
        return any ? { lo: a, hi: b } : null;
      };
      const targetH = (t.model === 'dragon' ? 2.05 : 1.9) * scale;
      let sy = boneY();
      if (sy && sy.hi - sy.lo > .02) {
        body.scale.multiplyScalar(targetH / (sy.hi - sy.lo));
      } else {
        const sz = new THREE.Box3().setFromObject(body).getSize(new THREE.Vector3());
        body.scale.multiplyScalar(targetH / Math.max(.05, sz.y));
      }
      sy = boneY();
      body.position.y = sy ? -sy.lo : 0;
      root.add(body);
      root.userData.creatureBody = body;
      root.userData.bodyH = targetH; // الطول الحقيقي المحسوب من العضم (مش من صندوق الرسم الغلط)
      root.userData.clips = src.animations || [];
      root.userData.clips = src.animations || [];
    } else if (t.model === 'dragon') {
      root = buildDragon(scale);
    } else {
      root = buildMonster(scale);
    }
    const pos = def.pos || [rnd(-20, 20), rnd(-20, 20)];
    root.position.set(pos[0], 0, pos[1]);
    root.userData.enemyType = def.type;
    // تلوين الأعداء: مجسمات GLB الفاتحة كانت بتطلع بيضا تمامًا وتقرا تماثيل مش أعداء
    if (t.model !== 'ghost') {
      root.traverse(o => {
        if (!o.isMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m || !m.color || m.map || (m.userData && m.userData.ghost)) continue;
          const c = m.color;
          if ((c.r + c.g + c.b) / 3 > .55) c.multiplyScalar(.42);
        }
      });
    }
    this.scene.add(root);
    // لمعة تحذير قبل الضربة البعيدة — العدو اللي بيرمي من غير تحذير بيبقى ظلم مش صعوبة
    let tell = null;
    if (t.proj) {
      try {
        const tmat = new THREE.MeshBasicMaterial({ color: 0xffb43a, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false });
        tell = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 8), tmat);
        tell.position.set(0, 1.5, 0);
        tell.visible = false;
        root.add(tell);
      } catch (e) { tell = null; }
    }
    // قياس حقيقي للمجسم: عرضه (عشان الأعداء ما يدخلوش جوه اللاعب) وطوله
    try {
      const bb = new THREE.Box3().setFromObject(root);
      const sz = bb.getSize(new THREE.Vector3());
      // سقف للقياس: قياس المجسم كان بيرجع ١٣٠٥ متر (صندوق فاضي/عظام مش متسكّلة)،
      // وfoot بقه ٧٠٣ متر فكل حساب مسافة حوالين اللاعب كان يقذف العدو لمئات الأمتار.
      root.userData.meas = { h: Math.min(3.5, +sz.y.toFixed(2)), w: Math.min(3.5, +Math.max(sz.x, sz.z).toFixed(2)) };
      root.userData.foot = Math.min(1.0, Math.max(.3, Math.max(sz.x, sz.z) / 2));
      // سقف للطول: مفيش مخلوق يعدّي 2.6م — الوحش يبقى مرعب مش عمالق
      if (t.model === 'monster' || t.model === 'dragon') {
        const body = root.userData.creatureBody;
        // السقف 2.6م للوحوش العادية؛ وحش الكادر (big) مسموح له يوصل 7م عشان يتقرا على خط الأفق
        // الطول من العضم (bodyH) — صندوق الرسم على SkinnedMesh بيرجّع 1305م فيصغّر الوحش لـ٥ مللي
        const capH = def.big ? 7 : 2.6;
        const h0 = root.userData.bodyH || sz.y;
        if (body && h0 > capH) {
          const k = capH / h0;
          body.scale.multiplyScalar(k);
          root.userData.meas.h = +(h0 * k).toFixed(2);
          root.userData.foot = Math.max(.3, Math.max(.35, (root.userData.meas.w || 1) / 2));
        }
      }
    } catch (e) {}
    const R = (this.cfg && this.cfg.rules) || {};
    const hpMulAll = R.enemyHpMul || 1, dmgMulAll = R.enemyDmgMul || 1, spdMulAll = R.enemySpeedMul || 1;
    const enemy = {
      root, type: def.type,
      hp: Math.min(def.hpCap || 1e9, t.hp * (def.hpMul || 1) * hpMulAll),
      maxHp: Math.min(def.hpCap || 1e9, t.hp * (def.hpMul || 1) * hpMulAll),
      speed: t.speed * spdMulAll, dmg: t.dmg * dmgMulAll, range: t.range, rate: t.rate || 1.2, sight: t.sight || 30,
      radius: t.radius || .55, dead: false, cool: rnd(.3, 1.2), wind: 0, aggro: false,
      proj: t.proj || null, projDmg: (t.projDmg || 6) * dmgMulAll, projRange: t.projRange || 20, projSpeed: t.projSpeed || 30, projRate: t.projRate || 2.5, projCool: rnd(.5, 1.5), pending: null, keep: t.keep || 0,
      hurtT: 0, growlT: rnd(0, 2), strafe: Math.random() < .5 ? -1 : 1, strafeT: rnd(1, 3),
      mixer: null, acts: {}, floating: t.model === 'ghost', tell, boss: !!def.boss, phase2: false
    };
    if (t.model === 'stalker') enemy.stalker = true;
    if (root.userData.body && this.enemyHF && this.enemyHF.clipList && this.enemyHF.clipList.length) {
      enemy.mixer = new THREE.AnimationMixer(root.userData.body);
      const fixed = bindClipsTo(root.userData.body, this.enemyHF.clipList || []);
      for (const clip of fixed) enemy.acts[clip.name.toLowerCase()] = enemy.mixer.clipAction(clip);
      const idle = enemy.acts.walk || enemy.acts.idle;
      if (idle) { idle.reset().play(); enemy.curAct = idle; }
      enemy.hfActs = true;
    } else if (root.userData.body && root.userData.clips && root.userData.clips.length) {
      enemy.mixer = new THREE.AnimationMixer(root.userData.body);
      for (const clip of root.userData.clips) {
        const base = String(clip.name).split('|').pop();
        const nm = /^idle$/i.test(base) ? 'Idle' : /^run$/i.test(base) ? 'Run' : /^walk$/i.test(base) ? 'Walk' : base;
        enemy.acts[nm] = enemy.mixer.clipAction(clip);
      }
      // أسماء عامة عشان الكود يشتغل مع أي مجسم
      if (enemy.acts['Walking_A']) enemy.acts.Walk = enemy.acts['Walking_A'];
      if (enemy.acts['Running_A']) enemy.acts.Run = enemy.acts['Running_A'];
      // الموديلات المستوردة: Sprint = جري، ولازم Attack/Death يفضلوا متاحين بالاسم
      if (!enemy.acts.Run && enemy.acts.Sprint) enemy.acts.Run = enemy.acts.Sprint;
      const low = {};
      for (const k of Object.keys(enemy.acts)) low[k.toLowerCase()] = enemy.acts[k];
      if (!enemy.acts.Attack && low.attack) enemy.acts.Attack = low.attack;
      if (!enemy.acts.Death && low.death) enemy.acts.Death = low.death;
      if (!enemy.acts.Idle && low.idle) enemy.acts.Idle = low.idle;
      const idle0 = enemy.acts.Idle || enemy.acts.Walk;
      if (idle0) { idle0.reset().play(); enemy.curAct = idle0; }
    } else if (root.userData.body && this.soldier) {
      enemy.mixer = new THREE.AnimationMixer(root.userData.body);
      for (const clip of this.soldier.animations) enemy.acts[clip.name] = enemy.mixer.clipAction(clip);
      const idle = enemy.acts.Idle || enemy.acts.Walk;
      if (idle) { idle.reset().play(); enemy.curAct = idle; }
    } else if (root.userData.creatureBody && root.userData.clips && root.userData.clips.length) {
      enemy.mixer = new THREE.AnimationMixer(root.userData.creatureBody);
      // أسماء كليبات Mixamo/Quaternius بتيجي بشكل "Armature|Flying_Idle" — نطبّعها قبل المطابقة
      const byName = {};
      const norm = n => String(n).split('|').pop().toLowerCase().replace(/[^a-z0-9]+/g, '');
      for (const clip of root.userData.clips) byName[norm(clip.name)] = clip;
      const pickRe = re => root.userData.clips.find(c => re.test(norm(c.name)));
      const idleClip = pickRe(/idle|survey|breath|fly/) || root.userData.clips[0];
      const walkClip = pickRe(/walk|move|fly/) || idleClip;
      const runClip = pickRe(/run|fast|sprint/) || walkClip;
      if (idleClip) enemy.acts.Idle = enemy.mixer.clipAction(idleClip);
      if (walkClip) enemy.acts.Walk = enemy.mixer.clipAction(walkClip);
      if (runClip) enemy.acts.Run = enemy.mixer.clipAction(runClip);
      const first = enemy.acts.Walk || enemy.acts.Idle;
      if (first) { first.reset().play(); enemy.curAct = first; }
    }
    if (root.userData.noProj) enemy.proj = null;
    if (t.shield) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.55, .14),
        new THREE.MeshStandardMaterial({ color: '#6d7480', metalness: .85, roughness: .38 }));
      sh.position.set(0, 1.05, .62);
      sh.castShadow = !this.coarse;
      root.add(sh);
      enemy.shieldMesh = sh;
      enemy.shieldUp = true;
      enemy.shieldT = 0;
    }
    // جسم تصادم شفاف: الطلقات بتضرب عليه مهما كان نوع المجسم (بعض المجسمات المُلبّسة مش بتتقري بالشعاع)
    const proxy = new THREE.Mesh(
      new THREE.CapsuleGeometry(Math.max(.35, enemy.radius * .85), 1.15, 4, 8),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    proxy.position.y = .95;
    proxy.userData.enemyRef = enemy;
    root.add(proxy);
    enemy.hitProxy = proxy;
    root.userData.enemyRef = enemy;
    this.enemies.push(enemy);
    return enemy;
  }

  buildHud() {
    const hud = document.createElement('div');
    hud.className = 'g-hud';
    hud.innerHTML = `
      <div class="g-top">
        <div class="g-health"><b>❤</b><i></i><span>100</span></div>
        <div class="g-obj"></div>
        <div class="g-timer"></div>
        <div class="g-sys"><button class="g-pause" type="button" aria-label="إيقاف مؤقت">⏸</button><button class="g-fs" type="button" aria-label="ملء الشاشة">⛶</button><button class="g-mute" type="button" aria-label="كتم الصوت">🔊</button><button class="g-exit" type="button" aria-label="خروج">✕</button></div>
      </div>
      <div class="g-cross"><span></span><span></span></div>
      <div class="g-hit" aria-hidden="true"></div>
      <div class="g-ammo"></div>
      <div class="g-score"></div>
      <div class="g-perf" hidden></div>
      <div class="g-flash"></div>
      <div class="g-center"></div>
      <div class="g-foe" hidden><b>▲</b><span></span></div>
      <div class="g-touch">
        <div class="g-stick"><i></i></div>
        <div class="g-btns"><button class="g-weap" type="button">مسدس</button><button class="g-fire" type="button" aria-label="اضرب"><svg viewBox="0 0 32 22" width="34" height="24" aria-hidden="true"><path d="M2 5h20v5h4v4h-9l-2 6h-5l1.6-6H8v3H3z" fill="currentColor"/><circle cx="24.5" cy="7.5" r="1.6" fill="#f3d97a"/></svg></button><button class="g-reload" type="button">↻</button><button class="g-crouch" type="button" aria-label="اقرفص">⤓</button></div>
      </div>`;
    this.host.appendChild(hud);
    this.hud = hud;
    this.el = {
      health: hud.querySelector('.g-health'),
      healthBar: hud.querySelector('.g-health i'),
      healthTxt: hud.querySelector('.g-health span'),
      obj: hud.querySelector('.g-obj'),
      timer: hud.querySelector('.g-timer'),
      ammo: hud.querySelector('.g-ammo'),
      score: hud.querySelector('.g-score'),
      crouchBtn: hud.querySelector('.g-crouch'),
      flash: hud.querySelector('.g-flash'),
      center: hud.querySelector('.g-center'),
      foe: hud.querySelector('.g-foe'),
      foeArrow: hud.querySelector('.g-foe b'),
      foeTxt: hud.querySelector('.g-foe span'),
      hit: hud.querySelector('.g-hit'),
      touch: hud.querySelector('.g-touch'),
      stick: hud.querySelector('.g-stick'),
      knob: hud.querySelector('.g-stick i'),
      fire: hud.querySelector('.g-fire'),
      reload: hud.querySelector('.g-reload'),
      weap: hud.querySelector('.g-weap'),
      perf: hud.querySelector('.g-perf'),
      pause: hud.querySelector('.g-pause'),
      fs: hud.querySelector('.g-fs')
    };
    if (this.el.weap && this.weapon) this.el.weap.textContent = 'السلاح: ' + this.weapon.name;
    if (this.el.perf && /[?&]fps/.test(location.search)) this.el.perf.hidden = false;
    // ٣ دوسات على زاوية الهود بتظهر العدّاد
    const topEl = hud.querySelector('.g-top');
    let taps = 0, tapT = 0;
    topEl.addEventListener('pointerdown', () => {
      const now = performance.now();
      if (now - tapT > 800) taps = 0;
      tapT = now;
      taps++;
      if (taps >= 3) { taps = 0; if (this.el.perf) this.el.perf.hidden = !this.el.perf.hidden; }
    });
    this.el.exit = hud.querySelector('.g-exit');
    if (this.el.exit) {
      this.el.exit.onclick = ev => {
        ev.preventDefault(); ev.stopPropagation();
        if (this.hooks && this.hooks.onExit) this.hooks.onExit();
        else { this.state.phase = 'ready'; this.showStart(); }
      };
    }
    this.el.mute = hud.querySelector('.g-mute');
    const syncMute = () => {
      if (!this.el.mute) return;
      this.el.mute.textContent = sfxSettings.muted ? '🔇' : '🔊';
      this.el.mute.classList.toggle('off', !!sfxSettings.muted);
    };
    if (this.el.mute) {
      this.el.mute.onclick = ev => {
        ev.preventDefault(); ev.stopPropagation();
        this.sfx.setVol(sfxSettings.vol, !sfxSettings.muted);
        syncMute();
      };
      syncMute();
    }
    // لعبة مفتوحة من لينك = موبايل دايمًا: العصا والزرار والتلميح بتاعهم، مهما كان الجهاز
    const isLinkGame = /[?&]g=/.test(location.search);
    const touchCapable = ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0 || matchMedia('(pointer:coarse)').matches;
    const touchMode = isLinkGame || touchCapable || /[?&]touch=1/.test(location.search);
    this.el.touch.style.display = touchMode ? 'block' : 'none';
    this.touchMode = touchMode;
  }

  bindInput(canvas) {
    const keys = this.keys;
    const onKey = (e, down) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (down) keys.add(k); else keys.delete(k);
      if (down && k === 'r') this.reload();
      if (k === ' ') this.firing = down;
      // قرفصاء: Ctrl أو C — بغيّر ارتفاع الكاميرا وسرعة الحركة مع بعض
      if (k === 'control' || k === 'c') this.crouch = down;
    };
    this._kd = e => onKey(e, true);
    this._ku = e => onKey(e, false);
    addEventListener('keydown', this._kd);
    addEventListener('keyup', this._ku);

    // ماوس: قفل المؤشر للتصويب
    canvas.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      this.sfx.ensure();
      this.firing = true;                       // أول كليك بيطلق كمان، مش بس بيقفل المؤشر
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock && canvas.requestPointerLock();
      }
    });
    addEventListener('mouseup', () => { this.firing = false; });
    this._mm = e => {
      if (document.pointerLockElement !== canvas) return;
      this.yaw -= e.movementX * .0022;
      this.pitch = clamp(this.pitch + e.movementY * .0018, -.55, .85);
    };
    addEventListener('mousemove', this._mm);

    // لمس: سحب للنظر
    let lookId = null, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      this.sfx.ensure();
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== lookId) return;
      this.yaw -= (e.clientX - lx) * .006;
      this.pitch = clamp(this.pitch + (e.clientY - ly) * .004, -.55, .85);
      lx = e.clientX; ly = e.clientY;
    });
    const endLook = e => { if (e.pointerId === lookId) lookId = null; };
    canvas.addEventListener('pointerup', endLook);
    canvas.addEventListener('pointercancel', endLook);

    // عصا الحركة
    const stick = this.el.stick;
    let stickId = null;
    const setKnob = (dx, dy) => {
      this.el.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const max = 44;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len / max);
      this.stickVec = { x: (dx / len) * k, y: (dy / len) * k };
    };
    stick.addEventListener('pointerdown', e => {
      e.preventDefault(); this.sfx.ensure();
      stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect();
      setKnob(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId !== stickId) return;
      const r = stick.getBoundingClientRect();
      setKnob(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    const stickEnd = e => {
      if (e.pointerId !== stickId) return;
      stickId = null; this.stickVec = { x: 0, y: 0 };
      this.el.knob.style.transform = 'translate(0,0)';
    };
    stick.addEventListener('pointerup', stickEnd);
    stick.addEventListener('pointercancel', stickEnd);

    this.el.fire.addEventListener('pointerdown', e => { e.preventDefault(); this.sfx.ensure(); this.firing = true; });
    this.el.fire.addEventListener('pointerup', () => { this.firing = false; });
    this.el.fire.addEventListener('pointercancel', () => { this.firing = false; });
    this.el.reload.addEventListener('click', () => this.reload());
    if (this.el.crouchBtn) {
      const cb = this.el.crouchBtn;
      const set = v => { this.crouch = v; cb.classList.toggle('on', v); };
      cb.addEventListener('pointerdown', e => { e.preventDefault(); set(true); });
      cb.addEventListener('pointerup', e => { e.preventDefault(); set(false); });
      cb.addEventListener('pointercancel', () => set(false));
      cb.addEventListener('pointerleave', () => set(false));
    }
    if (this.el.weap) this.el.weap.style.pointerEvents = 'none';
    this.el.pause.addEventListener('click', e => { e.preventDefault(); this.togglePause(); });
    this.el.fs.addEventListener('click', e => { e.preventDefault(); this.toggleFullscreen(); });
  }

  togglePause() {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.firing = false;
      if (document.pointerLockElement) document.exitPointerLock();
      this.el.center.textContent = 'متوقف — دوس ▶ لتكملة';
      this.el.pause.textContent = '▶';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.state.elapsed = 0;
      this.el.center.textContent = '';
      this.el.pause.textContent = '⏸';
      this.clock.getDelta();
    }
  }

  toggleFullscreen() {
    const el = this.host;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) { }
  }

  applyQuality(level) {
    level = Math.max(0, Math.min(2, level));
    if (level === this.prLevel) return;
    this.prLevel = level;
    const pr = this.prLevels[level];
    this.renderer.setPixelRatio(pr);
    const sun = this.sun;
    if (sun && sun.shadow) {
      if (level >= 2) {
        this.renderer.shadowMap.enabled = false;
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        sun.castShadow = false;
      } else {
        const size = level === 1 ? 512 : 1024;
        this.renderer.shadowMap.enabled = true;
        sun.castShadow = true;
        if (sun.shadow.mapSize.x !== size) {
          sun.shadow.mapSize.set(size, size);
          if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        }
      }
    }
    try { this.resize(); } catch (e) { }
    this.perf.pr = pr;
    this.perf.level = level;
  }

  resize() {
    const host = this.host;
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  showStart() {
    const box = document.createElement('div');
    box.className = 'g-start';
    const title = (this.cfg && this.cfg.name) ? this.cfg.name : 'لعبة';
    let subTxt = 'اقضي على كل الأعداء';
    if (this.objective === 'survive') subTxt = `اصمد ${arNum(Math.round((this.cfg.rules && this.cfg.rules.time) || 60))} ثانية`;
    else if (this.objective === 'collect') subTxt = 'اجمع كل الصناديق';
    else if (this.objective === 'reach') subTxt = 'اوصل للدائرة الخضراء';
    // العدد اللي بيتقال في شاشة البداية = اللي المحرك شغال بيه فعلاً (مش رقم القالب)
    const wt = this.waveTotal || (this.cfg && this.cfg.rules && this.cfg.rules.waves);
    if (wt) subTxt = `اصمد ${arNum(wt)} موجات واقتل كل عدو فيها`;
    const waves = `<p class="sub">${subTxt}</p>`;
    box.innerHTML = `<h1>${title}</h1>${waves}
      <p class="best">${this.best > 0 ? 'أعلى نتيجة: ' + arNum(Math.round(this.best)) : 'لسه مفيش نتيجة'}</p>
      <button class="go" type="button">ابدأ اللعب</button>`;
    this.host.appendChild(box);
    if (this.hud) this.hud.classList.add('g-wait');
    // كادر سينمائي من الزق ورا شاشة البداية (اللاعب مخفي عشان الكادر يبقى نضيف)
    if (this.player) this.player.visible = false;
    // كادر البداية: كاميرا أوطى وبتبص على الضريح المنوّر مش على السما الفاضية
    // (على الموبايل الطويل نص الكادر كان سما سودة)
    // كادر البداية: كاميرا أوطى وبتبص لتحت شوية — المقابر والضريح يملوا الكادر
    // بدل ما نص الشاشة على الموبايل يبقى سما سودة
    this.camera.position.set(0, 1.95, 20);
    this.camera.lookAt(0, .35, 11.5);
    box.querySelector('.go').onclick = () => {
      box.remove();
      if (this.player) this.player.visible = true;
      if (this.hud) this.hud.classList.remove('g-wait');
      this.state.phase = 'playing';
      this.calm = 7;
      this.showHint();
      this.clock.getDelta();
      try { this.sfx.startAmbience(this.cfg.env && this.cfg.env.light === 'night'); } catch (e) { }
    };
    this.startBox = box;
  }

  // تلميح التحكم أول ثواني اللعب — بدونه اللاعب مش عارف يضرب إزاي
  showHint() {
    if (!this.host) return;
    document.getElementById('gHint')?.remove();
    const el = document.createElement('div');
    el.id = 'gHint';
    el.className = 'g-hint';
    el.innerHTML = this.touchMode
      ? 'جرّب العصاية اللي تحت شمال. النار بالزرار الذهبي اللي تحت يمين.'
      : 'WASD أو الأسهم للحركة · كليك بالماوس تطلق · R تعبّي';
    this.host.appendChild(el);
    // التلميح يختفي بسرعة — مش يقعد على الكادر (كان بيغطي اسم السلاح)
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3200);
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.state.phase = 'ready';
    this.showStart();
    this.clock.start();
    const loop = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      // خطوة ثابتة ١/٦٠: نفس السرعة على أي جهاز مهما كان عدد الفريمات
      const raw = Math.min(.2, this.clock.getDelta());
      this._acc = (this._acc || 0) + raw;
      const step = 1 / 60;
      // ?uncap=1 = وضع القياس فقط: بدون سقف خطوات عشان زمن اللعبة يساوي الزمن الحقيقي
      const maxSteps = /[?&]uncap=1/.test(location.search) ? 600 : 14;
      let n = 0;
      while (this._acc >= step && n < maxSteps) { this.update(step); this._acc -= step; n++; }
      if (n === 0 && raw > 0) this.update(Math.min(step, raw));
      this.renderer.render(this.scene, this.camera);
      // معايرة الضباب مرة واحدة بعد أول فريم حقيقي (بعد ما الكاميرا تتمركز)
      this._frameN = (this._frameN || 0) + 1;
      if (!this._fogCalDone && this._frameN > 20) { this._fogCalDone = 1; try { this.calibrateFog(); } catch (e) {} }
      this.trackPerf(raw);
    };
    loop();
  }

  // الضباب بيعدي ACES والسما بتتكتب خام، فأي لون تحسبه بالكود هيطلع مش مطابق.
  // الحل: نقيس البكسل الحقيقي فوق وتحت خط الأفق ونظبط لون الضباب لحد ما الفرق يقرب من صفر.
  calibrateFog() {
    const r = this.renderer, cam = this.camera, fog = this.scene && this.scene.fog;
    if (!r || !cam || !fog || !this._fogOpen) return null;
    const gl = r.getContext(), cv = r.domElement;
    const W = cv.width, H = cv.height;
    const px = new Uint8Array(4);
    const p = new THREE.Vector3();
    const read = (x, yTop) => {
      const gx = Math.max(0, Math.min(W - 1, Math.round(x)));
      const gy = Math.max(0, Math.min(H - 1, H - 1 - Math.round(yTop)));
      gl.readPixels(gx, gy, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [px[0], px[1], px[2]];
    };
    const horizonY = () => {
      p.set(cam.position.x, cam.position.y, cam.position.z - 400).project(cam);
      return (1 - (p.y * .5 + .5)) * H;
    };
    const med = arr => arr.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]))[Math.floor(arr.length / 2)];
    const cols = [.1, .22, .5, .78, .9];
    let done = 0;
    // مشهد ليلي: سما الأفق شبه سودة، فمعايرة الضباب بتضرب في ٤ كل لفة وتطلع شريط سماوي
    // فاتح عند الأفق (كان بيبان في المقبرة). الليل بياخد لون أفقه من الإعداد نفسه.
    const nightish = isDim(this.cfg.env, this.cfg.rules);
    for (let it = 0; it < (nightish ? 0 : 7); it++) {
      r.render(this.scene, cam);
      const hy = horizonY();
      const sky = med(cols.map(fx => read(fx * W, hy - 6)));
      const gnd = med(cols.map(fx => read(fx * W, hy + 4)));
      const c = fog.color;
      const lin = [c.r, c.g, c.b];
      let moved = 0;
      for (let i = 0; i < 3; i++) {
        const t = sky[i] / 255, g = gnd[i] / 255;
        if (g <= .004 && t <= .004) continue;
        // نسبة في مساحة العرض؛ نطبقها بجذر تقريبي عشان الخطية/الجاما
        let ratio = (t + .004) / (g + .004);
        ratio = Math.max(.25, Math.min(4, Math.pow(ratio, 1.6)));
        lin[i] = Math.min(4, lin[i] * (1 + (ratio - 1) * .8));
        moved += Math.abs(ratio - 1);
      }
      c.setRGB(lin[0], lin[1], lin[2], THREE.LinearSRGBColorSpace);
      done = it;
      if (moved < .03) break;
    }
    this._fogCal = { sky: null, gnd: null };
    r.render(this.scene, cam);
    const hy = horizonY();
    this._fogCal.sky = med(cols.map(fx => read(fx * W, hy - 6)));
    this._fogCal.gnd = med(cols.map(fx => read(fx * W, hy + 4)));
    this._fogCal.iters = done;
    return this._fogCal;
  }

  isStreetNode(n) {
    const props = (this.props || []).filter(o => o.userData.blocks);
    if (!props.length) return false;
    let sides = 0;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      for (let d = 1.2; d <= 4.2; d += .5) {
        const x = n.x + dx * d, z = n.z + dz * d;
        if (props.some(o => Math.hypot(o.position.x - x, o.position.z - z) < this.propRadius(o) + .25)) { sides++; break; }
      }
    }
    return sides >= 2;
  }

  buildDrops() {
    this.drops = [];
    if (!this.nav || !this.nav.N || !this.nav.N.length) return;
    const pool = ['pistol', 'rifle', 'smg', 'shotgun', 'sniper'].filter(k => WEAPONS[k] && k !== this.weaponKey);
    if (!pool.length) return;
    const p = this.player.position;
    // نقط الأسلحة: على مسارات اللاعب ناحية الأعداء، موزّعة على المسافة
    const paths = [];
    for (const e of (this.enemies || [])) {
      const path = this.findPath(p.x, p.z, e.root.position.x, e.root.position.z);
      if (path && path.length > 3) paths.push(path);
    }
    paths.sort((a, b) => b.length - a.length);
    const nodes = [];
    const pushNode = n => {
      if (!n) return;
      if (nodes.some(o => Math.hypot(o.x - n.x, o.z - n.z) < 4.5)) return;
      nodes.push(n);
    };
    for (const path of paths) {
      pushNode(path[Math.floor(path.length * .45)]);
      pushNode(path[Math.floor(path.length * .78)]);
      if (nodes.length >= 3) break;
    }
    if (nodes.length < 3 && this.nav && this.nav.N.length) {
      const sorted = this.nav.N.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      for (const n of sorted) {
        if (nodes.length >= 3) break;
        const d = Math.hypot(n.x - p.x, n.z - p.z);
        if (d > 6 && d < 26) pushNode(n);
      }
    }
    if (!nodes.length) return;
    const n = Math.min(3, pool.length);
    for (let i = 0; i < n && i < nodes.length; i++) {
      const node = nodes[i];
      const key = pool[i];
      const g = new THREE.Group();
      g.position.set(node.x, 0, node.z);
      const ring = new THREE.Mesh(new THREE.RingGeometry(.12, .16, 24).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: '#f3d97a', transparent: true, opacity: .85, side: THREE.DoubleSide, depthWrite: false }));
      ring.position.y = .02;
      g.add(ring);
      const wm = buildWeaponMesh(key);
      wm.scale.setScalar(1.15);
      wm.position.y = .62;
      g.add(wm);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, 1, 12, 1, true),
        new THREE.MeshBasicMaterial({ color: '#f3d97a', transparent: true, opacity: .06, side: THREE.DoubleSide, depthWrite: false }));
      beam.position.y = .5;
      g.add(beam);
      this.scene.add(g);
      this.drops.push({ key, group: g, wm, ring, taken: false });
    }
  }

  updateDrops(dt, t) {
    if (!this.drops || !this.drops.length) return;
    const p = this.player.position;
    for (const d of this.drops) {
      if (d.taken) continue;
      d.wm.rotation.y += dt * 1.5;
      d.wm.position.y = .62 + Math.sin(t * 2 + d.group.position.x) * .07;
      d.ring.scale.setScalar(1 + Math.sin(t * 3 + d.group.position.z) * .07);
      if (Math.hypot(d.group.position.x - p.x, d.group.position.z - p.z) < 1.5) {
        d.taken = true;
        this.scene.remove(d.group);
        this.weaponKey = d.key;
        this.weapon = WEAPONS[d.key];
        this.state.ammo = this.weapon.ammo;
        this.reloading = false;
        if (this.el.weap) this.el.weap.textContent = this.weapon.name;
        this.setWeaponMesh(d.key);
        this.sfx.reload();
        this.el.center.textContent = 'سلاح جديد: ' + this.weapon.name;
        setTimeout(() => { if (this.el.center.textContent.indexOf('سلاح جديد') === 0) this.el.center.textContent = ''; }, 1600);
      }
    }
  }

  solidProps() {
    if (this._solidSrc !== this.props) {
      this._solidSrc = this.props;
      this._solid = (this.props || []).filter(o => o && o.isObject3D && !o.isSprite);
    }
    return this._solid || [];
  }

  farSpawn(near) {
    const p = this.player.position;
    const size = arenaSize(this.cfg.env);
    const lim = size - 4;
    // مسافة قصوى من اللاعب: عدو على ١٠٨ متر في خريطة فاضية = اللاعب يلف لحد ما يزهق ويقفل اللعبة
    // أول عدوين في الموجة بيظهروا قريبين (١٥–٢٠ متر) عشان اللاعب يشوف اللي بيحصل،
    // والباقي لحد ٣٠ متر — ٤٩ متر معناها نص دقيقة مشي في شارع فاضي
    const maxD = near ? 20 : 30;
    const minD = near ? 15 : 16;
    const okD = (x, z) => {
      const d = Math.hypot(x - p.x, z - p.z);
      return d > minD && d <= maxD;
    };
    // لو القالب فيه نقاط مسار مكتوبة بيد، استخدمها الأول — دي مضمون إنها جوه اللعب
    const authored = (this.cfg && Array.isArray(this.cfg.nav) ? this.cfg.nav : []).filter(n => okD(n[0], n[1]));
    if (authored.length) {
      const n = authored[Math.floor(Math.random() * authored.length)];
      return [n[0], n[1]];
    }
    const nodes = (this.nav && this.nav.N ? this.nav.N : []).filter(n => okD(n.x, n.z) && Math.abs(n.x) < lim && Math.abs(n.z) < lim);
    if (nodes.length) {
      const n = nodes[Math.floor(Math.random() * nodes.length)];
      return [n.x, n.z];
    }
    // مفيش نقطة مناسبة: نقطة على دايرة حوالين اللاعب جوه الحد
    const a = Math.random() * Math.PI * 2;
    const r = Math.min(maxD * .9, lim * .7);
    return [clamp(p.x + Math.cos(a) * r, -lim, lim), clamp(p.z + Math.sin(a) * r, -lim, lim)];
  }

  // خلطة الأعداء لكل موجة — كل ما الموجة تعلّى الأنواع بتتنوّع والأرقام بتزيد
  waveComposition(w) {
    // جدول المحرك (مفتاحه القالب) بياخد الأولوية على أي جدول مدفون في اللينك
    const tplKey = this.cfg && this.cfg._tpl;
    const ownTable = this.cfg && this.cfg.rules && this.cfg.rules.waveTable;
    if (ownTable) {
      const keys = Object.keys(ownTable).map(Number).sort((a, b) => a - b);
      const lastW = keys[keys.length - 1];
      let base = ownTable[Math.min(w, lastW)] || ownTable[lastW];
      // الموجات اللي بعد آخر موجة في جدول القالب: تنويع من أنواع القالب نفسه
      // بدل ما الموجة ٤ و٥ يبقوا نسخة مكررة من الموجة ٣
      if (w > lastW) {
        const uniq = [...new Set((this.waveBase || []).map(b => b.type))];
        base = {};
        uniq.forEach((t, i) => { base[t] = (i === 0 ? 2 : 1); });
      }
      const out = [];
      for (const [type, n] of Object.entries(base)) for (let i = 0; i < n; i++) out.push(type);
      for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
      return out;
    }
    const table = {
      1: { soldier: 3, rusher: 1 },
      2: { soldier: 3, rusher: 2, thrower: 1 },
      3: { soldier: 2, rusher: 2, thrower: 1, shield: 1 },
      4: { soldier: 2, rusher: 3, thrower: 2, shield: 1, sniper: 1 },
      5: { soldier: 3, rusher: 3, thrower: 2, shield: 2, sniper: 1 }
    };
    // لو القالب فيه أنواع خاصة (وحوش/أشباح/زومبي) استخدم أنواعه هو
    const own = (this.waveBase || []).map(b => b.type);
    const citySet = { soldier: 1, rusher: 1, shield: 1, thrower: 1, sniper: 1 };
    if (own.length && own.some(t => !citySet[t])) {
      const out = [];
      for (const t of own) out.push(t);
      const extra = Math.max(0, Math.floor((w - 1) * own.length * .6));
      for (let i = 0; i < extra; i++) out.push(own[i % own.length]);
      // تنويع: أنواع مختلفة تدخل بالتدريج بدل ما كل موجة تبقى نفس الوحش
      // (سريع بيجري عليك، رامي بيقف بعيد، قناص بيضرب من مسافة)
      const mix = w >= 5 ? ['rusher', 'thrower', 'sniper'] : w === 4 ? ['rusher', 'thrower', 'sniper'] : w === 3 ? ['rusher', 'thrower'] : w === 2 ? ['rusher'] : [];
      for (let i = 0; i < mix.length && i < out.length; i++) out[i] = mix[i];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = out[i]; out[i] = out[j]; out[j] = t;
      }
      return out;
    }
    const base = table[Math.min(w, 5)] || table[5];
    const out = [];
    for (const [type, n] of Object.entries(base)) {
      const bonus = type === 'soldier' ? 0 : Math.floor((w - 1) * .3);
      const count = Math.max(1, n + bonus);
      for (let i = 0; i < count; i++) out.push(type);
    }
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  nextWave() {
    this.wave++;
    this.waveKills = 0;
    if (this.wave > this.waveTotal) { this.finish(true); return; }
    const mult = 1 + (this.wave - 1) * .12;
    let defs = this.waveComposition(this.wave).map((t, i) => ({ type: t, pos: this.farSpawn(i < 2), hpMul: mult }));
    // صحة العدو مسقوفة ٢٤٠ في كل الموجات: الصعوبة تيجي من العدد والتنويع،
    // مش من عدو واحد بـ٥٠٢ صحة اللاعب بيقف يضربه نص دقيقة (الموجة ٣ كانت كده).
    if (this.waveTotal) {
      defs = defs.map(d => ({ ...d, hpCap: 240 }));
      // سقف الأعداء في الموجة: الافتراضي ٣ (٤ على ٣٠ متر كانوا بيقتلوا اللاعب في الموجة ٢ كل مرة).
      // القالب الواسع يرفعه من rules.waveCap — القرار من بيانات القالب مش من اسمه.
      const capN = Math.max(1, Math.min(8, (((this.cfg && this.cfg.rules) || {}).waveCap || 3)));
      defs = defs.slice(0, capN);
      // زعيم الموجة الأخيرة: صحته مش مسقوفة، وبيغضب لما ينزل نصها
      if (this.wave === this.waveTotal && defs.length) {
        const ownTypes = (this.waveBase || []).map(b => b.type);
        const bossType = ownTypes.includes('dragon') ? 'dragon'
          : ownTypes.includes('monster') ? 'dragon'
            : ownTypes.includes('ghost') ? 'monster'
              : 'shield';
        const bossHp = Math.max(200, Math.min(1200, (((this.cfg && this.cfg.rules) || {}).bossHp) || 760));
        defs[0] = { ...defs[0], type: bossType, hpCap: bossHp, hpMul: 1.8, boss: true };
      }
    }
    this.state.total = (this.state.total || 0) + defs.length;
    // مهلة قصيرة بين الموجات: اللاعب ياخد نفسه ويرتّب مكانه (كانت الموجات بتلزق في بعض)
    this.el.center.textContent = 'الموجة ' + this.wave + ' من ' + this.waveTotal;
    this.spawnQueue = (this.spawnQueue || []).concat(defs);
    // علبتين صحة في أطراف الميدان مع كل موجة جديدة
    try {
      // علبة صحة كل موجتين (١، ٣، ٥) مش كل موجة
      // علبة صحة في الموجة الفردية وفي موجة الزعيم كمان — الزعيم من غير علبة بيبقى حكم بالموت
      if (this.wave % 2 === 1 || this.wave === this.waveTotal) {
        const sz = (this.cfg.env && this.cfg.env.size) || 60;
        const a1 = Math.random() * Math.PI * 2;
        this.spawnHealthPack(Math.cos(a1) * sz * .5, Math.sin(a1) * sz * .5, 110);
      }
    } catch (e) { }
    this.drainSpawnQueue();
    setTimeout(() => { if (this.el.center.textContent.indexOf('الموجة') === 0) this.el.center.textContent = ''; }, 2000);
  }

  // علب صحة: اللاعب يقدر يصلّح غلطة، والحركة في الميدان يبقى لها معنى
  spawnHealthPack(x, z, amount) {
    if (!this.scene) return;
    const g = new THREE.Group();
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(.55, .55, .55),
      new THREE.MeshStandardMaterial({ color: '#e8fff0', emissive: '#1fae5a', emissiveIntensity: 1.1, roughness: .5 })
    );
    box.position.y = .45;
    g.add(box);
    const crossMat = new THREE.MeshBasicMaterial({ color: '#2ee87a' });
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(.42, .12, .58), crossMat); c1.position.y = .45;
    const c2 = new THREE.Mesh(new THREE.BoxGeometry(.12, .42, .58), crossMat); c2.position.y = .45;
    g.add(c1, c2);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(.55, .72, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#2ee87a', transparent: true, opacity: .45, side: THREE.DoubleSide })
    );
    ring.position.y = .03;
    g.add(ring);
    g.position.set(x, 0, z);
    g.userData.noBlock = true;
    this.scene.add(g);
    (this.healthPacks || (this.healthPacks = [])).push({ mesh: g, amount: amount || 130, got: false });
  }

  updateHealthPacks(dt) {
    if (!this.healthPacks || !this.healthPacks.length) return;
    const p = this.player && this.player.position;
    if (!p) return;
    const t = performance.now() / 500;
    for (const pk of this.healthPacks) {
      if (pk.got) continue;
      pk.mesh.rotation.y += dt * 1.6;
      pk.mesh.position.y = Math.sin(t) * .08;
      if (p.distanceTo(pk.mesh.position) < 1.5) {
        if (this.state.health >= this.maxHealth) continue;   // مش بيضيّع العلبة وهو كامل
        pk.got = true;
        this.scene.remove(pk.mesh);
        this.state.health = Math.min(this.maxHealth, this.state.health + pk.amount);
        this.sfx.pickup && this.sfx.pickup();
        this.msg && this.msg('علبة صحة +' + Math.round(pk.amount));
      }
    }
  }

  drainSpawnQueue() {
    if (!this.spawnQueue || !this.spawnQueue.length) return;
    // سقف الأعداء في الميدان في نفس اللحظة: ١٠ كان مستحيل على الموبايل —
    // الموجة التالتة كانت بتنزل ٥ وحوش hp 368 حوالين اللاعب فيموت قبل ما يخلصهم.
    const cap = this.waveTotal ? 4 : 10;
    const alive = this.enemies.filter(e => !e.dead).length;
    if (alive >= cap) return;
    const d = this.spawnQueue.shift();
    this.spawnEnemy(d);
  }

  trackPerf(dt) {
    const now = performance.now();
    const ft = now - (this._lastFrame || now);
    this._lastFrame = now;
    if (ft > 0 && ft < 600) this._ft.push(ft);
    if (this._ft.length > 40) this._ft.shift();
    let avg = 16.7;
    if (this._ft.length > 5) {
      let sum = 0;
      for (const v of this._ft) sum += v;
      avg = sum / this._ft.length;
    }
    this._slowT = avg > 20 ? this._slowT + dt : Math.max(0, this._slowT - dt * 2);
    this._fastT = avg < 12 ? this._fastT + dt : 0;
    if (this._slowT > 2 && this.prLevel < 2) { this._slowT = 0; this._fastT = 0; this.applyQuality(this.prLevel + 1); }
    else if (this._fastT > 3 && this.prLevel > 0) { this._slowT = 0; this._fastT = 0; this.applyQuality(this.prLevel - 1); }
    this._perfT += dt;
    if (this._perfT >= .5) {
      this._perfT = 0;
      const info = this.renderer.info.render;
      this.perf.fps = Math.round(1000 / (avg || 16.7));
      this.perf.calls = info.calls;
      this.perf.tris = info.triangles;
      this.perf.avgMs = +avg.toFixed(1);
      if (this.el && this.el.perf && !this.el.perf.hidden) {
        this.el.perf.textContent = `${this.perf.fps} إطار · ${info.calls} نداء رسم · ${Math.round(info.triangles / 1000)}k مثلث · دقة ×${this.perf.pr.toFixed(2)}`;
      }
    }
  }

  reload() {
    if (this.weapon.melee || this.reloading) return;
    if (this.state.ammo >= this.weapon.ammo) return;
    this.reloading = true;
    this.el.center.textContent = 'بتحشّي…';
    setTimeout(() => {
      this.state.ammo = this.weapon.ammo;
      this.reloading = false;
      this.el.center.textContent = '';
      this.sfx.reload();
    }, this.weapon.reload * 1000);
  }

  // ===== تفاصيل الشارع =====
  // المباني كانت مكعبات فاضية: بلكونات، تكييفات، حبال غسيل، خزانات ودشوش على السطوح،
  // مظلات محلات، أكياس زبالة، علامات طريق وكابلات معلّقة.
  // كل التفاصيل بتتجمّع فى مجموعة واحدة وبعدها بتتدمج بالخامة → نداءات رسم قليلة.
  dressStreet() {
    const P = this.props || [];
    if (!P.length) return;
    const matCache = this._dMat || (this._dMat = new Map());
    const M = (color, o) => {
      const k = color + '|' + JSON.stringify(o || {});
      let m = matCache.get(k);
      if (!m) { m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .93, metalness: .02 }, o || {})); matCache.set(k, m); }
      return m;
    };
    const CONC = M('#8a8278'), CONC2 = M('#6d665e'), METAL = M('#9aa1a7', { metalness: .45, roughness: .55 }),
      DARK = M('#3b4046'), PLASTIC = M('#2c6b53'), DISH = M('#cfd3d6', { metalness: .3, roughness: .5 }),
      CLOTH = [M('#a8452f'), M('#2f5a78'), M('#d9d2c4'), M('#7d8f5a')], WOOD = M('#6b4b2f');
    const B = (w, h, d, m) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    const CY = (rt, rb, h, m, seg) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), m);
    const g = new THREE.Group();
    g.userData.noBlock = true;
    let seed = 20261230;
    const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
    // كل الهندسات لازم تبقى بنفس الشكل (indexed vs non-indexed) عشان الدمج ينجح
    const flat = geo => { try { if (geo.index) return geo.toNonIndexed(); } catch (e) { } return geo; };
    const put = (mesh, x, y, z, ry) => { mesh.geometry = flat(mesh.geometry); mesh.position.set(x, y, z); if (ry) mesh.rotation.y = ry; mesh.castShadow = false; mesh.receiveShadow = true; g.add(mesh); return mesh; };

    const buildings = [];
    for (const o of P) {
      if (!o.userData || !o.userData.blocks) continue;
      let bb; try { bb = new THREE.Box3().setFromObject(o); } catch (e) { continue; }
      const h = bb.max.y - bb.min.y, sx = bb.max.x - bb.min.x, sz = bb.max.z - bb.min.z;
      if (h < 7 || Math.max(sx, sz) < 4) continue;
      if (Math.max(sx, sz) > 45) continue;
      const cx0 = (bb.min.x + bb.max.x) / 2, cz0 = (bb.min.z + bb.max.z) / 2;
      // مبانى بعيدة أو عالية أوى: التفاصيل عليها بتطلع كقطع طايرة فى السما من زاوية اللعب
      if (Math.abs(cx0) > 26 || Math.abs(cz0) > 34) continue;
      buildings.push({ bb, h, sx, sz, cx: cx0, cz: cz0 });
    }
    if (!buildings.length) return;

    for (const b of buildings) {
      const toStreet = b.cx > 0 ? -1 : 1;            // ناحية الشارع (x = 0)
      const face = b.cx > 0 ? b.bb.min.x : b.bb.max.x; // مستوى الوش اللى على الشارع
      const alongZ = b.sz >= b.sx;                    // الوش الطويل بيمتد فى z ولا فى x
      const span = alongZ ? b.sz : b.sx;
      // ---- بلكونات على الوش ----
      const maxY = Math.min(b.h - 1.4, 10.5);
      const levels = Math.min(4, Math.max(0, Math.floor((maxY - 3.2) / 3.2) + 1));
      for (let li = 0; li < levels; li++) {
        const y = 3.2 + li * 3.2;
        if (y > b.h - 1.2) break;
        const nb = span > 14 ? 2 : 1;
        for (let k = 0; k < nb; k++) {
          const off = (k - (nb - 1) / 2) * 3.6 + (rnd() - .5) * 1.2;
          const cx2 = alongZ ? b.cx : b.cx + off;
          const cz2 = alongZ ? b.cz + off : b.cz;
          const w = 2.1, dep = .85;
          const bx = alongZ ? face + toStreet * dep / 2 : cx2;
          const bz = alongZ ? cz2 : face + toStreet * dep / 2;
          // بلاطة البلكونة
          put(B(alongZ ? dep : w, .12, alongZ ? w : dep, CONC2), bx, y, bz);
          // درابزين: قايمة أمامية + عمودين + حشو
          const rH = .62, t = .05;
          if (alongZ) {
            put(B(.05, t, w, METAL), face + toStreet * dep, y + rH, bz);
            put(B(dep, t, .05, METAL), face + toStreet * dep / 2, y + rH, bz - w / 2);
            put(B(dep, t, .05, METAL), face + toStreet * dep / 2, y + rH, bz + w / 2);
            for (let q = 0; q < 5; q++) put(B(.035, rH, .035, METAL), face + toStreet * dep, y + rH / 2, bz - w / 2 + .1 + q * (w - .2) / 4);
          } else {
            put(B(w, t, .05, METAL), bx, y + rH, face + toStreet * dep);
            put(B(.05, t, dep, METAL), bx - w / 2, y + rH, face + toStreet * dep / 2);
            put(B(.05, t, dep, METAL), bx + w / 2, y + rH, face + toStreet * dep / 2);
            for (let q = 0; q < 5; q++) put(B(.035, rH, .035, METAL), bx - w / 2 + .1 + q * (w - .2) / 4, y + rH / 2, face + toStreet * dep);
          }
          // غسيل معلّق على بلكونة من كل تلاتة
          if (li === 1 && k === 0) {
            const cloth = CLOTH[Math.floor(rnd() * CLOTH.length)];
            put(B(alongZ ? .02 : 1.5, .015, alongZ ? 1.5 : .02, METAL), bx, y + 1.45, bz);
            for (let q = 0; q < 3; q++) {
              const cw = .34 + rnd() * .2, ch = .5 + rnd() * .35;
              const cxx = alongZ ? bx : bx - .5 + q * .5, czz = alongZ ? bz - .5 + q * .5 : bz;
              put(B(alongZ ? .03 : cw, ch, alongZ ? cw : .03, cloth), cxx, y + 1.45 - ch / 2 - .01, czz);
            }
          }
        }
      }
      // ---- تكييفات ----
      const nac = 2 + Math.floor(rnd() * 2);
      for (let k = 0; k < nac; k++) {
        const y = 2.6 + rnd() * Math.max(1, b.h - 5);
        const off = (rnd() - .5) * (span - 2);
        const cx2 = alongZ ? b.cx : b.cx + off, cz2 = alongZ ? b.cz + off : b.cz;
        const ax = alongZ ? face + toStreet * .22 : cx2, az = alongZ ? cz2 : face + toStreet * .22;
        put(B(alongZ ? .42 : .72, .48, alongZ ? .72 : .42, CONC2), ax, y, az);
        put(B(alongZ ? .03 : .6, .34, alongZ ? .6 : .03, DARK), ax + (alongZ ? toStreet * .21 : 0), y, az + (alongZ ? 0 : toStreet * .21));
      }
      // ---- مظلة محل عند الأرض ----
      if (b.h < 24 && rnd() > .35) {
        const off = (rnd() - .5) * Math.max(1, span - 5);
        const cx2 = alongZ ? b.cx : b.cx + off, cz2 = alongZ ? b.cz + off : b.cz;
        const aw = CLOTH[Math.floor(rnd() * CLOTH.length)];
        const mesh = B(alongZ ? 1.25 : 3.0, .07, alongZ ? 3.0 : 1.25, aw);
        const ax = alongZ ? face + toStreet * .65 : cx2, az = alongZ ? cz2 : face + toStreet * .65;
        const m2 = put(mesh, ax, 2.65, az);
        m2.rotation.z = alongZ ? toStreet * -.16 : 0;
        m2.rotation.x = alongZ ? 0 : toStreet * .16;
      }
      // ---- سطح: خزان مياه + طبق دش + سور ----
      if (b.h > 9) {
        const tx = b.cx + (rnd() - .5) * Math.max(1, b.sx - 3), tz = b.cz + (rnd() - .5) * Math.max(1, b.sz - 3);
        put(CY(.5, .5, 1.05, PLASTIC, 12), tx, b.h + .55, tz);
        put(CY(.56, .56, .1, DARK, 12), tx, b.h + 1.1, tz);
        const dx = b.cx + (rnd() - .5) * Math.max(1, b.sx - 3), dz = b.cz + (rnd() - .5) * Math.max(1, b.sz - 3);
        const dish = put(CY(.05, .05, .9, METAL, 6), dx, b.h + .45, dz);
        dish.rotation.z = .35;
        const plate = new THREE.Mesh(new THREE.SphereGeometry(.52, 10, 6, 0, Math.PI * 2, 0, Math.PI * .42), DISH);
        const pl = put(plate, dx, b.h + .95, dz); pl.rotation.x = -1.0; pl.rotation.z = .3;
      }
      // ---- أكياس زبالة على الرصيف ----
      const nbag = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < nbag; k++) {
        const off = (rnd() - .5) * Math.max(1, span - 2);
        const cx2 = alongZ ? face + toStreet * .55 : b.cx + off, cz2 = alongZ ? b.cz + off : face + toStreet * .55;
        const bag = new THREE.Mesh(flat(new THREE.IcosahedronGeometry(.3 + rnd() * .16, 0)), DARK);
        bag.scale.y = .78; bag.castShadow = false; bag.receiveShadow = true;
        bag.position.set(cx2, .24, cz2); bag.rotation.y = rnd() * 3; g.add(bag);
      }
      // ---- برميل قمامة ----
      if (rnd() > .55) {
        const off = (rnd() - .5) * Math.max(1, span - 3);
        const cx2 = alongZ ? face + toStreet * .7 : b.cx + off, cz2 = alongZ ? b.cz + off : face + toStreet * .7;
        put(B(.8, 1.0, .65, M('#3f5a3f')), cx2, .5, cz2, rnd() * .4);
        put(B(.84, .06, .69, DARK), cx2, 1.03, cz2, 0);
      }
    }

    // ---- كابلات معلّقة بين المباني ----
    const left = buildings.filter(b => b.cx < 0), right = buildings.filter(b => b.cx > 0);
    const pairs = Math.min(left.length, right.length, 5);
    for (let i = 0; i < pairs; i++) {
      const a = left[i], c = right[i];
      const span = c.cx - a.cx;
      const y = 7 + rnd() * 4;
      const z = (a.cz + c.cz) / 2;
      for (let k = 0; k < 2; k++) {
        const cab = B(span, .03, .03, DARK);
        const m3 = put(cab, (a.cx + c.cx) / 2, y + k * .35, z + (rnd() - .5) * 2);
        m3.rotation.z = (rnd() - .5) * .02;
      }
    }
    // ---- علامات طريق + حفر ----
    for (let z = -24; z <= 24; z += 5.5) {
      put(new THREE.Mesh(new THREE.PlaneGeometry(.22, 2.4).rotateX(-Math.PI / 2), M('#cfc9b4', { roughness: .95 })), 0, .012, z);
    }
    for (let k = 0; k < 5; k++) {
      const px = (rnd() - .5) * 9, pz = (rnd() - .5) * 30;
      const hole = new THREE.Mesh(flat(new THREE.CircleGeometry(.45 + rnd() * .5, 9).rotateX(-Math.PI / 2)), M('#24262a'));
      hole.position.set(px, .013, pz); hole.receiveShadow = true; g.add(hole);
    }
    this.scene.add(g);
    P.push(g);
    this._dressCount = g.children.length;
  }

  updateLamps() {
    const spots = this.lampSpots;
    if (!spots || !spots.length) return;
    if (!this.lampLight) {
      // بوينت لايت واحد مشترك: بيتنقّل لأقرب عمود للاعب
      this.lampLight = new THREE.PointLight('#ffa54a', 34, 13, 2);
      this.scene.add(this.lampLight);
    }
    const p = this.player.position;
    let best = null, bd = 1e9;
    for (const o of spots) {
      const d = (o.position.x - p.x) ** 2 + (o.position.z - p.z) ** 2;
      if (d < bd) { bd = d; best = o; }
    }
    if (best && bd < 400) {
      this.lampLight.position.set(best.position.x, 2.55, best.position.z + 1.0);
      this.lampLight.visible = true;
    } else this.lampLight.visible = false;
  }

  update(dt) {
    if (this.rimLight && this.player) {
      const p = this.player.position;
      this.rimLight.position.set(p.x - 1.4, p.y + 2.4, p.z - 1.8);
      this.rimLight.target.position.set(p.x, p.y + 1.0, p.z);
      this.rimLight.target.updateMatrixWorld();
    }
    if (this.enemyRim && this.camera) {
      this.enemyRim.position.set(this.camera.position.x, this.camera.position.y + 3.2, this.camera.position.z);
      this.enemyRim.target.position.set(this.player.position.x, 1.1, this.player.position.z);
      this.enemyRim.target.updateMatrixWorld();
    }
    if (this.state.phase !== 'playing') return;
    const t = performance.now() / 1000;
    this.updatePlayer(dt);
    this.updateLamps();
    if (this.calm > 0) this.calm = Math.max(0, this.calm - dt);
    this.updateEnemies(dt, t);
    // شبكة أمان: لو عدو الـmixer بتاعه مااتحركش الكادر ده (مسار تفادى/انتظار بيرجع قبل تحديث الميكسر)
    // بنحرّكه هنا عشان محدش يفضل واقف على وضع الراحة (T-pose).
    try {
      for (const e of this.enemies) {
        if (!e || e.dead || !e.mixer) continue;
        const now = e.mixer.time;
        if (e._mxPrev === now) {
          try { this.enemyAct(e, (e.moving && (e.acts.Run || e.acts.run)) ? 'Run' : (e.moving ? 'Walk' : 'Idle')); } catch (err) { }
          e.mixer.update(dt);
        }
        e._mxPrev = e.mixer.time;
      }
    } catch (err) { }
    this.updateBullets(dt);
    this.updateTracers(dt);
    this.updateProjs(dt);
    this.updateDrops(dt, t);
    this.drainSpawnQueue();
    if (this.objective === 'survive') {
      // مطارد لا يُقتل: بيجبر اللاعب يفضل يتحرك طول الوقت
      if (!this._hunter) {
        this._hunter = true;
        this.spawnEnemy({ type: 'rusher', pos: this.farSpawn(), hpMul: 45 }).then(h => {
          if (h) { h.speed = Math.max(h.speed, (this.speed || 5) * 1.05); h.dmg = 3.5; }
        });
      }
      this._survAcc = (this._survAcc || 0) + dt;
      if (this._survAcc >= 4.5) {
        this._survAcc = 0;
        const types = this.waveComposition(1);
        const pick = types[Math.floor(Math.random() * types.length)];
        const spent = Math.max(0, this.timeLimit - this.state.time);
        this.spawnEnemy({ type: pick, pos: this.farSpawn(), hpMul: 1 + spent / 55 });
      }
    }
    if (this.objective === 'kill_all' && this.enemies.length && this.enemies.every(e => e.dead) && this.state.phase === 'playing') {
      if (this.waveTotal && this.wave < this.waveTotal) { if (!this._waveLock) { this._waveLock = true; setTimeout(() => { this._waveLock = false; }, 600); this.nextWave(); } }
      else this.finish(true);
    }
    if (this.firing) this.tryFire(t);
    this.updateHud(dt);
  }

  // حدود اللعب من المجسمات المبنية نفسها: اللاعب ما يمشيش في فراغ بره المباني
  playBounds() {
    if (this._bounds) return this._bounds;
    const size = arenaSize(this.cfg.env);
    const lim = size * .55;
    let minX = -lim, maxX = lim, minZ = -lim, maxZ = lim;
    try {
      const pts = ((this.cfg && this.cfg.props) || []).filter(pr => pr && pr.pos && !/skyline/i.test(pr.type || ''));
      if (pts.length >= 6) {
        let a = 1e9, b = -1e9, c = 1e9, e = -1e9;
        for (const pr of pts) {
          a = Math.min(a, pr.pos[0]); b = Math.max(b, pr.pos[0]);
          c = Math.min(c, pr.pos[1]); e = Math.max(e, pr.pos[1]);
        }
        // مشهد مسوّر بنفسه (مقبرة): الحدود هي السور نفسه مش +7 متر بره،
        // وإلا اللاعب بيخرج من البوابة ويمشي في الفراغ بره العالم (وصل x=31 والسور عند 26).
        const m = this.hasOwnPerimeter() ? -.5 : 7;
        if (b - a > 18) { minX = Math.max(minX, a - m); maxX = Math.min(maxX, b + m); }
        if (e - c > 18) { minZ = Math.max(minZ, c - m); maxZ = Math.min(maxZ, e + m); }
      }
    } catch (err) { }
    this._bounds = { minX, maxX, minZ, maxZ };
    return this._bounds;
  }

  // حدود الملعب: صف مبانٍ بارتفاعات مختلفة (٤–٨ متر) بمواد المباني نفسها،
  // مش حيطة واحدة مستقيمة — عين اللاعب بتقرا التنويع كمدينة والاستمرارية كسور.
  // المشهد بيسأل المحرك: هل محتاج سور مبانٍ؟
  // لو اللعبة عندها سورها بنفسها (مقبرة، ساحة مسوّرة) أو صف مبانٍ في props،
  // الحلقة بتزوّد مبانٍ مدينة في مكان مش بتاعها. القرار من بيانات المشهد مش من اسم القالب.
  // القالب يقدر يعلن الحدود بنفسه بدل ما يعتمد على تخمين عدد المجسمات:
  // perimeter: 'own'    = القالب عنده سوره (مقبرة/ساحة مسوّرة) — المحرك مايزوّدش
  // perimeter: 'engine' = القالب عايز المحرك يرسم الصف والساتر مهما كان عدد المجسمات
  // مفيش إعلان = التخمين القديم من بيانات المشهد
  hasOwnPerimeter() {
    try {
      const decl = this.cfg && this.cfg.perimeter;
      if (decl === 'own') return true;
      if (decl === 'engine') return false;
      const ps = (this.cfg && this.cfg.props) || [];
      let fence = 0, bld = 0;
      for (const pr of ps) {
        const t = String((pr && pr.type) || '').toLowerCase();
        if (t === 'fence') fence++;
        else if (t === 'building') bld++;
      }
      return fence >= 6 || bld >= 8;
    } catch (e) { return false; }
  }

  buildArenaRing() {
    if (this._ringDone) return;
    this._ringDone = true;
    if (this.hasOwnPerimeter()) return;
    const b = this.playBounds();
    const palette = [];
    try {
      for (const pr of this.props || []) {
        if (!pr || !pr.traverse) continue;
        pr.traverse(o => {
          if (palette.length >= 10) return;
          if (o.isMesh && o.material && o.material.color && !(o.material.map)) palette.push(o.material.color.clone());
        });
      }
    } catch (e) { }
    if (!palette.length) palette.push(new THREE.Color('#6a5946'), new THREE.Color('#5c4b3a'));
    const pick = () => {
      const c = palette[Math.floor(Math.random() * palette.length)].clone();
      const k = .82 + Math.random() * .42;
      c.multiplyScalar(k);
      // الشمس ورا المباني، فكانت بتطلع سودة تمامًا (سيلويت). إضاءة ذاتية خفيفة
      // من نفس لون الطوب بتخليها تقرا مبانٍ مش كتل سودة.
      // واجهة بشبابيك مولّعة: تفاصيل من غير ضوء حقيقي في المشهد (رخيص على الموبايل)
      const fm = facadeMaps(Math.floor(Math.random() * 3));
      return new THREE.MeshStandardMaterial({
        color: c, roughness: .96, metalness: 0,
        map: fm.d, normalMap: loadTex(TEX_FILES.wallN, 2, false),
        roughnessMap: loadTex(TEX_FILES.wallR, 2, false),
        emissive: new THREE.Color('#ffffff'), emissiveMap: fm.e, emissiveIntensity: .95
      });
    };
    const o = 6;
    // سور الملعب بياخد طبيعة الأرض: مدينة = مبانٍ بشبابيك، صخر/رمل/نجيل = صخور وأجراف.
    // (قبل كده كان بيحط عمارات مدينة حوالين أي مشهد — القالب الأسطوري طلع «نفس المدينة بس سما حمرا»)
    const gk = (this.cfg.env && this.cfg.env.ground) || 'sand';
    const rocky = isRockyGround(gk);
    const rockMat = () => {
      const c = palette.length ? palette[Math.floor(Math.random() * palette.length)].clone() : new THREE.Color('#6b6152');
      c.multiplyScalar(.7 + Math.random() * .5);
      return new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 });
    };
    const put = (x, z, w, d, h) => {
      if (rocky) {
        // صخرة: جسم غير منتظم بدل الصندوق، قاعدة على الأرض
        const geo = new THREE.DodecahedronGeometry(1, 0);
        const m = new THREE.Mesh(geo, rockMat());
        m.scale.set(w * .62, h * .72, d * .95);
        m.position.set(x, h * .34, z);
        m.rotation.set((Math.random() - .5) * .3, Math.random() * Math.PI, (Math.random() - .5) * .3);
        m.receiveShadow = true; m.castShadow = false;
        m.userData.blocks = true;
        this.scene.add(m);
        this.props.push(m);
        if (Math.random() < .5) {
          const up = new THREE.Mesh(geo, rockMat());
          up.scale.set(w * .42, h * .5, d * .6);
          up.position.set(x + (Math.random() - .5) * w * .3, h * .78, z + (Math.random() - .5) * d * .3);
          up.rotation.set(Math.random() * .4, Math.random() * Math.PI, Math.random() * .4);
          up.userData.blocks = true;
          this.scene.add(up);
          this.props.push(up);
        }
        return;
      }
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pick());
      m.position.set(x, h / 2, z);
      m.rotation.y = (Math.random() - .5) * .06;
      m.receiveShadow = true; m.castShadow = false;
      m.userData.blocks = true;
      this.scene.add(m);
      this.props.push(m);
      // حافة سطح بارزة على بعض المباني: تكسر الخط المستقيم
      if (Math.random() < .55) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, .35, d * 1.12), pick());
        cap.position.set(x, h + .17, z);
        cap.userData.blocks = true;
        this.scene.add(cap);
        this.props.push(cap);
      }
      // جزء أعلى أصغر على بعضها: شكل مبنى مش صندوق
      if (Math.random() < .35) {
        const up = new THREE.Mesh(new THREE.BoxGeometry(w * .6, 1.2 + Math.random() * 1.6, d * .7), pick());
        up.position.set(x + (Math.random() - .5) * w * .25, h + .9, z);
        up.userData.blocks = true;
        this.scene.add(up);
        this.props.push(up);
      }
    };
    const runEdge = (from, to, fixed, axis, side) => {
      let t = from;
      while (t <= to + .01) {
        const w = 5 + Math.random() * 3.4;          // ٥–٨.٤ متر عرض
        const d = 2.6 + Math.random() * 1.4;
        const h = rocky ? (5 + Math.random() * 6) : (4 + Math.random() * 4);   // الأجراف أعلى من المباني
        const jitter = (Math.random() - .5) * 1.2;  // يكسر استقامة الحد
        if (axis === 'x') put(t + w / 2, fixed + jitter + side * o, w, d, h);
        else put(fixed + jitter + side * o, t + w / 2, d, w, h);
        t += w + .4 + Math.random() * .8;
      }
    };
    runEdge(b.minX - 3, b.maxX + 3, b.minZ, 'x', -1);
    runEdge(b.minX - 3, b.maxX + 3, b.maxZ, 'x', 1);
    runEdge(b.minZ - 3, b.maxZ + 3, b.minX, 'z', -1);
    runEdge(b.minZ - 3, b.maxZ + 3, b.maxX, 'z', 1);
  }

  // غطاء جوه الساحة: من غير غطاء كل قتال بيبقى «واقف واضرب».
  // ٤ مجموعات، كل واحدة حوائط قصيرة وطويلة بفرجة بينهم = زوايا وممرات.
  buildArenaCover() {
    if (this._coverDone) return;
    this._coverDone = true;
    // مشهد مليان مجسمات بنفسه (مقبرة/سوق) — الساتر هيدفن تفاصيله
    const decl = this.cfg && this.cfg.perimeter;
    const dense = ((this.cfg && this.cfg.props) || []).length >= 30;
    if (this.hasOwnPerimeter() || (dense && decl !== 'engine')) return;
    const b = this.playBounds();
    const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const sp = (this.cfg && this.cfg.player && this.cfg.player.pos) || [cx, cz];
    // الساتر بياخد طبيعة الأرض كمان: مبانٍ بشبابيك في المدينة، صخر في المشاهد الطبيعية.
    // (كان بيحط سقائف مدينة بشبابيك مولّعة في القالب الأسطوري — بلوكين بيقولوا «مدينة» في كادر صحراوي)
    const gkc = (this.cfg.env && this.cfg.env.ground) || 'sand';
    const rockyC = isRockyGround(gkc);
    const fmats = [];
    if (!rockyC) {
      for (let i = 0; i < 3; i++) {
        const fm = facadeMaps(i);
        fmats.push(new THREE.MeshStandardMaterial({
          color: '#c9bda9', roughness: .95, metalness: 0,
          map: fm.d, emissive: new THREE.Color('#ffffff'), emissiveMap: fm.e, emissiveIntensity: .55
        }));
      }
    } else {
      for (const c of ['#6d6252', '#7a6c58', '#5f5748']) {
        fmats.push(new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 }));
      }
    }
    const lowMat = new THREE.MeshStandardMaterial({ color: rockyC ? '#5a5347' : '#9c9184', roughness: .95, metalness: 0 });
    const put = (x, z, w, d, h, mat, rot) => {
      let m;
      if (rockyC) {
        m = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), mat);
        m.scale.set(w * .6, h * .8, d * 1.1);
        m.position.set(x, h * .36, z);
        m.rotation.set((Math.random() - .5) * .25, rot || Math.random() * Math.PI, (Math.random() - .5) * .25);
      } else {
        m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, h / 2, z);
        m.rotation.y = rot || 0;
      }
      m.castShadow = true; m.receiveShadow = true;
      m.userData.blocks = true;
      this.scene.add(m);
      this.props.push(m);
    };
    // المجموعات أقرب للنص (٣٨٪ من الحد) + حوائط قصيرة في النص نفسه
    const anchors = [
      [b.minX * .38, b.minZ * .38], [b.maxX * .38, b.minZ * .38],
      [b.minX * .38, b.maxZ * .38], [b.maxX * .38, b.maxZ * .38],
      [cx + (b.maxX - b.minX) * .18, cz - (b.maxZ - b.minZ) * .12],
      [cx - (b.maxX - b.minX) * .18, cz + (b.maxZ - b.minZ) * .12]
    ];
    for (const [ax, az] of anchors) {
      // مجموعة: حيطة طويلة + حيطة قصيرة متعامدة عليها بفرجة
      const r = Math.random() * Math.PI;
      const h1 = 2.8 + Math.random() * 1.4, h2 = 1.1 + Math.random() * .5;
      const w1 = 5 + Math.random() * 3, w2 = 3.4 + Math.random() * 2;
      const gap = 1.6 + Math.random() * .8;
      const dx1 = Math.cos(r), dz1 = Math.sin(r);
      put(ax, az, w1, 1.1, h1, fmats[Math.floor(Math.random() * 3)], r);
      put(ax + dx1 * (w1 / 2 + gap) * -1, az + dz1 * (w1 / 2 + gap) * -1, w2, .9, h2, lowMat, r + Math.PI / 2);
      // صندوق/سقيفة صغيرة جنبهم: زاوية للاختباء
      if (Math.random() < .7) put(ax + dz1 * 3.2, az - dx1 * 3.2, 2.2, 2.2, 1.6 + Math.random() * .8, fmats[Math.floor(Math.random() * 3)], r);
    }
    // مسافة أمان حوالين نقطة بداية اللاعب
    this.props = this.props.filter(o => {
      if (!o.userData || !o.userData.blocks) return true;
      const dd = Math.hypot(o.position.x - sp[0], o.position.z - sp[1]);
      if (dd < 4.5 && this._ringDone && !o.userData.ring) { o.parent && o.parent.remove(o); return false; }
      return true;
    });
  }

  updatePlayer(dt) {
    const k = this.keys, sv = this.stickVec || { x: 0, y: 0 };
    let fwd = 0, side = 0;
    if (k.has('w') || k.has('arrowup')) fwd += 1;
    if (k.has('s') || k.has('arrowdown')) fwd -= 1;
    if (k.has('d') || k.has('arrowright')) side += 1;
    if (k.has('a') || k.has('arrowleft')) side -= 1;
    fwd += -sv.y; side += sv.x;
    const len = Math.hypot(fwd, side);
    if (len > 1) { fwd /= len; side /= len; }

    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    const vx = (fx * fwd + rx * side), vz = (fz * fwd + rz * side);
    if (this.playerBody && !this._smoothDone) {
      // ظل ناعم مرة واحدة — الـflat shading كان بيعمل بقع مستطيلة على البنطلون
      this._smoothDone = true;
      this.playerBody.traverse(o => {
        if (o.isMesh && /^backpack/i.test(o.name || '')) { o.visible = false; return; }
        if (o.isMesh && o.material) {
          o.material.flatShading = false;
          // لمعة بلاستيك على الوشوش كانت بتعمل بقع فاتحة على البنطلون
          if ('roughness' in o.material) o.material.roughness = .95;
          if ('metalness' in o.material) o.material.metalness = .02;
          o.material.needsUpdate = true;
        }
      });
      // البنطلون لون واحد: الموديل جاي مقسوم ميشين بلونين، فبيبان بقع مستطيلة
      this.playerBody.traverse(o => {
        if (o.isMesh && o.material && /legs/i.test(o.name)) {
          o.material = o.material.clone();
          o.material.color = new THREE.Color('#52462c');
          o.material.needsUpdate = true;
        }
      });
    }
    if (this.gunMesh && !this.gunHand && this.playerBody) {
      // أي فرع بناء ما لقاش عظمة إيد: ندوّر على الساعد/الكف مرة واحدة
      const bd = this.playerBody;
      const f = bd.getObjectByName('WristR') || bd.getObjectByName('mixamorig:RightHand') || bd.getObjectByName('RightHand')
        || bd.getObjectByName('LowerArmR') || bd.getObjectByName('LowerArm.R') || bd.getObjectByName('mixamorig:RightForeArm') || bd.getObjectByName('RightForeArm');
      if (f) { this.gunHand = f; this.gunWrist = /lowerarm/i.test(f.name); this.gunInHand = true; }
    }
    if (this.gunInHand && this.gunHand && this.gunMesh) {
      // السلاح في الإيد اليمين وبيتوجه مع اتجاه النظر — الماسورة لقدام مش على الجنب
      // السلاح في الإيد نفسها (الكليب المسلّح بيرفعها لمستوى الصدر) وماسورته لقدام
      this.gunHand.updateWorldMatrix(true, false);
      const mh = this.gunHand.matrixWorld.elements;
      let hx = mh[12], hy = mh[13], hz = mh[14];
      if (this.gunWrist) {
        // آخر الساعد: نكمّل في اتجاه الذراع لحد الكف
        const fa = this.gunHand.getWorldQuaternion(new THREE.Quaternion());
        const along = new THREE.Vector3(0, 1, 0).applyQuaternion(fa).multiplyScalar(.26);
        hx += along.x; hy += along.y; hz += along.z;
      }
      const wp = new THREE.Vector3(hx + fx * .10, hy + .02, hz + fz * .10);
      this.gunMesh.position.copy(this.player.worldToLocal(wp));
      const aim = new THREE.Vector3(fx, 0, fz).normalize();
      const qAim = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim);
      const qInv = this.player.quaternion.clone().invert();
      this.gunMesh.quaternion.copy(qInv.multiply(qAim));
    }
    // سرعة الحركة مربوطة بسرعة الكليب الطبيعية عشان الرجلين ما تتزحلقش على الأرض:
    // المشي الطبيعي للجندي ≈ 1.55 م/ث والجري ≈ 4.2 م/ث، والسلايدر بيكبّر/يصغّر الاتنين مع بعض
    const spdMul = clamp((this.speed || 5.5) / 5.5, .35, 1.6);
    const running = k.has('shift') && !this.crouch;
    const speed = (this.crouch ? 1.55 * .45 : (running ? 4.2 : 1.55)) * spdMul;
    const p = this.player;
    p.position.x += vx * speed * dt;
    p.position.z += vz * speed * dt;

    // حدود الملعب: جوه المنطقة المبنية. الحد القديم (size-2) كان بيسيب اللاعب يمشي في الفراغ
    // بره المباني ويزنق نفسه في ركن ما حدش بيوصله.
    const bb = this.playBounds();
    p.position.x = clamp(p.position.x, bb.minX, bb.maxX);
    p.position.z = clamp(p.position.z, bb.minZ, bb.maxZ);

    // تصادم مع المجسمات
    this.pushOutOfProps(p, this.playerRadius);

    // ارتفاع الأرض (منصة/منحدر)
    const gy = this.groundHeightAt(p.position.x, p.position.z);
    p.position.y += (gy - p.position.y) * Math.min(1, dt * 18);

    // اتجاه الجسم
    if (len > .05) {
      const target = Math.atan2(vx, vz) + Math.PI;
      let d = target - p.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      p.rotation.y += d * Math.min(1, dt * 12);
    }
    if (len > .05 && !this.paused) {
      this.sfx.stepAcc += dt * (k.has('shift') ? 1.5 : 1);
      if (this.sfx.stepAcc > .42) { this.sfx.stepAcc = 0; this.sfx.step(); }
    }
    if (this.playerBody) {
      const ty = this.crouch ? .84 : 1;
      if (Math.abs(this.playerBody.scale.y - ty) > .01) {
        this.playerBody.scale.y += (ty - this.playerBody.scale.y) * Math.min(1, dt * 10);
      }
    }
    if (this.playerMixer) {
      const moving = len > .05;
      this.playPlayer(moving ? (running ? 'Run' : 'Walk') : 'Idle');
      // مزامنة إيقاع الكليب مع السرعة الفعلية (من غير انزلاق)
      if (this.currentAct && moving) {
        const ref = running ? 4.2 : 1.55;
        this.currentAct.timeScale = clamp(speed / ref, .55, 1.9);
      } else if (this.currentAct) {
        this.currentAct.timeScale = 1;
      }
      this.playerMixer.update(dt);
      // الإيد على السلاح: الكليب المسلّح في الريب ده مش بيرفع الإيد، فبنرفعها بإيدينا
      if (this.gunInHand && this.playerBody) {
        if (!this._armB) this._armB = { u: this.playerBody.getObjectByName('UpperArmR'), l: this.playerBody.getObjectByName('LowerArmR') };
        const u = this._armB.u, l = this._armB.l;
        if (u && l) { u.rotation.x -= .95; u.rotation.z -= .20; l.rotation.x -= 1.15; }
      }
    }

    // الكاميرا — فوق الكتف وبعيدة: اللاعب في الربع التحتاني والنشان في الفاضي قدامه
    // كاميرا فوق الكتف: إزاحة جانبية بنسبة من عرض الشاشة عشان اللاعب يقع تحت-شمال
    // والنشان يبقى في فراغ، على أي مقاس شاشة (موبايل طولي / أفقي / ديسكتوب)
    const dist = this.camDist, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const hfTan = Math.tan((this.camera.fov * Math.PI / 180) * .5) * Math.max(.55, this.camera.aspect);
    const sh = 0; // مفيش إزاحة جانبية: اللاعب في نص الشاشة أفقياً على كل المقاسات
    const camX = p.position.x + Math.sin(this.yaw) * dist * cp + rx * sh;
    const camZ = p.position.z + Math.cos(this.yaw) * dist * cp + rz * sh;
    const camY = p.position.y + (this.crouch ? 1.72 : 2.95) + sp * dist;
    const camTarget = new THREE.Vector3(camX, camY, camZ);
    try {
      if (this.props && this.props.length) {
        if (!this._camRay) this._camRay = new THREE.Raycaster();
        this._camRay.camera = this.camera;
        this._camProps = this.solidProps();
        const from = new THREE.Vector3(p.position.x, p.position.y + 1.7, p.position.z);
        const dv = camTarget.clone().sub(from);
        const dl = dv.length();
        if (dl > .4 && this._camProps && this._camProps.length) {
          dv.normalize();
          this._camRay.set(from, dv);
          this._camRay.far = dl;
          const ch = this._camRay.intersectObjects(this._camProps, true)[0];
          if (ch && ch.distance < dl) camTarget.copy(from).add(dv.multiplyScalar(Math.max(.5, ch.distance - .3)));
        }
      }
    } catch (e) { }
    this.camera.position.copy(camTarget);
    // محور الكاميرا = محور التصويب بالظبط، فالنشان هو اللي الطلقة بتروح عليه
    this.camera.lookAt(camTarget.x + fx * cp * 30, camTarget.y + sp * 30, camTarget.z + fz * cp * 30);

    if (this.mists) {
      const mt = performance.now() / 1000;
      for (const m of this.mists) {
        m.position.x += Math.sin(mt * .2 + m.userData.drift * 10) * dt * .25;
        m.position.z += Math.cos(mt * .17 + m.userData.drift * 8) * dt * .25;
      }
    }

    this.updateHealthPacks(dt);

    // الأهداف
    if (this.objective === 'collect') {
      for (const pk of this.pickups) {
        if (pk.got) continue;
        pk.mesh.rotation.y += dt * 2;
        pk.mesh.position.y = .45 + Math.sin(performance.now() / 400) * .08;
        if (p.position.distanceTo(pk.mesh.position) < 1.4) {
          pk.got = true; pk.mesh.visible = false;
          // كل حاجة بتتجمع: الأشباح تقرب وتسرّع — تجمع وانت مرعوب
          const gotN = this.pickups.filter(q => q.got).length;
          for (const en of this.enemies) {
            if (en.dead || en.type !== 'ghost') continue;
            en.speed *= 1.14;
            const gx = en.root.position.x - p.x, gz = en.root.position.z - p.z;
            const gd = Math.hypot(gx, gz) || 1;
            if (gd > 6) {
              en.root.position.x -= (gx / gd) * 2.2;
              en.root.position.z -= (gz / gd) * 2.2;
            }
            en.gT = 0; en.gPhase = 'glide';
          }
          this.state.score = (this.state.score || 0) + 60;
          if (gotN < this.pickups.length) this.msg && this.msg(`حاجة ${gotN} من ${this.pickups.length} — الأشباح قرّبت`);
          this.sfx.pickup();
          const left = this.pickups.filter(x => !x.got).length;
          if (left === 0) {
            // الباب هو المخرج: من غير ما تقف في المكان ده اللعبة مخلصتش
            this.exitReady = true;
            this.state.score = (this.state.score || 0) + 120;
            if (this.goalRing) this.goalRing.visible = true;
            this.msg && this.msg('جمعت الـ٣ — باب الضريح اتفتح، اجرى عليه!');
          }
        }
      }
    }
    if (this.objective === 'reach' && this.goalPos) {
      this.goalRing.rotation.z += dt * .8;
      if (p.position.distanceTo(this.goalPos) < 2.4) this.finish(true);
    }
    // بعد جمع الحاجات: باب الضريح هو المخرج
    if (this.objective === 'collect' && this.exitReady && this.goalPos) {
      if (this.goalRing) this.goalRing.rotation.z += dt * 1.4;
      if (p.position.distanceTo(this.goalPos) < 1.8) this.finish(true);
    }
  }

  msg(text) {
    if (!this.el || !this.el.center) return;
    const n = document.createElement('div');
    n.className = 'g-toast';
    n.textContent = text;
    this.el.center.appendChild(n);
    setTimeout(() => { try { n.remove(); } catch (e) { } }, 2400);
  }

  enemyAct(e, name) {
    const next = e.acts[name] || e.acts[String(name).toLowerCase()];
    if (!next || e.curAct === next) return;
    if (e.curAct) e.curAct.fadeOut(.15);
    next.reset().fadeIn(.15).play();
    e.curAct = next;
  }

  // مدخل المنحدر لأقرب منصة اللاعب واقف عليها
  rampPoint(px, pz) {
    for (const o of this.walks || []) {
      const w = o.userData.walk;
      if (!w.ramp) continue;
      const dx = px - o.position.x, dz = pz - o.position.z;
      const c = Math.cos(-o.rotation.y), sn = Math.sin(-o.rotation.y);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      if (Math.abs(lx) > w.hx || Math.abs(lz) > w.hz) continue;
      const ax = new THREE.Vector3(0, 1, 0);
      const vb = new THREE.Vector3(0, 0, w.ramp.z0 + .8).applyAxisAngle(ax, o.rotation.y);
      const vt = new THREE.Vector3(0, 0, w.ramp.z1 - .6).applyAxisAngle(ax, o.rotation.y);
      return {
        bx: o.position.x + vb.x, bz: o.position.z + vb.z,
        tx: o.position.x + vt.x, tz: o.position.z + vt.z
      };
    }
    return null;
  }

  groundHeightAt(x, z) {
    let h = 0;
    for (const o of this.walks || []) {
      const w = o.userData.walk;
      const dx = x - o.position.x, dz = z - o.position.z;
      const c = Math.cos(-o.rotation.y), sn = Math.sin(-o.rotation.y);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      if (Math.abs(lx) <= w.hx && Math.abs(lz) <= w.hz) { if (w.top > h) h = w.top; continue; }
      const r = w.ramp;
      if (r && Math.abs(lx) <= r.w / 2 && lz >= r.z0 && lz <= r.z1) {
        const t = (lz - r.z0) / (r.z1 - r.z0);
        const rh = w.top * t;
        if (rh > h) h = rh;
      }
    }
    return h;
  }


  // دمج كل مجسمات المشهد الثابتة في مجسم واحد لكل خامة.
  // دمج قطع الشخصية (١٥ قطعة بخامات مختلفة) في مجسم واحد بلون لكل رأس مربوط بنفس الهيكل
  mergeAllCharacters() {
    const groups = new Map();
    this.scene.traverse(o => {
      if (!o.isSkinnedMesh || !o.skeleton || !o.geometry) return;
      if (!groups.has(o.skeleton)) groups.set(o.skeleton, []);
      groups.get(o.skeleton).push(o);
    });
    let saved = 0;
    for (const [sk, parts] of groups) {
      if (parts.length < 2) continue;
      const keep = ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'];
      const geos = [];
      let ok = true;
      for (const p of parts) {
        if (!p.geometry.attributes.skinIndex || !p.geometry.attributes.skinWeight) { ok = false; break; }
        const g = p.geometry.clone();
        for (const name of Object.keys(g.attributes)) if (!keep.includes(name)) g.deleteAttribute(name);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        const n = g.attributes.position.count;
        const col = new Float32Array(n * 3);
        const c = (p.material && p.material.color) ? p.material.color : new THREE.Color('#ffffff');
        for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        geos.push(g);
      }
      if (!ok || geos.length < 2) continue;
      let merged = null;
      try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; }
      if (!merged) continue;
      const src = parts[0];
      const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .92, metalness: .04 });
      if (src.material && src.material.emissive) { mat.emissive = src.material.emissive.clone(); mat.emissiveIntensity = src.material.emissiveIntensity || .5; }
      const sm = new THREE.SkinnedMesh(merged, mat);
      sm.name = 'body-merged';
      sm.castShadow = src.castShadow; sm.receiveShadow = false; sm.frustumCulled = false;
      sm.bindMode = src.bindMode;
      sm.position.copy(src.position); sm.quaternion.copy(src.quaternion); sm.scale.copy(src.scale);
      if (src.parent) src.parent.add(sm);
      try { sm.bind(sk, src.bindMatrix); } catch (e) { if (src.parent) src.parent.remove(sm); continue; }
      for (const p of parts) if (p.parent) p.parent.remove(p);
      saved += parts.length - 1;
    }
    this._charSaved = saved;
  }

  // بنحسب بيانات التصادم والارتفاع الأول وبعدين نفكك المجسمات — المجموعات نفسها بتفضل
  // موجودة في this.props فالتصادم وارتفاع الساتر وخط النظر بيفضلوا شغالين.
  mergeStaticProps() {
    const byMat = new Map();
    // مفيش أي منطق كسر أو إزالة لأي مجسم في اللعب، فكل حاجة ثابتة بتتدمج
    for (const p of this.props || []) {
      try { this.propBox(p); this.propTopOf(p); this.propRadius(p); } catch (e) { }
      p.updateWorldMatrix(true, true);
      const rm = [];
      p.traverse(o => {
        if (!o.isMesh || !o.geometry || o.isInstancedMesh || Array.isArray(o.material)) return;
        const geo = o.geometry.clone();
        geo.applyMatrix4(o.matrixWorld);
        if (!byMat.has(o.material)) byMat.set(o.material, []);
        byMat.get(o.material).push(geo);
        rm.push(o);
      });
      for (const o of rm) { if (o.parent) o.parent.remove(o); }
    }
    let added = 0;
    for (const [material, geos] of byMat) {
      let merged = geos[0];
      if (geos.length > 1) { try { merged = mergeGeometries(geos, false); } catch (e) { merged = null; } }
      if (!merged) continue;
      const mm = new THREE.Mesh(merged, material);
      mm.castShadow = true; mm.receiveShadow = true;
      mm.userData.noBlock = true;
      this.scene.add(mm);
      added++;
    }
    this._staticMerged = added;
  }

  propRadius(o) {
    if (o.userData.walk) return Math.max(o.userData.walk.hx, o.userData.walk.hz);
    if (!o.userData.rad) {
      const b = this.propBox(o);
      o.userData.rad = Math.max(.35, Math.min(6, Math.max(b.hx, b.hz)));
    }
    return o.userData.rad;
  }

  propBox(o) {
    if (!o.userData.box) {
      const b = new THREE.Box3().setFromObject(o);
      const sz = b.getSize(new THREE.Vector3());
      const ry = o.rotation.y, c = Math.abs(Math.cos(ry)), sn = Math.abs(Math.sin(ry));
      const det = c * c - sn * sn;
      let hx, hz;
      if (Math.abs(det) > 1e-3) { hx = (sz.x * c - sz.z * sn) / (2 * det); hz = (sz.z * c - sz.x * sn) / (2 * det); }
      else { hx = Math.max(sz.x, sz.z) / 2; hz = Math.min(sz.x, sz.z) / 2; }
      o.userData.box = { hx: Math.max(.18, hx), hz: Math.max(.18, hz) };
    }
    return o.userData.box;
  }

  // تصادم بصندوق حقيقي بدل دايرة: بيحترم اتجاه الحاجز
  pushOutOfProps(obj, radius) {
    for (const o of this.props || []) {
      if (!o.userData.blocks) continue;
      // واقف فوق المنصة؟ متدفعوش برّه
      if (o.userData.walk && obj.position.y > o.userData.walk.top - .55) continue;
      // المنصة: التصادم على سطحها بس، مش على المنحدر
      const box = o.userData.walk ? { hx: o.userData.walk.hx, hz: o.userData.walk.hz } : this.propBox(o);
      // مجسم ضخم (أفق المدينة/أرضية) مش عائق: دفع الكائن لطرفه كان بيرميه مئات الأمتار
      if (box.hx > 30 || box.hz > 30) continue;
      const dx = obj.position.x - o.position.x, dz = obj.position.z - o.position.z;
      const c = Math.cos(-o.rotation.y), sn = Math.sin(-o.rotation.y);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      const nx = clamp(lx, -box.hx, box.hx), nz = clamp(lz, -box.hz, box.hz);
      const ox = lx - nx, oz = lz - nz;
      const d = Math.hypot(ox, oz);
      if (d > radius) continue;
      let px, pz;
      if (d > 1e-4) { px = nx + (ox / d) * radius; pz = nz + (oz / d) * radius; }
      else {
        const gapX = box.hx - Math.abs(lx), gapZ = box.hz - Math.abs(lz);
        if (gapX < gapZ) { px = (lx >= 0 ? 1 : -1) * (box.hx + radius); pz = lz; }
        else { px = lx; pz = (lz >= 0 ? 1 : -1) * (box.hz + radius); }
      }
      const c2 = Math.cos(o.rotation.y), s2 = Math.sin(o.rotation.y);
      const nxw = o.position.x + px * c2 - pz * s2;
      const nzw = o.position.z + px * s2 + pz * c2;
      // سقف للدفعة: أكتر من ٣ متر في فريم واحد = خطأ حساب مش تصادم
      if (Math.hypot(nxw - obj.position.x, nzw - obj.position.z) > 3) continue;
      obj.position.x = nxw;
      obj.position.z = nzw;
    }
  }

  // هل فيه حاجز بين نقطتين؟ (خط نظر العدو)
  // ارتفاع أعلى نقطة في الحاجز (المنصة بترجع سطحها، مش السور)
  propTopOf(o) {
    if (o.userData._top != null) return o.userData._top;
    let top;
    if (o.userData.walk && o.userData.walk.top) top = o.userData.walk.top;
    else { const b = new THREE.Box3().setFromObject(o); top = Math.max(.2, b.max.y - o.position.y); }
    o.userData._top = top;
    return top;
  }

  losBlocked(ax, az, bx, bz, fat, ay, by) {
    const dx = bx - ax, dz = bz - az, len2 = dx * dx + dz * dz;
    if (len2 < .01) return false;
    const h0 = ay == null ? 0 : ay, h1 = by == null ? 0 : by;
    for (const o of this.props || []) {
      if (!o.userData.blocks) continue;
      const r = this.propRadius(o) * (fat == null ? .85 : fat);
      const t = ((o.position.x - ax) * dx + (o.position.z - az) * dz) / len2;
      if (t < .08 || t > .96) continue;
      const px = ax + dx * t, pz = az + dz * t;
      if (Math.hypot(o.position.x - px, o.position.z - pz) >= r) continue;
      // الحاجز بيمنع بس لو خط النظر بيعدّي من تحته
      const lineY = h0 + (h1 - h0) * t;
      if (lineY < this.propTopOf(o) - .04) return true;
    }
    return false;
  }

  // نقطة جوّه مبنى/حاجز؟ (اختبار تصادم حقيقي على صندوق الحاجز المستدير)
  insideProp(x, z, pad) {
    for (const o of this.props || []) {
      if (!o.userData.blocks) continue;
      const box = this.propBox(o);
      const dx = x - o.position.x, dz = z - o.position.z;
      const c = Math.cos(-o.rotation.y), sn = Math.sin(-o.rotation.y);
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      if (Math.abs(lx) <= box.hx + pad && Math.abs(lz) <= box.hz + pad) return true;
    }
    return false;
  }

  // شبكة عُقد تلقائية من الهندسة: نقط كل ١.٥م، بلا نقط جوّه الحواجز، مربوطة لو الخط سليم
  buildNav() {
    const size = (this.cfg.env && this.cfg.env.size) || 60;
    const step = 1.5, half = size * .55;
    const N = [], idx = new Map();
    const key = (x, z) => x.toFixed(2) + ',' + z.toFixed(2);
    for (let x = -half; x <= half + 1e-6; x += step) {
      for (let z = -half; z <= half + 1e-6; z += step) {
        const px = Math.round(x * 100) / 100, pz = Math.round(z * 100) / 100;
        if (this.insideProp(px, pz, .55)) continue;
        idx.set(key(px, pz), N.length);
        N.push({ x: px, z: pz });
      }
    }
    const adj = N.map(() => []);
    const dirs = [[step, 0], [-step, 0], [0, step], [0, -step], [step, step], [step, -step], [-step, step], [-step, -step]];
    for (let i = 0; i < N.length; i++) {
      for (const [dx, dz] of dirs) {
        const j = idx.get(key(Math.round((N[i].x + dx) * 100) / 100, Math.round((N[i].z + dz) * 100) / 100));
        if (j === undefined) continue;
        if (this.insideProp((N[i].x + N[j].x) / 2, (N[i].z + N[j].z) / 2, .45)) continue;
        adj[i].push(j);
      }
    }
    // فحص اتصال: نسي�� أكبر مكوّن بس، وأي نقطة معزولة تتشال
    const comp = new Array(N.length).fill(-1);
    let best = -1, bestSize = 0, cid = 0;
    for (let i = 0; i < N.length; i++) {
      if (comp[i] !== -1) continue;
      const q = [i]; comp[i] = cid; let n = 0;
      while (q.length) {
        const c = q.pop(); n++;
        for (const k of adj[c]) if (comp[k] === -1) { comp[k] = cid; q.push(k); }
      }
      if (n > bestSize) { bestSize = n; best = cid; }
      cid++;
    }
    const keep = [];
    const remap = new Map();
    for (let i = 0; i < N.length; i++) if (comp[i] === best) { remap.set(i, keep.length); keep.push(N[i]); }
    const adj2 = keep.map(() => []);
    for (let i = 0; i < N.length; i++) {
      if (comp[i] !== best) continue;
      for (const k of adj[i]) {
        if (comp[k] !== best) continue;
        adj2[remap.get(i)].push(remap.get(k));
      }
    }
    this.nav = { N: keep, adj: adj2 };
    this.navStats = { total: N.length, kept: keep.length, isolated: N.length - keep.length };
    if (keep.length < 8) {
      // شبكة احتياطية: مفيش حواجز خالص — اللعبة تشتغل بدل ما تقف
      const N2 = [], adj3 = [];
      for (let x = -half; x <= half + 1e-6; x += step) {
        for (let z = -half; z <= half + 1e-6; z += step) {
          N2.push({ x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
          adj3.push([]);
        }
      }
      const side = Math.round((half * 2) / step) + 1;
      for (let i = 0; i < N2.length; i++) {
        const gx = i % side, gz = Math.floor(i / side);
        if (gx + 1 < side) { adj3[i].push(i + 1); adj3[i + 1].push(i); }
        if (gz + 1 < side) { adj3[i].push(i + side); adj3[i + side].push(i); }
      }
      this.nav = { N: N2, adj: adj3 };
      this.navStats = { total: N2.length, kept: N2.length, isolated: 0, fallback: true };
      console.warn('nav fallback (no obstacles): kept=' + keep.length);
      return this.navStats;
    }
    return this.navStats;
  }

  nearestNode(x, z) {
    const { N } = this.nav;
    let bi = 0, bd = 1e9;
    for (let i = 0; i < N.length; i++) {
      const d = (N[i].x - x) * (N[i].x - x) + (N[i].z - z) * (N[i].z - z);
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  }

  // A* على الشبكة — المسار كامل مرة واحدة، مش قرار كل فريم
  findPath(fromX, fromZ, toX, toZ) {
    if (!this.nav) return null;
    const { N, adj } = this.nav;
    const start = this.nearestNode(fromX, fromZ), goal = this.nearestNode(toX, toZ);
    if (start === goal) return [N[goal]];
    const g = new Float32Array(N.length).fill(Infinity);
    const f = new Float32Array(N.length).fill(Infinity);
    const prev = new Int32Array(N.length).fill(-1);
    const open = [start];
    const inOpen = new Uint8Array(N.length);
    const closed = new Uint8Array(N.length);
    const h = i => Math.hypot(N[i].x - N[goal].x, N[i].z - N[goal].z);
    g[start] = 0; f[start] = h(start); inOpen[start] = 1;
    let guard = 0;
    while (open.length && guard++ < 20000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const c = open.splice(bi, 1)[0];
      inOpen[c] = 0;
      if (c === goal) break;
      closed[c] = 1;
      for (const n of adj[c]) {
        if (closed[n]) continue;
        const t = g[c] + Math.hypot(N[n].x - N[c].x, N[n].z - N[c].z);
        if (t < g[n]) {
          g[n] = t; f[n] = t + h(n); prev[n] = c;
          if (!inOpen[n]) { open.push(n); inOpen[n] = 1; }
        }
      }
    }
    if (prev[goal] === -1 && goal !== start) return null;
    const path = [];
    let cur = goal;
    while (cur !== -1 && cur !== start) { path.unshift(N[cur]); cur = prev[cur]; }
    return path;
  }

  syncEnemyProps(e) {
    try {
    // العلامة الحمرا والسلاح بيتحركوا مع عظام الجسم
      const ud = e.root && e.root.userData;
      // الجثة مش محتاجة علامة حمرا ولا سلاح — بنخفيهم أول ما العدو يموت
      if (e.dead) { if (ud) { if (ud.band) ud.band.visible = false; if (ud.gun) ud.gun.visible = false; } return; }
      if (ud && ud.band && ud.bandBone) {
        ud.bandBone.getWorldPosition(this._tmpV || (this._tmpV = new THREE.Vector3()));
        ud.bandBone.getWorldQuaternion(this._tmpQ || (this._tmpQ = new THREE.Quaternion()));
        e.root.getWorldQuaternion(this._tmpQ2 || (this._tmpQ2 = new THREE.Quaternion()));
        const local = e.root.worldToLocal(this._tmpV.clone());
        local.y -= .07;
        ud.band.position.copy(local);
        ud.band.quaternion.identity();
      }
      if (ud && ud.gun && ud.gunBone) {
        ud.gunBone.getWorldPosition(this._tmpV || (this._tmpV = new THREE.Vector3()));
        ud.gunBone.getWorldQuaternion(this._tmpQ || (this._tmpQ = new THREE.Quaternion()));
        e.root.getWorldQuaternion(this._tmpQ2 || (this._tmpQ2 = new THREE.Quaternion()));
        let handPos;
        if (ud.upBone) {
          const upP = ud.upBone.getWorldPosition(new THREE.Vector3());
          const armP = this._tmpV.clone();
          const dirv = armP.clone().sub(upP).normalize().multiplyScalar(ud.gunLen);
          handPos = armP.clone().add(dirv);
        } else {
          const dirv = new THREE.Vector3(0, -1, 0).applyQuaternion(this._tmpQ).multiplyScalar(ud.gunLen);
          handPos = this._tmpV.clone().add(dirv);
        }
        handPos.y -= .18; // ننزّل البندقية تحت الشريط الأحمر مش فوقه
        ud.gun.position.copy(e.root.worldToLocal(handPos));
        // الماسورة بتتوجه ناحية اللاعب في المستوى الأفقي — مش مع اتجاه عظمة ولا اتجاه الموديل
        const pl = this.player.position;
        const dirW = new THREE.Vector3(pl.x - handPos.x, 0, pl.z - handPos.z);
        if (dirW.lengthSq() < 1e-6) dirW.set(0, 0, 1); else dirW.normalize();
        // نلفّ الماسورة ٣٥ درجة بره الجسم عشان تبان في المنظر الجانبي مش من قدام
        const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), .16);
        dirW.applyQuaternion(yaw).normalize();
        const dirL = dirW.applyQuaternion(this._tmpQ2.clone().invert());
        ud.gun.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dirL);
      }
    } catch (err) {}
  }

  updateEnemies(dt, t) {
    const p = this.player.position;
    // الأعداء بيتحركوا جوه نفس حدود اللاعب (size*.5). قبل كده كانوا بيوصلوا لحد size-2
    // واللاعب مسقوف عند size*.55، فآخر عدو في الموجة يبقى بره متناول اللاعب والموجة عمرها ما تخلص.
    const lim = (this.cfg.env && this.cfg.env.size ? this.cfg.env.size : 70) * .5;
    // مزامنة العلامة والسلاح قبل أي حاجة — حتى في فترة الهدوء متبقاش عند رجلين العدو
    for (const e of this.enemies) this.syncEnemyProps(e);
    // أول ٧ ثواني: الأعداء واقفين مكانهم — اللاعب يتعلم التحكم قبل ما يتضرب
    if (this.calm > 0) return;
    for (const e of this.enemies) {
      this.syncEnemyProps(e);
      if (e.dead) {
        if (e.root.parent) {
          e.root.rotation.z = 0;
          // كليب الموت هو اللي بيرقد الجسم؛ لو الموديل ملوش كليب موت نلفّه بإيدينا
          if (!(e.acts && e.acts.Death)) e.root.rotation.x = Math.min(1.35, (e.root.rotation.x || 0) + dt * 3);
          if (e.mixer) e.mixer.update(dt);
          e.fade = (e.fade || 1) - dt * .25; // الجثة تفضل مرمية شوية قبل ما تختفي
          e.root.traverse(o => { if (o.isMesh && !(o.userData && o.userData.enemyRef)) { o.material && (o.material.transparent = true); o.material && (o.material.opacity = Math.max(0, e.fade)); } });
          if (e.fade <= 0) { this.scene.remove(e.root); }
        }
        continue;
      }
      const ex = e.root.position.x, ez = e.root.position.z;
      const dx = p.x - ex, dz = p.z - ez;
      const d = Math.hypot(dx, dz) || .001;
      const dirX = dx / d, dirZ = dz / d;

      // ===== المخلوق: مستخبى / بيطارد / بيهجم =====
      if (e.stalker) {
        if (!e.baseSpeed) { e.baseSpeed = e.speed; e.baseRate = e.rate; e.baseProjRate = e.projRate; }
        const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
        const look = fwdX * (-dirX) + fwdZ * (-dirZ); // موجب = اللاعب بيبص ناحية المخلوق
        const close = d < 3.4;
        const hiding = look > .55 && !close;
        e._hiding = hiding;
        // مستخبى: بيقف مكانه ومش بيهجم. بعيد عن نظر اللاعب: بيزحف بسرعة. قريب: بيهجم.
        e.speed = hiding ? 0 : e.baseSpeed * (close ? 1.35 : 1.15);
        e.rate = hiding ? 999 : e.baseRate;
        e.projRate = hiding ? 999 : e.baseProjRate;
      }

      // الدرع بيتفتح لما يقرب أو بعد ٩ ثواني
      if (e.shieldUp) {
        e.shieldT += dt;
        if (d < 6 || e.shieldT > 9) { e.shieldUp = false; if (e.shieldMesh) e.shieldMesh.visible = false; }
      }

      // استشعار: العدو بيصحى لما اللاعب يقرب أو لما يتضرب
      if (e.hurtT > 0) e.hurtT -= dt;
      if (!e.aggro && (d < e.sight || e.hurtT > 0 || this.waveTotal > 0)) {
        e.aggro = true;
        if (d < 26) this.sfx.growl();
      }
      if (!e.aggro) {
        e.root.rotation.x += (0 - e.root.rotation.x) * Math.min(1, dt * 6);
        e.root.rotation.z = 0;
        // دورية: يمشي لهدف عشوائي قريب وهو مش شايف اللاعب
        if (!e.patrol) { e.patrol = new THREE.Vector3(ex + rnd(-9, 9), 0, ez + rnd(-9, 9)); e.patrolT = rnd(4, 8); }
        e.patrolT -= dt;
        const pdx = e.patrol.x - ex, pdz = e.patrol.z - ez, pd = Math.hypot(pdx, pdz);
        if (pd < 1.2 || e.patrolT <= 0) { e.patrol = null; e.patrolT = 0; }
        else {
          const sp = e.speed * .38 * dt;
          e.root.position.x += (pdx / pd) * sp;
          e.root.position.z += (pdz / pd) * sp;
          this.pushOutOfProps(e.root, e.radius);
          const face = Math.atan2(pdx, pdz) + Math.PI;
          let fd = face - e.root.rotation.y;
          while (fd > Math.PI) fd -= Math.PI * 2;
          while (fd < -Math.PI) fd += Math.PI * 2;
          e.root.rotation.y += fd * Math.min(1, dt * 5);
        }
        if (e.mixer) { this.enemyAct(e, 'Walk'); e.mixer.update(dt * .7); }
        if (e.floating && !e.root.userData.grounded) e.root.position.y = (e.type === 'dragon' ? 1.4 : .9) + Math.sin(t * 1.7 + e.strafe) * .16;
        continue;
      }

      const blocked = this.losBlocked(ex, ez, p.x, p.z, null, (e.root.position.y || 0) + 1.2, p.y + 1.2);
      const keep = e.keep || e.range * .9;
      let mx = 0, mz = 0;
      let navTarget = null;
      if (blocked) {
        // مفيش خط نظر: يمشي على عُقد الممرات لحد ما يشوف اللاعب
        e.navT = (e.navT || 0) - dt;
        const pMoved = e.navP ? Math.hypot(p.x - e.navP.x, p.z - e.navP.z) : 99;
        if (!e.navPath || e.navT <= 0 || pMoved > 2.5) {
          e.navPath = this.findPath(ex, ez, p.x, p.z) || [];
          e.navP = { x: p.x, z: p.z };
          e.navT = 1.2;
        }
        while (e.navPath && e.navPath.length) {
          const n = e.navPath[0];
          if (Math.hypot(n.x - ex, n.z - ez) < 1.0) { e.navPath.shift(); continue; }
          navTarget = n; break;
        }
        if (navTarget) {
          const sx = navTarget.x - ex, sz = navTarget.z - ez, sd = Math.hypot(sx, sz) || 1;
          mx = sx / sd; mz = sz / sd;
        } else {
          mx = -dirZ * e.strafe + dirX * .55;
          mz = dirX * e.strafe + dirZ * .55;
        }
      } else {
        e.navPath = null;
      }
      if (!blocked && d > keep) {
        mx = dirX; mz = dirZ;
      } else if (d < keep * .7) {
        mx = -dirX * .8; mz = -dirZ * .8;
      }
      // دوران حوالين اللاعب وهو قريب (مش بيقف مكانه)
      if (d < e.range * 2.4) { mx += -dirZ * e.strafe * .9; mz += dirX * e.strafe * .9; }
      e.strafeT -= dt;
      if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rnd(1.2, 3.2); }

      // تفادي الحواجز: لو خطوة قدامه داخلة في حاجز، يميل بعيد عنه
      // (بيتخطى لو ماشي على شبكة المسارات — الشبكة أصلًا متأمّنة ضد الحواجز)
      const look = 1.4 + e.radius;
      const ax2 = ex + mx * look, az2 = ez + mz * look;
      for (const o of (navTarget ? [] : (this.props || []))) {
        if (!o.userData.blocks || o.userData.walk) continue;
        const rr = this.propRadius(o) + e.radius + .35;
        const ox = ax2 - o.position.x, oz = az2 - o.position.z;
        const od = Math.hypot(ox, oz);
        if (od < rr) {
          const w = (rr - od) / rr;
          mx += (ox / (od || 1)) * 1.8 * w;
          mz += (oz / (od || 1)) * 1.8 * w;
        }
      }

      // لو العدو اتزنق في ركنة وهو بيروح للاعب: يلف حوالين الحيط
      const want = e.speed * dt;
      if (e.aggro && !navTarget && (e.lastMoved || 0) < want * .45) {
        e.stuckT = (e.stuckT || 0) + dt;
        if (e.stuckT > .35) {
          if (!e.detour || (e.detourT || 0) <= 0) {
            e.detour = { x: -dirZ * e.strafe, z: dirX * e.strafe };
            e.detourT = rnd(.9, 1.7);
          }
          e.detourT -= dt;
          mx = e.detour.x; mz = e.detour.z;
        }
      } else {
        e.stuckT = Math.max(0, (e.stuckT || 0) - dt * 2);
      }

      // الشبح: بيقف فجأة، يختفي، ويظهر أقرب — حركة مش ميكانيكية
      if (e.type === 'ghost') {
        e.gT = (e.gT || 0) - dt;
        if (e.gT <= 0) {
          if (!e.gPhase) { e.gPhase = 'glide'; e.gT = rnd(1.4, 2.6); }
          else if (e.gPhase === 'glide') { e.gPhase = 'halt'; e.gT = rnd(.8, 1.8); }
          else if (e.gPhase === 'halt') {
            if (Math.random() < .5) { e.gPhase = 'blink'; e.gT = .45; }
            else { e.gPhase = 'glide'; e.gT = rnd(1.2, 2.4); }
          } else {
            e.gPhase = 'glide'; e.gT = rnd(1.4, 2.6);
            const dxp = p.x - e.root.position.x, dzp = p.z - e.root.position.z;
            const dd = Math.hypot(dxp, dzp) || 1;
            const step = Math.min(4.5, dd - 1.8);
            if (step > .6) {
              e.root.position.x += (dxp / dd) * step;
              e.root.position.z += (dzp / dd) * step;
              this.pushOutOfProps(e.root, e.radius);
            }
          }
        }
        // الأنيميشن لازم يشتغل حتى وهو واقف أو مختفي — وإلا بيقف T-pose
        if (e.mixer) {
          const nm = e.gPhase === 'glide' ? 'Walk' : 'Idle';
          if (e.acts[nm]) { this.enemyAct(e, nm); e.mixer.update(dt * (e.gPhase === 'glide' ? 1 : .6)); }
        }
        const targetOp = e.gPhase === 'blink' ? 0 : .78;
        e.root.traverse(o => {
          if (!o.isMesh || !o.material || !o.material.userData || !o.material.userData.ghost) return;
          o.material.opacity += (targetOp - o.material.opacity) * Math.min(1, dt * 9);
        });
      }

      // العدو ما يدخلش جوه اللاعب — مسافة دنيا حواليه
      {
        const dxp = e.root.position.x - p.x, dzp = e.root.position.z - p.z;
        const ddp = Math.hypot(dxp, dzp);
        const minP = Math.min(1.7, Math.max(e.radius || .4, Math.min(1, e.root.userData.foot || 0)) + .75);
        if (ddp < minP) {
          // لو العدو على اللاعب بالظبط، القسمة على مسافة قرّبت من الصفر كانت بتقذفه
          // لمئات الأمتار (ده سبب «العدو واقف على ٤٠ متر ومش بيتحرك»)
          let ux, uz;
          if (ddp < .01) { const a = Math.random() * Math.PI * 2; ux = Math.cos(a); uz = Math.sin(a); }
          else { ux = dxp / ddp; uz = dzp / ddp; }
          e.root.position.x = p.x + ux * minP;
          e.root.position.z = p.z + uz * minP;
        }
      }

      // تباعد: كل عدو يقف لوحده، مفيش تكتّل فوق بعض
      for (const o of this.enemies) {
        if (o === e || o.dead || !o.root) continue;
        const dxo = e.root.position.x - o.root.position.x;
        const dzo = e.root.position.z - o.root.position.z;
        const dd = Math.hypot(dxo, dzo);
        const minD = (e.radius || .4) + (o.radius || .4) + .7;
        if (dd > 1e-4 && dd < minD) {
          const push = (minD - dd) * .5;
          e.root.position.x += (dxo / dd) * push;
          e.root.position.z += (dzo / dd) * push;
        }
      }

      // اللاعب فوق منصة والعدو تحت: يتجه لمدخل المنحدر بدل ما يلف تحت
      const pg = this.groundHeightAt(p.x, p.z);
      if (pg > 1.2 && (e.gy || 0) < pg - .3 && !e.floating) {
        const rp = this.rampPoint(p.x, p.z);
        if (rp) {
          // على المنحدر؟ كمّل لفوق. على الأرض؟ روح لمدخل المنحدر الأول
          const onRamp = (e.gy || 0) > .3;
          const gx = onRamp ? rp.tx : rp.bx, gz = onRamp ? rp.tz : rp.bz;
          const ddx = gx - e.root.position.x, ddz = gz - e.root.position.z;
          const dd2 = Math.hypot(ddx, ddz);
          if (dd2 > .15) { mx = ddx / dd2; mz = ddz / dd2; }
          else if (!onRamp) {
            const dtx = rp.tx - e.root.position.x, dtz = rp.tz - e.root.position.z, dtp = Math.hypot(dtx, dtz) || 1;
            mx = dtx / dtp; mz = dtz / dtp;
          }
        }
      }

      if (this._dbgE === e) this._dbgMove = { mx: +mx.toFixed(2), mz: +mz.toFixed(2), pg: +pg.toFixed(2), gy: +(e.gy || 0).toFixed(2), d: +d.toFixed(2), blocked };
      // بعيد عن اللاعب؟ امشي عليه مباشرة. كان بيحصل إن عدو يفضل واقف على ٤٠ متر
      // (المسار بيزحلقه بره أو العوائق بتمنعه) فالموجة عمرها ما تخلص.
      if (d > 26 && !e.dead) {
        const tdx = p.x - e.root.position.x, tdz = p.z - e.root.position.z;
        const tdd = Math.hypot(tdx, tdz) || 1;
        mx = tdx / tdd; mz = tdz / tdd;
      }
      const ml = Math.hypot(mx, mz);
      e.moving = ml > .08;
      if (e.moving) {
        mx /= ml; mz /= ml;
        const sp = e.speed * dt * (blocked ? 1.35 : 1) * (e.type === 'ghost' && e.gPhase && e.gPhase !== 'glide' ? 0 : 1);
        const px0 = e.root.position.x, pz0 = e.root.position.z;
        const ngx = px0 + mx * sp, ngz = pz0 + mz * sp;
        // العدو على منصة مينزلش من الحافة — يقف فوق ويضرب من علو
        const hNow = this.groundHeightAt(px0, pz0);
        const nxt = this.groundHeightAt(ngx, ngz);
        // على المنحدر: ممنوع ينزل منه بالجنب (كان بيترمى بره ويفضل يترجّع)
        const edge = hNow > .25 && nxt < hNow - (hNow > 2.2 ? .8 : .45);
        // خطوة أكبر من ١.٥ متر في فريم واحد = قيمة مجنونة مش حركة (شوفنا أعداء بيتقذفوا لمئات الأمتار)
        if (!edge && Math.hypot(ngx - px0, ngz - pz0) <= 1.5) { e.root.position.x = ngx; e.root.position.z = ngz; }
        this.pushOutOfProps(e.root, e.radius);
        e.root.position.x = clamp(e.root.position.x, -lim, lim);
        e.root.position.z = clamp(e.root.position.z, -lim, lim);
        // سقف صارم للمسافة من اللاعب: مفيش عدو يبعد أكتر من ٤٠ متر، مهما حصل في المسار.
        // قبل كده أعداء كانوا بيزحلقوا لأركان الخريطة ويقفوا بره متناول اللاعب فالموجة عمرها ما تخلص.
        {
          const pdx = e.root.position.x - p.x, pdz = e.root.position.z - p.z;
          const pdd = Math.hypot(pdx, pdz);
          if (pdd > 40) {
            e.root.position.x = p.x + (pdx / pdd) * 40;
            e.root.position.z = p.z + (pdz / pdd) * 40;
          }
          const eb = this.playBounds();
          e.root.position.x = clamp(e.root.position.x, eb.minX, eb.maxX);
          e.root.position.z = clamp(e.root.position.z, eb.minZ, eb.maxZ);
        }
        // كشف الزنق الحقيقي: نقيس الحركة كل ١.٥ ثانية، مش كل فريم (الاهتزاز بيخدع الفريم)
        {
          e.stuckCheck = (e.stuckCheck || 0) + dt;
          if (e.stuckCheck > 1.5) {
            const moved = Math.hypot(e.root.position.x - (e.chkX === undefined ? 1e9 : e.chkX), e.root.position.z - (e.chkZ === undefined ? 1e9 : e.chkZ));
            if (moved < 1.2 && e.aggro && d > 6) {
              const tdx = p.x - e.root.position.x, tdz = p.z - e.root.position.z, td = Math.hypot(tdx, tdz) || 1;
              e.root.position.x += (tdx / td) * 3;
              e.root.position.z += (tdz / td) * 3;
            }
            e.chkX = e.root.position.x; e.chkZ = e.root.position.z; e.stuckCheck = 0;
          }
        }
        e.lastMoved = Math.hypot(e.root.position.x - px0, e.root.position.z - pz0);
        // لو اتزنق تمامًا (مش بيتحرك ولا سنتيمتر) — يبطل المسار ويجرب الاتجاه المباشر
        if (e.lastMoved < .012 && e.aggro && d > keep * 1.1) {
          e.stuckT = (e.stuckT || 0) + dt;
          if (e.stuckT > 1.4) {
            e.stuckT = 0;
            e.navPath = null;
            e.navT = 0;
            e.root.position.x += dirX * .8;
            e.root.position.z += dirZ * .8;
          }
        }
        const face = Math.atan2(mx, mz) + Math.PI;
        let fd = face - e.root.rotation.y;
        while (fd > Math.PI) fd -= Math.PI * 2;
        while (fd < -Math.PI) fd += Math.PI * 2;
        e.root.rotation.y += fd * Math.min(1, dt * 8);
      } else {
        const face = Math.atan2(dx, dz) + Math.PI;
        let fd = face - e.root.rotation.y;
        while (fd > Math.PI) fd -= Math.PI * 2;
        while (fd < -Math.PI) fd += Math.PI * 2;
        e.root.rotation.y += fd * Math.min(1, dt * 6);
      }

      // أرضية المنصات للأعداء
      e.gy = this.groundHeightAt(e.root.position.x, e.root.position.z);
      if (!e.floating && e.wind <= 0) e.root.position.y += (e.gy - e.root.position.y) * Math.min(1, dt * 8);
      // الشبح بيطفو ويتمرجح — مخلوق مش تمثال
      if (e.type === 'ghost') {
        e.root.position.y = (e.gy || 0) + .22 + Math.sin(t * 2.2 + e.strafe) * .12;
        e.root.rotation.z = Math.sin(t * 1.7 + e.strafe) * .06;
      }

      // هجوم بتلويح (فرصة للاعب يشوف الضربة جاية)
      e.cool -= dt;
      if (e.wind > 0) {
        e.wind -= dt;
        if (e.tell) {
          if (e.pending === 'ranged') {
            e.tell.visible = true;
            const k = 1 + Math.sin((1 - Math.max(0, e.wind) / .7) * Math.PI * 3) * .45;
            e.tell.scale.setScalar(k);
            e.tell.material.opacity = .45 + .45 * Math.abs(Math.sin(t * 18));
          } else e.tell.visible = false;
        }
        e.root.position.y = (e.gy || 0) + Math.sin((1 - Math.max(0, e.wind) / .45) * Math.PI) * .16;
        if (e.wind <= 0) {
          e.root.position.y = e.gy || 0;
          if (e.tell) e.tell.visible = false;
          if (e.pending === 'ranged') {
            this.fireProj(e);
            e.cool = e.projRate;
          } else {
            if (d <= e.range + .45 && !this.losBlocked(e.root.position.x, e.root.position.z, p.x, p.z, null, e.root.position.y + 1.2, p.y + 1.2)) {
              // الشبح: الضربة تقيلة وهو لاصق، وبتخف كل ما يبعد
              if (e.type === 'ghost') {
                const hit = d < 1.0 ? e.dmg : (d < 2.2 ? e.dmg * .3 : 0);
                if (hit > 0) this.damagePlayer(hit);
              } else {
                this.damagePlayer(e.dmg);
              }
              // كليب الهجوم لو الموديل فيه واحد — الجسم بيرجع للمطاردة بعده
              if (e.mixer && e.acts.Attack && !e.dead) {
                this.enemyAct(e, 'Attack');
                e.hitActT = Math.max(e.hitActT || 0, Math.min(1.1, (e.acts.Attack._clip ? e.acts.Attack._clip.duration : .6) * .9));
              }
            }
            e.cool = e.rate;
          }
          e.pending = null;
        }
      } else if (e.cool <= 0 && !blocked) {
        if (d <= e.range) { e.wind = .3; e.pending = 'melee'; if (e.growlT <= 0) { this.sfx.growl(); e.growlT = 2.6; } }
        else if (e.proj && d <= e.projRange) { e.wind = .7; e.pending = 'ranged'; }
      }
      // الزعيم: لما ينزل نص صحته بيغضب — أسرع وبيضرب أسرع (مرحلة تانية مش صحة أكتر)
      if (e.boss && !e.phase2 && e.hp > 0 && e.hp <= e.maxHp * .5) {
        e.phase2 = true;
        e.speed *= 1.4; e.rate *= .65; e.projRate *= .65; e.dmg *= 1.25;
        try {
          e.root.scale.multiplyScalar(1.12);
          // علامة بصرية للغضب: لمعة حمرا على جسم الزعيم + هالة فوقه
          e.root.traverse(o => {
            if (!o.isMesh) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              if (!m || !m.emissive) continue;
              m.emissive = new THREE.Color('#7a1508');
              m.emissiveIntensity = .85;
            }
          });
          if (e.tell) { e.tell.visible = true; e.tell.material.color = new THREE.Color('#ff3b1f'); e.tell.position.y = 2.0; }
          this.sfx.growl();
        } catch (err) { }
      }
      e.growlT -= dt;

      if (e.floating && !e.root.userData.grounded && e.wind <= 0) e.root.position.y = (e.type === 'dragon' ? 1.4 : .9) + Math.sin(t * 1.7 + e.strafe) * .16;
      // العدو لازم يفضل عمودي على الأرض: ميل بسيط جداً في المشي فقط
      const lean = e.moving ? .06 : 0;
      e.root.rotation.x += (lean - e.root.rotation.x) * Math.min(1, dt * 6);
      e.root.rotation.z = 0;
      if (e.mixer) {
        if (e.hitActT > 0) e.hitActT -= dt;
        if (!e.dead && !(e.hitActT > 0)) {
          const hasRun = e.acts.Run || e.acts.run, hasIdle = e.acts.Idle || e.acts.idle;
          if (e.moving) this.enemyAct(e, hasRun ? 'Run' : 'Walk');
          else this.enemyAct(e, hasIdle ? 'Idle' : 'Walk');
        }
        e.mixer.update(dt);
      }
      if (e.root.userData.wings) animateCreature(e.root, t, e.moving);
      // إبعاد الأعداء عن بعض
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        const ox = e.root.position.x - o.root.position.x, oz = e.root.position.z - o.root.position.z;
        const od = Math.hypot(ox, oz);
        if (od < 1.2 && od > .001) {
          e.root.position.x += (ox / od) * dt * 1.6;
          e.root.position.z += (oz / od) * dt * 1.6;
        }
      }
    }
  }

  fireProj(e) {
    if (e.mixer && e.acts.Attack && !e.dead) {
      this.enemyAct(e, 'Attack');
      e.hitActT = Math.max(e.hitActT || 0, Math.min(1.1, (e.acts.Attack._clip ? e.acts.Attack._clip.duration : .6) * .9));
    }
    const p = this.player.position;
    const kind = e.proj;
    const color = kind === 'fire' ? '#ff7a1a' : kind === 'rock' ? '#8d6e4f' : kind === 'grenade' ? '#3b3b3b' : '#ffe9a8';
    const size = kind === 'fire' ? .32 : kind === 'rock' ? .3 : kind === 'grenade' ? .16 : .1;
    const m = new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: kind === 'bullet' ? 1.6 : 2.4, roughness: .45 }));
    const from = e.root.position.clone().setY(e.floating ? 1.3 : 1.35);
    m.position.copy(from);
    this.scene.add(m);
    if (kind === 'fire') m.add(new THREE.PointLight('#ff7a1a', 3.2, 9));
    const chest = p.y + (this.crouch ? .55 : 1.05);
    const dir = new THREE.Vector3(p.x, chest, p.z).sub(from).normalize();
    dir.x += rnd(-.045, .045); dir.z += rnd(-.045, .045); dir.normalize();
    if (kind === 'grenade') { dir.y = .62; dir.normalize(); }
    this.projs.push({ mesh: m, dir, speed: e.projSpeed, dmg: e.projDmg, life: 5, kind, grav: kind === 'grenade' ? 15 : 0 });
    this.sfx.burst(kind === 'fire' ? .3 : .08, kind === 'fire' ? .14 : .1,
      kind === 'fire' ? 900 : 2200, 1.2, 'bandpass', kind === 'fire' ? 300 : 800);
  }

  updateProjs(dt) {
    const p = this.player.position;
    for (let i = this.projs.length - 1; i >= 0; i--) {
      const pr = this.projs[i];
      pr.life -= dt;
      if (pr.grav) pr.dir.y -= pr.grav * dt;
      pr.mesh.position.addScaledVector(pr.dir, pr.speed * dt);
      const pos = pr.mesh.position;
      let dead = pr.life <= 0 || pos.y < .02;
      if (!dead) {
        for (const o of this.props || []) {
          if (!o.userData.blocks) continue;
          if (Math.hypot(pos.x - o.position.x, pos.z - o.position.z) < this.propRadius(o) * .9 && pos.y < 3.2) {
            dead = true; this.spark(pos.clone()); this.sfx.impact(); break;
          }
        }
      }
      if (!dead && Math.hypot(pos.x - p.x, pos.z - p.z) < 1.0 && pos.y > p.y + .1 && pos.y < p.y + (this.crouch ? 1.45 : 2.4)) {
        this.damagePlayer(pr.dmg);
        this.spark(pos.clone());
        dead = true;
      }
      if (dead) {
        if (pr.kind === 'grenade') {
          const gd = Math.hypot(pos.x - p.x, pos.z - p.z);
          const fl = new THREE.PointLight('#ff8a2a', 5, 8, 2);
          fl.position.copy(pos); this.scene.add(fl);
          setTimeout(() => this.scene.remove(fl), 160);
          for (let k = 0; k < 8; k++) this.spark(pos.clone().add(new THREE.Vector3(rnd(-.5, .5), rnd(0, .6), rnd(-.5, .5))));
          this.sfx.burst(.3, .18, 400, 1.2, 'lowpass', 180);
          if (gd < 3.6) this.damagePlayer(pr.dmg * (1 - gd / 3.6));
        }
        this.scene.remove(pr.mesh);
        pr.mesh.geometry && pr.mesh.geometry.dispose();
        pr.mesh.material && pr.mesh.material.dispose();
        this.projs.splice(i, 1);
      }
    }
  }

  tryFire(t) {
    const w = this.weapon;
    if (this.reloading) return;
    if (t - (this.lastShot || 0) < w.rate) return;
    this.lastShot = t;
    if (w.melee) { this.melee(); return; }
    if (this.state.ammo <= 0) { this.reload(); return; }
    this.state.ammo--;
    this.sfx.shot(this.weapon === WEAPONS.shotgun ? 'shotgun' : this.weapon === WEAPONS.rifle ? 'rifle' : 'pistol');
    this.el.flash.style.opacity = .25;
    setTimeout(() => { if (this.el) this.el.flash.style.opacity = 0; }, 60);

    const origin = this.camera.position.clone();
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const d2 = dir.clone();
      if (w.spread) {
        d2.x += rnd(-w.spread, w.spread);
        d2.y += rnd(-w.spread, w.spread);
        d2.z += rnd(-w.spread, w.spread);
        d2.normalize();
      }
      const ray = new THREE.Raycaster(origin, d2, .1, w.range);
      ray.camera = this.camera;
      const targets = this.enemies.filter(e => !e.dead).map(e => e.root);
      const hits = ray.intersectObjects(targets, true);
      const pHits = ray.intersectObjects(this.solidProps(), true);
      let end = origin.clone().add(d2.clone().multiplyScalar(w.range));
      let hit = null;
      let blockedByProp = false;
      if (pHits.length && (!hits.length || pHits[0].distance < hits[0].distance)) {
        blockedByProp = true;
        end = pHits[0].point.clone();
        this.sfx.impact();
        this.spark(end);
      }
      if (!blockedByProp && hits.length) {
        end = hits[0].point.clone();
        let o = hits[0].object, ref = null;
        while (o && !ref) { ref = o.userData && o.userData.enemyRef; o = o.parent; }
        hit = ref || null;
      }
      if (!hit && !blockedByProp) {
        // مساعدة تصويب: أقرب عدو جوه زاوية صغيرة من اتجاه الطلقة
        let best = null, bestDot = Math.cos(THREE.MathUtils.degToRad(this.touchMode ? 9 : 5));
        for (const en of this.enemies) {
          if (en.dead) continue;
          const to = en.root.position.clone().setY(1).sub(origin);
          const dist = to.length();
          if (dist > w.range) continue;
          const dot = to.normalize().dot(d2);
          if (dot > bestDot) { bestDot = dot; best = en; }
        }
        if (best) { hit = best; end = best.root.position.clone().setY(1); }
      }
      if (hit) this.hitEnemy(hit, w.dmg, end);
      this.addTracer(origin.clone(), end);
    }
    if (this.state.ammo === 0) this.reload();
  }

  melee() {
    this.sfx.burst(.12, .12, 900, 1.4, 'bandpass'); this.sfx.tone(220, .12, 'sawtooth', .08, -80);
    const p = this.player.position;
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    for (const e of this.enemies) {
      if (e.dead) continue;
      const to = e.root.position.clone().sub(p);
      const d = to.length();
      if (d < this.weapon.range && to.normalize().dot(f) > .45) this.hitEnemy(e, this.weapon.dmg);
    }
  }

  cycleWeapon() {
    if (!this.weaponList || this.weaponList.length < 2) return;
    let i = this.weaponList.indexOf(this.weaponKey);
    i = (i + 1) % this.weaponList.length;
    this.weaponKey = this.weaponList[i];
    this.weapon = WEAPONS[this.weaponKey];
    this.state.ammo = this.weapon.ammo;
    this.reloading = false;
    this.reloadT = 0;
    if (this.el.weap) this.el.weap.textContent = this.weapon.name;
    this.setWeaponMesh(this.weaponKey);
    this.sfx.impact();
  }

  setWeaponMesh(type) {
    const old = this.gunMesh;
    if (!old || !old.parent) return;
    const parent = old.parent;
    const g = buildWeaponMesh(type || 'pistol');
    g.position.copy(old.position);
    g.rotation.copy(old.rotation);
    g.scale.copy(old.scale);
    parent.remove(old);
    parent.add(g);
    this.gunMesh = g;
  }

  // علامة إصابة في نص الشاشة — الرامي يعرف إن الرصاصة وصلت (مهم في نوع إطلاق النار)
  showHit(kill) {
    const h = this.el && this.el.hit;
    if (!h) return;
    h.className = 'g-hit on' + (kill ? ' kill' : '');
    clearTimeout(this._ht);
    this._ht = setTimeout(() => { h.className = 'g-hit'; }, kill ? 220 : 120);
  }

  hitEnemy(e, dmg, point) {
    // الدرع بيحمي من قدام بس: الرجلين واللف حوله بيخلوه يتأذى كامل
    if (e.shieldUp) {
      let blocked = true;
      if (point && e.root) {
        const ly = point.y - e.root.position.y;
        if (ly < .75) blocked = false;                      // ضربة في الرجلين
        else {
          const toShooter = this.player.position.clone().sub(e.root.position);
          const fwd = new THREE.Vector3(-Math.sin(e.root.rotation.y), 0, -Math.cos(e.root.rotation.y));
          if (toShooter.lengthSq() > .001 && toShooter.normalize().dot(fwd) < .5) blocked = false;  // من الجنب/ورا
        }
      }
      if (blocked) {
        dmg *= .22;
        e.shieldHp = (e.shieldHp == null ? 240 : e.shieldHp) - (dmg / .22);
        if (e.shieldHp <= 0) { e.shieldUp = false; if (e.shieldMesh) e.shieldMesh.visible = false; }
      }
    }
    e.hp -= dmg;
    e.hurtT = 4;
    // رد فعل الضرب: كليب HitRecieve لو الموديل عنده
    if (e.hp > 0 && e.mixer && e.acts.HitRecieve) { this.enemyAct(e, 'HitRecieve'); e.hitActT = .32; }
    if (!e.aggro) e.aggro = true;
    this.sfx.hit();
    this.showHit(e.hp <= 0);
    const flash = e.root;
    flash.traverse(o => {
      if (!o.isMesh || !o.material || !o.material.emissive) return;
      const base = (o.material.userData && o.material.userData.baseEmissive != null) ? o.material.userData.baseEmissive : 0;
      o.material.emissiveIntensity = 1.6;
      setTimeout(() => { if (o.material) o.material.emissiveIntensity = base; }, 90);
    });
    this.hitMark = .12;
    if (e.hp <= 0) {
      e.dead = true;
      e.speed = 0;
      // فرصة إن العدو يسقط علبة صحة مكانه
      try {
        if (Math.random() < .25 && e.root) this.spawnHealthPack(e.root.position.x, e.root.position.z, 110);
      } catch (er) { }
      this.state.kills++;
      this.waveKills = (this.waveKills || 0) + 1;
      this.state.score += 100 + (e.maxHp || 100);
      this.sfx.die();
      // كليب الموت لو موجود، ويقف مكانه
      if (e.mixer && e.acts.Death) {
        try {
          for (const a of Object.values(e.acts)) { if (a && a !== e.acts.Death) { try { a.stop(); } catch (er) {} } }
          const d = e.acts.Death;
          d.reset();
          d.setLoop(THREE.LoopOnce, 1);
          d.clampWhenFinished = true;
          d.fadeIn(.12).play();
          e.curAct = d;
          // الجسم بيرقد على الأرض: بعد ما الوضعية تستقر ننزّله/نرفعه لأرضية البلاط بالظبط
          setTimeout(() => {
            try {
              if (!e.root || !e.root.parent) return;
              e.root.updateWorldMatrix(true, true);
              let low = 1e9; const vv = new THREE.Vector3();
              e.root.traverse(o => { if (o.isBone) { o.getWorldPosition(vv); low = Math.min(low, vv.y); } });
              if (isFinite(low) && low < 1e8) e.root.position.y -= (low - 0.03);
            } catch (er) {}
          }, 1300);
        } catch (err) {}
      }
      if (this.objective === 'kill_all' && this.enemies.every(x => x.dead)) {
        if (this.waveTotal && this.wave < this.waveTotal) this.nextWave();
        else this.finish(true);
      }
    }
  }

  spark(pos) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(.06, 6, 6),
      new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: .95 }));
    m.position.copy(pos);
    this.scene.add(m);
    this.tracers.push({ line: m, life: .12, spark: true });
  }

  addTracer(a, b) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .9 }));
    this.scene.add(line);
    this.tracers.push({ line, life: .09 });
  }

  updateTracers(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.spark) t.line.scale.setScalar(1 + (0.12 - t.life) * 14);
      t.line.material.opacity = Math.max(0, t.life / (t.spark ? .12 : .09));
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry && t.line.geometry.dispose();
        t.line.material && t.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  updateBullets() { }

  damagePlayer(dmg) {
    if (this.state.phase !== 'playing') return;
    const now = performance.now() / 1000;
    if (now - (this.lastHurt || 0) < .75) return;
    this.lastHurt = now;
    this.state.health -= dmg;
    this.sfx.hurt();
    if (this.el) {
      this.el.flash.style.background = 'radial-gradient(circle, rgba(180,20,20,.55), rgba(120,0,0,.15))';
      this.el.flash.style.opacity = .55;
      setTimeout(() => { if (this.el) { this.el.flash.style.opacity = 0; this.el.flash.style.background = 'radial-gradient(circle, rgba(255,240,200,.5), rgba(255,220,120,.1))'; } }, 130);
    }
    if (this.state.health <= 0) { this.state.health = 0; this.finish(false); }
  }

  updateHud(dt) {
    const s = this.state;
    // مؤشر اتجاه آخر عدو: لو العدو بعيد، سهم بيوريك فين — بدل ما تلف في خريطة فاضية
    if (this.el && this.el.foe && this.player && this.enemies) {
      let best = null, bd = 1e9;
      for (const e of this.enemies) {
        if (e.dead || !e.root) continue;
        const d = e.root.position.distanceTo(this.player.position);
        if (d < bd) { bd = d; best = e; }
      }
      const show = !!best && s.phase === 'playing' && bd > 26;
      this.el.foe.hidden = !show;
      if (show) {
        const p = this.player.position, t = best.root.position;
        const bearing = Math.atan2(-(t.x - p.x), -(t.z - p.z));
        let rel = bearing - this.yaw;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        this.el.foeArrow.style.transform = 'rotate(' + (-rel * 180 / Math.PI).toFixed(0) + 'deg)';
        this.el.foeTxt.textContent = Math.round(bd) + ' م';
      }
    }
    if (s.phase === 'playing') s.elapsed = (s.elapsed || 0) + dt;
    if (this.timeLimit > 0) {
      if (this.objective === 'survive') {
        s.time = Math.max(0, s.time - dt);
        if (s.time <= 0) this.finish(true);
      } else {
        s.time = Math.max(0, s.time - dt);
        if (s.time <= 0) this.finish(false);
      }
    }
    const hp = Math.max(0, Math.round(s.health));
    this.el.healthBar.style.width = (hp / this.maxHealth * 100) + '%';
    this.el.healthTxt.textContent = hp;
    this.el.ammo.textContent = this.weapon.melee ? this.weapon.name : `${s.ammo} / ${this.weapon.ammo}`;
    if (this.el.score) this.el.score.textContent = `النقط: ${Math.round(s.score)} · أفضل نتيجة: ${Math.round(Math.max(this.best, s.score))}`;
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
    this.el.timer.textContent = this.timeLimit > 0 ? `⏱ ${mm}:${String(ss).padStart(2, '0')}` : '';
    let txt = '';
    if (this.objective === 'kill_all') {
      const alive = this.enemies.filter(e => !e.dead).length;
      txt = `قتلت: ${s.kills} · في الموجة دي: ${this.waveKills || 0} · باقي: ${alive}`;
      if (this.waveTotal) txt += `\nالموجة ${this.wave} من ${this.waveTotal}`;
    }
    else if (this.objective === 'survive') txt = `اصمد: ${Math.ceil(s.time)} ث`;
    else if (this.objective === 'collect') txt = `الصناديق: ${this.pickups.filter(p => p.got).length} من ${this.pickups.length}`;
    else txt = 'اوصل للدائرة الخضراء';
    this.el.obj.textContent = txt;
    this.hitMark = Math.max(0, (this.hitMark || 0) - dt);
    const cross = this.hud.querySelector('.g-cross');
    cross.style.borderColor = this.hitMark > 0 ? '#ff5252' : 'rgba(255,255,255,.75)';
  }

  finish(win) {
    if (this.state.phase !== 'playing') return;
    // جثث الأعداء اللي بتفضل واقفة بعد الموت بتقرا كعدو حي في شاشة الفوز —
    // اللاعب شاف الزعيم واقف وراه في «كسبت». بنخفيها بسرعة بلا ما نلمس خامات مشتركة.
    if (win) {
      try {
        for (const e of (this.enemies || [])) {
          if (!e.dead || !e.root) continue;
          const root = e.root, t0 = performance.now(), s0 = root.scale.x || 1;
          const shrink = () => {
            const k = Math.min(1, (performance.now() - t0) / 700);
            const sc = s0 * (1 - k);
            root.scale.setScalar(Math.max(0.0001, sc));
            if (k < 1) requestAnimationFrame(shrink); else root.visible = false;
          };
          requestAnimationFrame(shrink);
        }
      } catch (err) { }
    }
    this.state.phase = win ? 'won' : 'lost';
    this.firing = false;
    if (this.el && this.el.foe) this.el.foe.hidden = true;
    if (this.hud) this.hud.classList.add('g-wait');
    if (document.pointerLockElement) document.exitPointerLock();
    win ? this.sfx.win() : this.sfx.lose();
    const box = document.createElement('div');
    box.className = 'g-end ' + (win ? 'win' : 'lose');
    const sc = this.state.score;
    if (sc > this.best) { this.best = sc; try { localStorage.setItem(this._bestKey || 'almlah_best_score', String(sc)); } catch (e) { } }
    const bestLine = sc >= this.best ? 'أعلى نتيجة جديدة!' : `أعلى نتيجة: ${arNum(Math.round(this.best))}`;
    const secs = Math.max(1, Math.round(this.state.elapsed || 0));
    const timeLine = `الزمن: ${arNum(secs)} ثانية`;
    const winHead = this.waveTotal ? 'كسبت' : 'نجحت';
    let winBody;
    if (this.waveTotal) winBody = `خلصت الموجات الـ${arNum(this.waveTotal)}.`;
    else if (this.objective === 'collect') winBody = `جمعت ${arNum(this.pickups ? this.pickups.length : 3)} حاجات وفتحت باب الضريح.`;
    else if (this.objective === 'survive') winBody = 'صمدت لآخر الوقت.';
    else if (this.objective === 'reach') winBody = 'وصلت للمخرج.';
    else winBody = 'خلصت المهمة كلها.';
    // لوح ورا النص بس — المشهد مايتغمّقش كله
    box.innerHTML = `<div class="g-end-card"><h2>${win ? winHead : 'خسرت'}</h2>
      <p>${win ? winBody : 'الأعداء لحقوك. حاول تاني.'}</p>
      <p class="score">${win ? timeLine + ' · ' : ''}النقط: ${arNum(Math.round(sc))}</p>
      <p class="score best-line">${bestLine}</p>
      <div class="row"><button class="again" type="button">العب تاني</button><button class="exit" type="button">خروج</button></div></div>`;
    this.host.appendChild(box);
    box.querySelector('.again').onclick = () => { this.hooks.onRestart && this.hooks.onRestart(); };
    box.querySelector('.exit').onclick = () => { this.hooks.onExit && this.hooks.onExit(); };
    this.hooks.onEnd && this.hooks.onEnd(win);
  }

  dispose() {
    this.disposed = true;
    try { this.sfx.stopAmbience(); } catch (e) { }
    cancelAnimationFrame(this.raf);
    if (document.pointerLockElement) document.exitPointerLock();
    removeEventListener('keydown', this._kd);
    removeEventListener('keyup', this._ku);
    removeEventListener('mousemove', this._mm);
    if (this.ro) this.ro.disconnect();
    this.scene && this.scene.traverse(o => {
      if (o.isMesh) { o.geometry && o.geometry.dispose(); }
    });
    this.renderer && this.renderer.dispose();
    this.host.innerHTML = '';
  }
}
