// الشخصيات والكائنات: مجسم جندي حقيقي بأنيميشن + كائنات (شبح/وحش/تنين/زومبي).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as skeletonClone, retargetClip } from 'three/addons/utils/SkeletonUtils.js';
import { buildGhost, buildMonster, buildDragon } from './game/models.js';

export const SOLDIER_URL = new URL('../assets/soldier.glb', import.meta.url).href;

let cache = null;
export function loadSoldier() {
  if (!cache) {
    cache = new Promise((res, rej) => {
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; rej(new Error('تحميل الشخصية أخد وقت طويل')); } }, 18000);
      new GLTFLoader().load(SOLDIER_URL,
        g => { if (done) return; done = true; clearTimeout(to); res(g); },
        undefined,
        e => { if (done) return; done = true; clearTimeout(to); rej(e); });
    });
    cache.catch(() => { cache = null; });
  }
  return cache;
}

const TINTS = { soldier: null, zombie: '#5f7d4a' };

export async function makeCharacter(type = 'soldier') {
  if (type === 'ghost') return { obj: buildGhost(), kind: 'ghost' };
  if (type === 'monster') return { obj: buildMonster(1), kind: 'monster' };
  if (type === 'dragon') return { obj: buildDragon(1), kind: 'dragon' };

  const g = await loadSoldier();
  const obj = skeletonClone(g.scene);
  const tint = TINTS[type];
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (tint) {
      o.material = o.material.clone();
      o.material.color = new THREE.Color(tint);
      o.material.roughness = .95;
    }
  });
  obj.scale.setScalar(.92);
  const mixer = new THREE.AnimationMixer(obj);
  const acts = {};
  for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
  const first = Object.keys(acts)[0];
  const play = name => {
    const a = acts[name] || acts[first];
    if (!a) return null;
    if (a === current) return a;
    if (current) current.fadeOut(.2);
    a.reset().fadeIn(.2).play();
    current = a;
    return a;
  };
  let current = null;
  play('Idle');
  return { obj, kind: type, mixer, acts, play, clips: g.animations };
}

// يخلي الشخصية تمشي في دايرة حوالين نقطة (حياة في المشهد).
export function makeWalker(item, { radius = 6, speed = 1.2, phase = 0, cx = 0, cz = 0 } = {}) {
  item.walk = { radius, speed, angle: phase, cx, cz };
  if (item.anim && item.anim.play) item.anim.play('Walk');
  item.obj.position.x = cx + Math.cos(phase) * radius;
  item.obj.position.z = cz + Math.sin(phase) * radius;
  item.obj.rotation.y = -phase - Math.PI / 2;
}

export function updateWalker(item, dt) {
  const w = item.walk;
  if (!w) return;
  w.angle += (w.speed * dt) / Math.max(.5, w.radius);
  item.obj.position.x = w.cx + Math.cos(w.angle) * w.radius;
  item.obj.position.z = w.cz + Math.sin(w.angle) * w.radius;
  item.obj.rotation.y = -w.angle - Math.PI / 2;
}


// شخص بلدي بسيط (جلابية + عمامة) للمشاهد الطبيعية — مش جندي مدرّع.
export function makeVillager({ robe = '#f2ece0', head = '#ffffff', accent = '#8a5a2b', skin = '#c8956a' } = {}) {
  const g = new THREE.Group();
  const M = (c, r = .9) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const robeM = M(robe), headM = M(head, .95), accM = M(accent, .8), skinM = M(skin, .75), footM = M('#4a3b2a', .9);
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };

  // الجلابية
  add(new THREE.CylinderGeometry(.19, .33, 1.06, 14), robeM, 0, .78, 0);
  const shoulders = add(new THREE.SphereGeometry(.2, 12, 10), robeM, 0, 1.3, 0);
  shoulders.scale.set(1, .62, .78);
  // رقبة + راس
  add(new THREE.CylinderGeometry(.055, .06, .1, 8), skinM, 0, 1.44, 0);
  add(new THREE.SphereGeometry(.115, 14, 12), skinM, 0, 1.57, 0);
  // عمامة
  const turban = add(new THREE.CylinderGeometry(.135, .145, .13, 14), headM, 0, 1.66, 0);
  turban.scale.set(1, 1, 1);
  add(new THREE.SphereGeometry(.115, 12, 10), headM, 0, 1.71, 0).scale.set(1, .62, 1);
  add(new THREE.BoxGeometry(.1, .22, .02), headM, 0, 1.58, -.1); // طرف العمامة
  // وش بسيط
  add(new THREE.SphereGeometry(.02, 8, 6), M('#2b2118'), -.04, 1.59, .105);
  add(new THREE.SphereGeometry(.02, 8, 6), M('#2b2118'), .04, 1.59, .105);
  // ذراعين بمفصل عند الكتف
  const arm = side => {
    const pivot = new THREE.Group(); pivot.position.set(side * .2, 1.32, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .34, 3, 8), robeM);
    upper.position.y = -.2; upper.castShadow = true; pivot.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(.045, 8, 8), skinM);
    hand.position.y = -.42; pivot.add(hand);
    g.add(pivot); return pivot;
  };
  const armL = arm(-1), armR = arm(1);
  // رجلين
  const leg = side => {
    const pivot = new THREE.Group(); pivot.position.set(side * .1, .42, 0);
    const l = new THREE.Mesh(new THREE.CapsuleGeometry(.055, .3, 3, 8), robeM);
    l.position.y = -.2; l.castShadow = true; pivot.add(l);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(.1, .06, .19), footM);
    foot.position.set(0, -.4, .04); foot.castShadow = true; pivot.add(foot);
    g.add(pivot); return pivot;
  };
  const legL = leg(-1), legR = leg(1);
  // حزام
  add(new THREE.CylinderGeometry(.225, .235, .07, 14), accM, 0, 1.02, 0);

  g.userData.tick = (t) => {
    const sp = 4.6, a = Math.sin(t * sp);
    legL.rotation.x = a * .5; legR.rotation.x = -a * .5;
    armL.rotation.x = -a * .42; armR.rotation.x = a * .42;
    g.position.y = Math.abs(Math.sin(t * sp)) * .03;
  };
  g.userData.isPerson = true;
  return g;
}


