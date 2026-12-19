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
