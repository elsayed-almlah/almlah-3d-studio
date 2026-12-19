// الشخصيات والكائنات: مجسم جندي حقيقي بأنيميشن + كائنات (شبح/وحش/تنين/زومبي).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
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


// إنسان لابس هدوم (Quaternius/KayKit CC0) بأنيميشن مشي جاهز — مش جندي ومش بلبس رياضة.
export const PERSON_URL = new URL('../assets/people/mage.glb', import.meta.url).href;
const loadGLB = url => new Promise((res, rej) => {
  const to = setTimeout(() => rej(new Error('تحميل الموديل أخد وقت طويل')), 25000);
  new GLTFLoader().load(url, g => { clearTimeout(to); res(g); }, undefined, e => { clearTimeout(to); rej(e); });
});

// موديل KayKit لابس جلابية — بنشيل القبعة والعصاية والكاب، ونصبغ الجلابية باللون اللي عايزينه
const HIDE = /hat|staff|wand|spellbook|book|cape|shield|sword/i;
const _texCache = new Map();
function robeTexture(map, robeHex) {
  const key = robeHex + '|' + (map.image && map.image.src ? map.image.src : 'img');
  if (_texCache.has(key)) return _texCache.get(key);
  const img = map.image;
  if (!img || !img.width) return map;
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data;
  const t = new THREE.Color(robeHex);
  const tr = t.r * 255, tg = t.g * 255, tb = t.b * 255;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx ? (mx - mn) / mx : 0;
    if (sat < 0.22 || mx < 30) continue;
    let h;
    const dd = mx - mn;
    if (mx === r) h = ((g - b) / dd + 6) % 6; else if (mx === g) h = (b - r) / dd + 2; else h = (r - g) / dd + 4;
    h *= 60;
    if (h > 235 && h < 350) { // بنفسجي/موف = لون الجلابية
      const k = mx / 255;
      p[i] = tr * k; p[i + 1] = tg * k; p[i + 2] = tb * k;
    }
  }
  x.putImageData(d, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = map.flipY; tex.colorSpace = map.colorSpace; tex.wrapS = map.wrapS; tex.wrapT = map.wrapT;
  tex.needsUpdate = true;
  _texCache.set(key, tex);
  return tex;
}

let _people = null;
export function loadPeople() {
  if (!_people) {
    _people = loadGLB(PERSON_URL).then(g => ({ model: g }));
    _people.catch(() => { _people = null; });
  }
  return _people;
}

export async function makePerson({ tint = null } = {}) {
  const { model } = await loadPeople();
  const obj = skeletonClone(model.scene);
  const robe = tint || '#f0e9da';
  obj.traverse(o => {
    if (HIDE.test(o.name || '')) { o.visible = false; return; }
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    o.material = o.material.clone();
    o.material.roughness = .85;
    o.material.metalness = 0;
    if (o.material.map) o.material.map = robeTexture(o.material.map, robe);
    o.material.color = new THREE.Color('#ffffff');
  });
  const bb = new THREE.Box3().setFromObject(obj), hh = Math.max(.001, bb.max.y - bb.min.y);
  const k = 1.75 / hh;
  obj.scale.setScalar(k);
  obj.position.y = -bb.min.y * k;
  const mixer = new THREE.AnimationMixer(obj);
  const acts = {};
  for (const c of model.animations) acts[c.name] = mixer.clipAction(c);
  let current = null;
  const ALIAS = { walk: 'Walking_A', Walk: 'Walking_A', walking: 'Walking_A', run: 'Running_A', Run: 'Running_A', idle: 'Idle', Idle: 'Idle' };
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
  obj.userData.isPerson = true;
  return { obj, kind: 'person', mixer, acts, play, clips: model.animations };
}