// إنسان واقعي لابس (three.js: Michelle / Soldier) + أنيميشن Mixamo حقيقي
export const PERSON_URL = new URL('../assets/people/michelle.glb', import.meta.url).href;
const MODELS = {
  michelle: PERSON_URL,
  soldier: new URL('../assets/people/soldier.glb', import.meta.url).href,
  civil: new URL('../assets/people/cesiumman.glb', import.meta.url).href
};
const CLIP_SRC = new URL('../assets/people/soldier.glb', import.meta.url).href;
const CASUAL_URLS = {
  m: new URL('../assets/people/casual_m.glb', import.meta.url).href,
  w: new URL('../assets/people/casual_w.glb', import.meta.url).href
};
const ANIMS_URL = new URL('../assets/people/anims.json', import.meta.url).href;
let _anims = null;
function loadAnims() {
  if (!_anims) { _anims = fetch(ANIMS_URL).then(r => r.json()); _anims.catch(() => { _anims = null; }); }
  return _anims;
}

const loadGLB = url => new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('تحميل الموديل أخد وقت طويل')), 30000);
  new GLTFLoader().load(url, g => { clearTimeout(to); res(g); }, undefined, e => { clearTimeout(to); rej(e); });
});

const _models = new Map();
function getModel(kind) {
  if (!_models.has(kind)) {
    const pr = Promise.all([loadGLB(MODELS[kind] || MODELS.michelle), loadGLB(CLIP_SRC)]).then(([g, s]) => ({ g, s }));
    pr.catch(() => _models.delete(kind));
    _models.set(kind, pr);
  }
  return _models.get(kind);
}
export function loadPeople() { return getModel('michelle'); }

// نشيل حركة الجذر (position) عشان الشخص يفضل في مكانه ومي driftingش
const inPlace = c => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter(t => !/\.(position|scale)$/.test(t.name)));
// راجل بلبس مدني (CesiumMan) بأنيميشن مشي بتاعه — من غير إعادة استهداف
async function makeCivil({ tint = null } = {}) {
  const g = await loadGLB(MODELS.civil);
  const obj = skeletonClone(g.scene);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    o.material = o.material.clone();
    o.material.roughness = .85; o.material.metalness = 0;
    if (tint) o.material.color = new THREE.Color(tint);
  });
  const bb = new THREE.Box3().setFromObject(obj), hh = Math.max(.001, bb.max.y - bb.min.y);
  const k = 1.72 / hh;
  obj.scale.setScalar(k);
  const clip = g.animations && g.animations[0];
  if (!clip) throw new Error('مفيش أنيميشن على الموديل المدني');
  const mixer = new THREE.AnimationMixer(obj);
  const walk = mixer.clipAction(new THREE.AnimationClip('Walk', clip.duration, clip.tracks.filter(t => /\.quaternion$/.test(t.name))));
  walk.play();
  walk.play();
  mixer.update(0.05);
  fitPerson(obj);
  const acts = { Walk: walk, walk, Idle: walk, idle: walk };
  const play = () => walk;
  obj.userData.isPerson = true;
  obj.userData.animMode = 'civil';
  return { obj, kind: 'person', mixer, acts, play, mode: 'civil', clips: ['Walk'] };
}


// مشية إجرائية على عظام Quaternius: تحريك الورك/الركبة/الكتف حوالين محور الجسم الجانبي
// (المحور بيتحسب لكل عظمة في إطارها هي، عشان يشتغل مهما كان اتجاه الريج)
function makeGait(obj) {
  const bones = {};
  obj.traverse(o => { if (o.isBone) bones[o.name] = o; });
  const B = (...n) => { for (const x of n) if (bones[x]) return bones[x]; return null; };
  const rig = {
    hips: B('Hips', 'pelvis'),
    legL: B('UpperLegL', 'thigh_l'), legR: B('UpperLegR', 'thigh_r'),
    kneeL: B('LowerLegL', 'calf_l'), kneeR: B('LowerLegR', 'calf_r'),
    footL: B('FootL', 'foot_l'), footR: B('FootR', 'foot_r'),
    armL: B('UpperArmL', 'upperarm_l'), armR: B('UpperArmR', 'upperarm_r'),
    elbowL: B('LowerArmL', 'lowerarm_l'), elbowR: B('LowerArmR', 'lowerarm_r'),
    spine: B('Chest', 'spine_03'), head: B('Head')
  };
  obj.updateMatrixWorld(true);
  const objQ = new THREE.Quaternion(); obj.getWorldQuaternion(objQ);
  const rightW = new THREE.Vector3(1, 0, 0).applyQuaternion(objQ).normalize();
  const fwdW = new THREE.Vector3(0, 0, 1).applyQuaternion(objQ).normalize();
  const rest = {}, axis = {}, axisF = {}, hipsY = {};
  const wq = new THREE.Quaternion();
  for (const k in rig) {
    const b = rig[k]; if (!b) continue;
    rest[k] = b.quaternion.clone();
    b.getWorldQuaternion(wq);
    const iq = wq.clone().invert();
    axis[k] = rightW.clone().applyQuaternion(iq).normalize();
    axisF[k] = fwdW.clone().applyQuaternion(iq).normalize();
    if (k === 'hips') hipsY[k] = b.position.y;
  }
  let t = 0, speed = 0;
  const q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
  const set = (k, ang) => { const b = rig[k]; if (!b || !axis[k]) return; q.setFromAxisAngle(axis[k], ang); b.quaternion.copy(rest[k]).multiply(q); };
  // الذراع: تنزيل حوالين محور الأمام + مرجحة حوالين محور الجانب
  const setArm = (k, droop, swing) => {
    const b = rig[k]; if (!b || !axisF[k]) return;
    q.setFromAxisAngle(axisF[k], droop);
    q2.setFromAxisAngle(axis[k], swing);
    b.quaternion.copy(rest[k]).multiply(q).multiply(q2);
  };
  return {
    setSpeed(v) { speed = v ? 1 : 0; },
    play(name) { speed = /walk|run/i.test(name) ? 1 : 0; return { name }; },
    update(dt) {
      const moving = speed > 0;
      const rate = moving ? 3.1 : 0.55;
      t += dt * rate;
      const a = Math.sin(t), c = Math.cos(t);
      const amp = moving ? .5 : .035;
      set('legL', a * amp);
      set('legR', -a * amp);
      set('kneeL', Math.max(0, -c) * amp * 1.15);
      set('kneeR', Math.max(0, c) * amp * 1.15);
      set('footL', -Math.max(0, -a) * amp * .35);
      set('footR', -Math.max(0, a) * amp * .35);
      const droop = 1.24;
      setArm('armL', -droop, -a * amp * .62);
      setArm('armR', droop, a * amp * .62);
      set('elbowL', Math.max(0, a) * (moving ? .34 : .1));
      set('elbowR', Math.max(0, -a) * (moving ? .34 : .1));
      set('spine', (moving ? .04 : 0) + Math.sin(t * 2) * (moving ? .015 : .006));
      if (rig.hips) {
        rig.hips.position.y = hipsY.hips + (moving ? Math.abs(c) * .028 : (Math.sin(t) * .5 + .5) * .008);
        set('hips', (moving ? Math.sin(t * 2) * .03 : 0));
      }
    }
  };
}

// إنسان بلبس مدني عادي (Quaternius Modular Men/Women, CC0) + أنيميشن Quaternius UAL2
// (المشي/الوقوف اتحوّلوا لمسارات على نفس الريج وبنفس أسماء العظام)
async function makeCasual({ tint = null, sex = 'm' } = {}) {
  const [g, anims] = await Promise.all([loadGLB(CASUAL_URLS[sex] || CASUAL_URLS.m), loadAnims()]);
  const obj = skeletonClone(g.scene);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const out = ms.map(m => {
      const c = m.clone(); c.roughness = .92; c.metalness = 0;
      if (tint) c.color = new THREE.Color(tint);
      return c;
    });
    o.material = Array.isArray(o.material) ? out : out[0];
  });
  obj.updateMatrixWorld(true);
  const b0 = measureBody(obj);
  const h0 = Math.max(.5, b0.max.y - b0.min.y);
  if (Math.abs(h0 - 1.74) > .06) { obj.scale.multiplyScalar(1.74 / h0); obj.updateMatrixWorld(true); }

  const gait = makeGait(obj);
  gait.setSpeed(0);
  fitPerson(obj);
  obj.userData.isPerson = true;
  obj.userData.animMode = 'gait';
  return { obj, kind: 'person', mixer: { update: dt => gait.update(dt) }, acts: {}, play: gait.play, mode: 'gait', clips: ['Walk', 'Idle'] };
}
const ALIAS_W = { walk: 'Walk', walking: 'Walk', run: 'Walk', idle: 'Idle', stand: 'Idle' };

// قياس الجسم الحقيقي بعد السكيننج (صندوق الإحاطة العادي بيطلع غلط على الموديلات دي)
function measureBody(obj) {
  const box = new THREE.Box3(), v = new THREE.Vector3();
  obj.updateMatrixWorld(true);
  let found = false;
  obj.traverse(o => {
    if (!o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position) return;
    const pos = o.geometry.attributes.position;
    const step = Math.max(1, Math.floor(pos.count / 600));
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i);
      try { o.applyBoneTransform(i, v); } catch (e) { }
      o.localToWorld(v);
      box.expandByPoint(v);
      found = true;
    }
  });
  if (!found) box.setFromObject(obj);
  return box;
}
function fitPerson(obj, lift = 0.02) {
  obj.updateMatrixWorld(true);
  const b = measureBody(obj);
  obj.position.y += lift - b.min.y;
  obj.updateMatrixWorld(true);
  const b2 = measureBody(obj);
  const c = b2.getCenter(new THREE.Vector3());
  const sz = b2.getSize(new THREE.Vector3());
  obj.userData.box = { c: c.clone().sub(obj.position), h: Math.max(.8, sz.y), w: sz.x, d: sz.z };
  return obj.userData.box;
}

const skinned = root => { let m = null; root.traverse(o => { if (!m && o.isSkinnedMesh) m = o; }); return m; };

// هل الأنيميشن بيحرّك العظام فعلاً؟ (مش T-pose)
function moves(mixer, act) {
  act.reset().play();
  mixer.update(0.001);
  const b = [];
  act.getMixer()._root.traverse(o => { if (o.isBone) b.push(o); });
  const before = b.slice(0, 6).map(x => x.quaternion.clone());
  mixer.update(0.4);
  let moved = 0;
  b.slice(0, 6).forEach((x, i) => { if (before[i] && before[i].angleTo(x.quaternion) > 0.02) moved++; });
  act.stop();
  return moved >= 2;
}

export async function makePerson({ tint = null, kind = 'm' } = {}) {
  if (kind === 'm' || kind === 'w' || kind === 'casual' || kind === 'civil') return makeCasual({ tint, sex: kind === 'w' ? 'w' : 'm' });
  const { g, s } = await getModel(kind);
  const obj = skeletonClone(g.scene);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    o.material = o.material.clone();
    o.material.roughness = .85; o.material.metalness = 0;
    if (tint) o.material.color = new THREE.Color(tint);
  });
  const bb = new THREE.Box3().setFromObject(obj), hh = Math.max(.001, bb.max.y - bb.min.y);
  const k = 1.72 / hh;
  obj.scale.setScalar(k);
  obj.position.y = -bb.min.y * k;

  const tsk = skinned(obj), ssk = skinned(s.scene);
  const acts = {};
  let mixer = null, mode = 'none';
  if (tsk && ssk) {
    // ١) إعادة استهداف حقيقية من ريج Soldier لريج الشخص
    const names = {};
    const have = new Set(ssk.skeleton.bones.map(b => b.name));
    for (const b of tsk.skeleton.bones) if (have.has(b.name)) names[b.name] = b.name;
    const rt = {};
    try {
      const m2 = new THREE.AnimationMixer(tsk);
      for (const c of s.animations) {
        const clip = retargetClip(tsk, ssk, c, { names, hip: 'mixamorigHips', fps: 24, useFirstFramePosition: false });
        rt[c.name] = m2.clipAction(inPlace(clip));
      }
      if (moves(m2, rt.Walk || rt.Idle)) { mixer = m2; Object.assign(acts, rt); mode = 'retarget'; }
    } catch (e) { mode = 'retarget-failed'; }
    // ٢) لو فشل: ربط مباشر (نفس ريج Mixamo بالظبط)
    if (!mixer) {
      const m3 = new THREE.AnimationMixer(obj);
      const direct = {};
      for (const c of s.animations) direct[c.name] = m3.clipAction(inPlace(c));
      if (moves(m3, direct.Walk || direct.Idle)) { mixer = m3; Object.assign(acts, direct); mode = 'direct'; }
    }
  }
  if (!mixer) throw new Error('الأنيميشن مش بيشتغل على الموديل');

  const ALIAS = { walk: 'Walk', Walk: 'Walk', walking: 'Walk', run: 'Run', Run: 'Run', idle: 'Idle', Idle: 'Idle' };
  let current = null;
  const play = name => {
    const a = acts[name] || acts[ALIAS[name]] || acts.Idle;
    if (!a) return null;
    if (a === current) return a;
    if (current) current.fadeOut(.25);
    a.reset().fadeIn(.25).play();
    current = a;
    return a;
  };
  play('Idle');
  mixer.update(0.05);
  fitPerson(obj);
  try {
    const b = obj.userData.box;
    if (b && (b.h > 2.6 || b.h < 1.2)) {
      const k = 1.72 / b.h;
      obj.scale.multiplyScalar(k);
      obj.position.y = 0;
      fitPerson(obj);
    }
  } catch (e) {}
  obj.userData.isPerson = true;
  obj.userData.animMode = mode;
  return { obj, kind: 'person', mixer, acts, play, mode, clips: Object.keys(acts) };
}

// ---------- شخصيات واقعية (Ready Player Me) + أنيميشن مسجّل + وش (مورف) ----------
const RPM_URLS = {
  m: new URL('../assets/people/rm.glb', import.meta.url).href,
  f: new URL('../assets/people/rf.glb', import.meta.url).href
};
const CLIPS_URL = new URL('../assets/people/clips_all.glb', import.meta.url).href;
const SOLDIER_CLIPS_URL = new URL('../assets/people/soldier.glb', import.meta.url).href;
const XBOT_URL = new URL('../assets/people/xbot.glb', import.meta.url).href;
let _rpmG = {}, _clipLib = null, _clipSrcOf = null, _rtCache = null;
const _srcRestCache = new WeakMap();

const stripPrefix = clip => {
  const c = clip.clone();
  c.tracks = c.tracks.map(t => {
    const nt = t.clone();
    nt.name = t.name.replace(/^mixamorig[:_]?/, '');
    return nt;
  });
  return c;
};

function rpmLoader() {
  const L = new GLTFLoader();
  try { L.setMeshoptDecoder(MeshoptDecoder); } catch (e) { }
  return L;
}

async function loadClipLibrary() {
  if (_clipLib) return _clipLib;
  const L = rpmLoader();
  const out = {}, srcOf = {};
  const add = gltf => {
    const sk = skinned(gltf.scene);
    if (!sk) return;
    for (const c of gltf.animations) {
      const k = c.name.toLowerCase();
      if (out[k]) continue;
      out[k] = c;
      srcOf[k] = sk;
    }
  };
  // Xbot الأول: أنيميشن ميكسامو كامل الجسم (إيد ورجل) — بعدها Soldier — بعدها clips_all
  try { add(await L.loadAsync(XBOT_URL)); } catch (e) { }
  try { add(await L.loadAsync(SOLDIER_CLIPS_URL)); } catch (e) { }
  try { add(await L.loadAsync(CLIPS_URL)); } catch (e) { }
  _clipLib = out;
  _clipSrcOf = srcOf;
  return out;
}

// خَبز إعادة استهداف بالفرق المحلي عن وضع الراحة (أدق من retargetClip لما محاور العظام تختلف)
function bakeRetarget(tsk, srcSkinned, clip, fps = 24) {
  const byName = new Map();
  for (const b of srcSkinned.skeleton.bones) byName.set(b.name, b);
  const pairs = [];
  for (const tb of tsk.skeleton.bones) {
    let sb = null;
    for (const c of [tb.name, 'mixamorig' + tb.name, 'mixamorig:' + tb.name, 'mixamorig_' + tb.name]) { sb = byName.get(c); if (sb) break; }
    if (sb) pairs.push([tb, sb]);
  }
  if (pairs.length < 10) throw new Error('مفيش عظام متطابقة كفاية');

  // أوضاع الراحة: دوران كل عظمة في العالم عند الراحة (للريجين)
  const WQ = new THREE.Quaternion();
  const restWorld = (bone) => bone.getWorldQuaternion(new THREE.Quaternion());
  srcSkinned.updateMatrixWorld(true);
  // وضع راحة المصدر يتخزن مرة واحدة (أول خَبز) قبل أي أنيميشن
  if (!_srcRestCache.has(srcSkinned)) {
    const m = new Map();
    for (const b of srcSkinned.skeleton.bones) m.set(b.name, { q: b.getWorldQuaternion(new THREE.Quaternion()), p: b.position.clone() });
    _srcRestCache.set(srcSkinned, m);
  }
  const srcRest = _srcRestCache.get(srcSkinned);
  const srcRestW = pairs.map(([, sb]) => srcRest.get(sb.name).q.clone());
  const tgtRestW = pairs.map(([tb]) => restWorld(tb));
  const tgtRestParentW = pairs.map(([tb]) => tb.parent ? restWorld(tb.parent) : new THREE.Quaternion());
  const tgtRestLocal = pairs.map(([tb]) => tb.quaternion.clone());
  const hipK = pairs.findIndex(([tb]) => /Hips$/i.test(tb.name));
  const srcHipRest = hipK >= 0 ? srcRest.get(pairs[hipK][1].name).p.clone() : null;
  const tgtHipRest = hipK >= 0 ? pairs[hipK][0].position.clone() : null;

  const mixer = new THREE.AnimationMixer(srcSkinned);
  const act = mixer.clipAction(clip);
  act.reset().play();
  const frames = Math.max(2, Math.round(clip.duration * fps));
  const times = [], rot = pairs.map(() => []), hip = [];
  const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), qC = new THREE.Quaternion(), dv = new THREE.Vector3();
  for (let i = 0; i <= frames; i++) {
    const t = (i / frames) * clip.duration;
    mixer.setTime(t);
    srcSkinned.updateMatrixWorld(true);
    times.push(t);
    for (let k = 0; k < pairs.length; k++) {
      const sb = pairs[k][1];
      // فرق الدوران في فضاء العالم: delta = srcRestW⁻¹ * srcWorld
      qA.copy(srcRestW[k]).invert().multiply(sb.getWorldQuaternion(qB));
      // الدوران المطلوب في العالم للعظمة الهدف
      qC.copy(tgtRestW[k]).multiply(qA);
      // تحويله لمحلي باستخدام دوران الأب في الراحة
      const local = tgtRestParentW[k].clone().invert().multiply(qC);
      rot[k].push(local.x, local.y, local.z, local.w);
    }
    if (hipK >= 0) {
      dv.copy(pairs[hipK][1].position).sub(srcHipRest);
      hip.push(tgtHipRest.x, tgtHipRest.y + dv.y * 0.9, tgtHipRest.z);
    }
  }
  act.stop();
  const tracks = [];
  pairs.forEach(([tb], k) => tracks.push(new THREE.QuaternionKeyframeTrack(tb.name + '.quaternion', times, rot[k])));
  if (hipK >= 0) tracks.push(new THREE.VectorKeyframeTrack(pairs[hipK][0].name + '.position', times, hip));
  return new THREE.AnimationClip(clip.name + '_bake', clip.duration, tracks);
}

// إعادة استهداف حقيقية: أنيميشن ميكسامو → هيكل RPM (مع خريطة أسماء بادئة مرنة)
function retargetFor(tsk, ssk, clip) {
  const have = new Set(ssk.skeleton.bones.map(b => b.name));
  const names = {};
  for (const b of tsk.skeleton.bones) {
    for (const c of [b.name, 'mixamorig' + b.name, 'mixamorig:' + b.name, 'mixamorig_' + b.name]) {
      if (have.has(c)) { names[b.name] = c; break; }
    }
  }
  const hipB = ssk.skeleton.bones.find(b => /Hips$/i.test(b.name));
  const hip = hipB ? hipB.name : 'Hips';
  return retargetClip(tsk, ssk, clip, { names, hip, fps: 24, useFirstFramePosition: false });
}

export async function makeCivilian(sex = 'm') {
  const key = sex === 'f' ? 'f' : 'm';
  const L = rpmLoader();
  if (!_rpmG[key]) _rpmG[key] = L.loadAsync(RPM_URLS[key]);
  const [g, lib] = await Promise.all([_rpmG[key], loadClipLibrary()]);
  const obj = skeletonClone(g.scene);
  obj.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    const out = ms.map(m => { const c = m.clone(); c.metalness = 0; if (c.roughness !== undefined) c.roughness = Math.min(1, (c.roughness || .8)); return c; });
    o.material = Array.isArray(o.material) ? out : out[0];
  });

  const tsk = skinned(obj);
  if (!tsk) throw new Error('مفيش هيكل في موديل RPM');
  if (!_rtCache) _rtCache = {};
  obj.updateMatrixWorld(true);
  const mixer = new THREE.AnimationMixer(obj);
  const acts = {};
  // ناخد وضع الراحة قبل الاستهداف (retargetClip بيعدّل عظام الهدف أثناء الخَبز)
  const restPose = tsk.skeleton.bones.map(b => ({ b, p: b.position.clone(), q: b.quaternion.clone(), s: b.scale.clone() }));
  let mapped = 0;
  for (const k of Object.keys(lib)) {
    try {
      if (!_rtCache[k]) _rtCache[k] = inPlace(stripPrefix(lib[k]));
      acts[k] = mixer.clipAction(_rtCache[k]);
    } catch (e) { }
  }
  for (const r of restPose) { r.b.position.copy(r.p); r.b.quaternion.copy(r.q); r.b.scale.copy(r.s); }
  obj.updateMatrixWorld(true);
  if (!acts.idle && !acts.walk) throw new Error('فشل استهداف الأنيميشن على RPM');
  let cur = null;
  const play = name => {
    const k = String(name || '').toLowerCase();
    const a = acts[k] || acts.idle;
    if (!a) return null;
    if (cur === a) return a;
    if (cur) cur.fadeOut(.22);
    a.reset().fadeIn(.22).play();
    cur = a;
    return a;
  };
  play('idle');
  mixer.update(0.05);

  let spine1 = null, spine2 = null, head = null;
  obj.traverse(o => {
    if (!o.isBone) return;
    if (o.name === 'Spine1') spine1 = o;
    else if (o.name === 'Spine2') spine2 = o;
    else if (o.name === 'Head') head = o;
  });
  const morphMeshes = [];
  obj.traverse(o => { if (o.isMesh && o.morphTargetDictionary) morphMeshes.push(o); });
  const has = n => morphMeshes.some(m => m.morphTargetDictionary[n] !== undefined);
  const setMorph = (n, v) => {
    for (const m of morphMeshes) {
      const i = m.morphTargetDictionary[n];
      if (i !== undefined) m.morphTargetInfluences[i] = v;
    }
  };
  const canBlink = has('eyeBlinkLeft') || has('eyesClosed');
  const canWink = has('eyeBlinkLeft') && has('eyeBlinkRight');
  const canTalk = has('mouthOpen') || has('jawOpen') || has('viseme_aa');
  let nextBlink = 1.2 + Math.random() * 2.5, blinkStart = -10;
  let nextWink = 7 + Math.random() * 9, winkStart = -10;
  let nextTalk = 4 + Math.random() * 8, talkUntil = -1;
  obj.userData.tick = (t) => {
    // تنفّس: يتضاف فوق حركة الأنيميشن كل فريم (الميكسر بيعيد ضبط العظام في كل تحديث)
    const br = Math.sin(t * 1.4);
    if (spine1) spine1.rotation.x += br * 0.014;
    if (spine2) spine2.rotation.x += br * 0.009;
    if (head) {
      head.rotation.y += Math.sin(t * 0.37) * 0.05;
      head.rotation.x += Math.sin(t * 0.29 + 1) * 0.025;
    }
    // رمش العينين
    let vL = 0, vR = 0;
    if (canBlink) {
      if (t > nextBlink && t - blinkStart > 1) { blinkStart = t; nextBlink = t + 2 + Math.random() * 4; }
      const d = t - blinkStart;
      if (d >= 0 && d < 0.16) { const v = Math.sin((d / 0.16) * Math.PI); vL = v; vR = v; }
    }
    // غمزة بعين واحدة
    if (canWink) {
      if (t > nextWink && t - winkStart > 1.2) { winkStart = t; nextWink = t + 8 + Math.random() * 10; }
      const d = t - winkStart;
      if (d >= 0 && d < 0.45) vL = Math.max(vL, Math.sin((d / 0.45) * Math.PI));
    }
    if (has('eyeBlinkLeft')) { setMorph('eyeBlinkLeft', vL); setMorph('eyeBlinkRight', vR); }
    else if (has('eyesClosed')) setMorph('eyesClosed', Math.max(vL, vR));
    // كلام: حركة الشفايف
    if (canTalk) {
      if (obj.userData.talk && t > nextTalk) { talkUntil = t + 1.4 + Math.random() * 2.6; nextTalk = talkUntil + 4 + Math.random() * 7; }
      let mo = 0;
      if (obj.userData.talk && t < talkUntil) {
        const w = Math.sin(t * 12.5) * 0.5 + 0.5;
        mo = (0.06 + w * 0.3) * (0.55 + 0.45 * Math.sin(t * 4.7));
      }
      if (has('mouthOpen')) setMorph('mouthOpen', mo);
      if (has('jawOpen')) setMorph('jawOpen', mo * 0.8);
      if (has('viseme_aa')) setMorph('viseme_aa', mo * 0.7);
    }
  };

  obj.updateMatrixWorld(true);
  fitPerson(obj);
  obj.userData.isPerson = true;
  obj.userData.animMode = 'rpm-direct';
  obj.userData.canBlink = canBlink;
  obj.userData.canWink = canWink;
  obj.userData.canTalk = canTalk;
  return { obj, kind: 'person', mixer, acts, play, mode: 'rpm', clips: Object.keys(acts) };
}


// ---------- ناس واقعية: HumanForge (أصول CC0، ريج ميكسامو، مورف وش) ----------
// المجسمات دي اتبنت من HumanForge (كود MIT + أصول CC0) واتصدّرت GLB بعظام ميكسامو من غير بادئة،
// فأنيميشن ميكسامو بيتركب عليها مباشرة بالـ quaternion بس (من غير position/scale).
const HF_URLS = {
  m1: new URL('../assets/people/hf_m1.glb', import.meta.url).href,
  m2: new URL('../assets/people/hf_m2.glb', import.meta.url).href,
  m3: new URL('../assets/people/hf_m3.glb', import.meta.url).href,
  f1: new URL('../assets/people/hf_f1.glb', import.meta.url).href,
  f2: new URL('../assets/people/hf_f2.glb', import.meta.url).href,
  f3: new URL('../assets/people/hf_f3.glb', import.meta.url).href
};
let _hfClips = null;
async function loadHFClips() {
  if (_hfClips) return _hfClips;
  const g = await loadGLB(XBOT_URL);
  const out = {};
  for (const c of g.animations) out[c.name.toLowerCase()] = inPlace(stripPrefix(c));
  _hfClips = out;
  return out;
}

export async function makeHF(key = 'm1', { talk = false, garment = null } = {}) {
  const url = HF_URLS[key] || HF_URLS.m1;
  const [g, clips] = await Promise.all([loadGLB(url), loadHFClips()]);
  const obj = skeletonClone(g.scene);
  obj.traverse(o => {
    if (!o.isMesh) return;
    // الرموش طبقة منفصلة بتتمط مع رمشة الجفن — بنخفيها والجفن نفسه فيه حافته
    if (/^eyelashes/i.test(o.name || '')) { o.visible = false; return; }
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    if (garment) {
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const out = ms.map(m => {
        if (!/clothes/i.test(o.name || '') || !m || !m.color) return m;
        const c = m.clone(); c.color = new THREE.Color(garment); return c;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    }
  });
  const mixer = new THREE.AnimationMixer(obj);
  const acts = {};
  for (const k of Object.keys(clips)) acts[k] = mixer.clipAction(clips[k]);
  let cur = null;
  const play = name => {
    const k = String(name || '').toLowerCase();
    const a = acts[k] || acts.idle || acts.walk;
    if (!a) return cur;
    if (cur === a) return a;
    if (cur) cur.fadeOut(.22);
    a.reset().fadeIn(.22).play();
    cur = a;
    return a;
  };
  play('idle');
  mixer.update(0.05);

  const morphMeshes = [];
  // ترتيب المورف في ملفات HumanForge اللي بنيناها (لو الأسماء مش موجودة في الملف)
  const HF_MORPHS = ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'mouthSmile', 'browDownLeft', 'browDownRight'];
  obj.traverse(o => {
    if (!o.isMesh || !o.morphTargetInfluences || !o.morphTargetInfluences.length) return;
    const d = o.morphTargetDictionary;
    const numeric = !d || Object.keys(d).every(k => /^\d+$/.test(k));
    if (numeric && o.morphTargetInfluences.length === HF_MORPHS.length) {
      o.morphTargetDictionary = Object.fromEntries(HF_MORPHS.map((n, i) => [n, i]));
    }
    morphMeshes.push(o);
  });
  const setMorph = (n, v) => { for (const m of morphMeshes) { const i = m.morphTargetDictionary[n]; if (i !== undefined) m.morphTargetInfluences[i] = v; } };
  const has = n => morphMeshes.some(m => m.morphTargetDictionary[n] !== undefined);
  const canBlink = has('eyeBlinkLeft') && has('eyeBlinkRight');
  const canTalk = has('jawOpen') || has('mouthOpen');

  let spine1 = null, spine2 = null, head = null;
  obj.traverse(o => {
    if (!o.isBone) return;
    if (o.name === 'Spine1') spine1 = o;
    else if (o.name === 'Spine2') spine2 = o;
    else if (o.name === 'Head') head = o;
  });
  let nextBlink = 1.2 + Math.random() * 2.6, blinkStart = -10;
  let nextWink = 9 + Math.random() * 9, winkStart = -10;
  let nextTalk = 3 + Math.random() * 5, talkUntil = -1;
  const jaw = n => { if (has('jawOpen')) setMorph('jawOpen', n); if (has('mouthOpen')) setMorph('mouthOpen', n); };

  // جفون حقيقية: مورف الرمشة في HumanForge ضعيف جدًا، فبنقفل العين بغطا جلد
  // لونه متاخد من تكستشر الوش نفسه، وبيتحرك مع عظمة الراس.
  const lids = [];
  let eyeMesh = null, bodyMesh = null;
  obj.traverse(o => {
    if (!o.isMesh) return;
    if (/^eyes/i.test(o.name || '')) eyeMesh = o;
    if (/^body/i.test(o.name || '')) bodyMesh = o;
  });
  if (eyeMesh && head && bodyMesh && bodyMesh.geometry) {
    obj.updateMatrixWorld(true);
    const g = eyeMesh.geometry;
    g.computeBoundingBox();
    const bb = g.boundingBox;
    const bw = bb.max.x - bb.min.x, bh = bb.max.y - bb.min.y, bd = bb.max.z - bb.min.z;
    const pos = bodyMesh.geometry.attributes.position, uvs = bodyMesh.geometry.attributes.uv;
    let uv0 = [0.5, 0.5];
    if (pos && uvs) {
      const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = bb.max.z;
      let best = Infinity, bi = 0;
      for (let i = 0; i < pos.count; i++) {
        const dx = pos.getX(i) - cx, dy = pos.getY(i) - cy, dz = pos.getZ(i) - cz;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < best) { best = d2; bi = i; }
      }
      uv0 = [uvs.getX(bi), uvs.getY(bi)];
    }
    const srcMat = Array.isArray(bodyMesh.material) ? bodyMesh.material[0] : bodyMesh.material;
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, metalness: 0, side: THREE.DoubleSide });
    if (srcMat && srcMat.map) lidMat.map = srcMat.map;
    if (srcMat && srcMat.color) lidMat.color = srcMat.color.clone();
    const headQ = head.getWorldQuaternion(new THREE.Quaternion());
    const eyeQ = eyeMesh.getWorldQuaternion(new THREE.Quaternion());
    const q = headQ.clone().invert().multiply(eyeQ);
    for (const sx of [0.27, 0.73]) {
      const geo = new THREE.CircleGeometry(1, 22);
      const auv = geo.attributes.uv;
      for (let i = 0; i < auv.count; i++) auv.setXY(i, uv0[0], uv0[1]);
      auv.needsUpdate = true;
      const lid = new THREE.Mesh(geo, lidMat);
      lid.frustumCulled = false; lid.renderOrder = 6;
      const es = eyeMesh.getWorldScale(new THREE.Vector3());
      const rx = bw * 0.235 * es.x, ry = bh * 0.72 * es.y;
      const p = new THREE.Vector3(bb.min.x + bw * sx, (bb.min.y + bb.max.y) / 2, bb.max.z + bd * 0.25);
      p.applyMatrix4(eyeMesh.matrixWorld);
      lid.position.copy(head.worldToLocal(p.clone()));
      lid.quaternion.copy(q);
      lid.scale.set(rx, ry * 0.02, 1);
      lid.userData.topY = lid.position.y + ry;
      lid.userData.ry = ry;
      head.add(lid);
      lids.push(lid);
    }
  }
  const setLids = (v) => {
    for (const l of lids) {
      const k = Math.max(0.02, v);
      l.scale.y = l.userData.ry * k;
      l.position.y = l.userData.topY - l.userData.ry * k;
    }
  };
  setLids(0);

  obj.userData.tick = (t) => {
    // مفيش أكشن شغال؟ (كان بيرجع لوضع الراحة T-pose) — نرجّع الأكشن الحالي أو الـidle على طول
    if (!cur || !cur.isRunning() || cur.getEffectiveWeight() < 0.02) play(cur && cur !== acts.idle ? cur.getClip().name : 'idle');
    // تنفّس: بيتضاف فوق حركة الأنيميشن كل فريم (الميكسر بيعيد ضبط العظام في كل تحديث)
    const br = Math.sin(t * 1.35);
    if (spine1) spine1.rotation.x += br * 0.012;
    if (spine2) spine2.rotation.x += br * 0.008;
    if (head) { head.rotation.y += Math.sin(t * 0.31) * 0.045; head.rotation.x += Math.sin(t * 0.27 + 1) * 0.018; }
    // رمش تلقائي كل ٢–٦ ثواني
    let vL = 0, vR = 0;
    if (canBlink) {
      if (t > nextBlink && t - blinkStart > 1) { blinkStart = t; nextBlink = t + 2 + Math.random() * 4; }
      const d = t - blinkStart;
      if (d >= 0 && d < 0.16) { const v = Math.sin((d / 0.16) * Math.PI); vL = v; vR = v; }
      if (t > nextWink && t - winkStart > 1.5) { winkStart = t; nextWink = t + 9 + Math.random() * 10; }
      const w = t - winkStart;
      if (w >= 0 && w < 0.42) vL = Math.max(vL, Math.sin((w / 0.42) * Math.PI));
      setMorph('eyeBlinkLeft', vL);
      setMorph('eyeBlinkRight', vR);
      setLids(Math.max(vL, vR));
    }
    // كلام: حركة الفم
    if (canTalk) {
      if (obj.userData.talk && t > nextTalk) { talkUntil = t + 1.4 + Math.random() * 2.4; nextTalk = talkUntil + 4 + Math.random() * 6; }
      let mo = 0;
      if (obj.userData.talk && t < talkUntil) {
        const w = Math.sin(t * 11.5) * 0.5 + 0.5;
        mo = (0.05 + w * 0.26) * (0.55 + 0.45 * Math.sin(t * 4.3));
      }
      jaw(mo);
    }
  };
  obj.userData.talk = !!talk;
  obj.updateMatrixWorld(true);
  fitPerson(obj);
  obj.userData.isPerson = true;
  obj.userData.animMode = 'hf';
  obj.userData.canBlink = canBlink;
  obj.userData.canTalk = canTalk;
  return { obj, kind: 'person', mixer, acts, play, mode: 'hf', clips: Object.keys(acts) };
}
