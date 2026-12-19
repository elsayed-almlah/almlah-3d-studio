// حياة المشهد: دخان من المداخن، هدوم على حبل، سعف نخل بيتحرك مع الهوا.
import * as THREE from 'three';

let _smokeTex = null;
function smokeTex() {
  if (_smokeTex) return _smokeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.45, 'rgba(240,238,232,0.5)');
  g.addColorStop(1, 'rgba(230,228,222,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  _smokeTex = new THREE.CanvasTexture(c);
  _smokeTex.colorSpace = THREE.SRGBColorSpace;
  return _smokeTex;
}

// دخان مدخنة: بخار خفيف بيطلع وبيتلاشى
export function chimneySmoke(x, z, top, { count = 16, drift = 0.55 } = {}) {
  const g = new THREE.Group();
  g.name = 'دخان';
  const tex = smokeTex();
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false, color: 0xb8b3aa });
    const s = new THREE.Sprite(m);
    g.add(s);
    puffs.push({ s, t: i / count, off: (i % 3) * 0.12 });
  }
  // مدخنة صغيرة فوق السطح عشان الدخان يطلع منها
  const ch = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.1, 0.55), new THREE.MeshStandardMaterial({ color: '#a08b74', roughness: 0.95 }));
  ch.position.set(0, -0.5, 0);
  ch.castShadow = true;
  g.add(ch);
  g.position.set(x, top, z);
  g.userData.tick = (time, dt) => {
    for (const p of puffs) {
      p.t += dt * 0.16;
      if (p.t > 1) p.t -= 1;
      const k = p.t;
      p.s.position.set(
        Math.sin(time * 0.6 + p.off * 9) * drift * k * 2.2,
        k * 7.4,
        Math.cos(time * 0.45 + p.off * 7) * drift * k * 1.6
      );
      p.s.scale.setScalar(0.9 + k * 4.2);
      p.s.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.05)) * 0.55;
    }
  };
  return g;
}

// حبل هدوم بين نقطتين، والهدوم بتتحرك مع الهوا
export function laundryLine(x1, z1, x2, z2, y = 2.7) {
  const g = new THREE.Group();
  g.name = 'حبل هدوم';
  const A = new THREE.Vector3(x1, y, z1);
  const B = new THREE.Vector3(x2, y, z2);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length();
  const mid = new THREE.Vector3().addVectors(A, B).multiplyScalar(0.5);
  const ang = Math.atan2(dir.z, dir.x);

  // أعمدة خشب
  const poleM = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
  for (const p of [A, B]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, y, 8), poleM);
    pole.position.set(p.x, y / 2, p.z);
    pole.castShadow = true;
    g.add(pole);
  }
  // الحبل نفسه
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, len, 6), new THREE.MeshStandardMaterial({ color: '#cfc6b0', roughness: 1 }));
  rope.rotation.z = Math.PI / 2;
  rope.position.copy(mid);
  const holder = new THREE.Group();
  holder.add(rope);
  holder.rotation.y = -ang;
  g.add(holder);

  // هدوم معلقة
  const colors = ['#c8543f', '#3f6fa8', '#d8d2c2', '#8a6fae', '#4f8f6a', '#c9a24a'];
  const cloths = [];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.6) / (n + 0.2);
    const p = new THREE.Vector3().lerpVectors(A, B, t);
    const m = new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.95, side: THREE.DoubleSide });
    const h = 0.55 + (i % 3) * 0.12;
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.62, h, 4, 3), m);
    cloth.position.set(p.x, y - h / 2 - 0.04, p.z);
    cloth.rotation.y = -ang;
    cloth.castShadow = true;
    g.add(cloth);
    cloths.push({ cloth, h, ph: i * 0.9 });
  }
  g.userData.tick = (time) => {
    for (const c of cloths) {
      c.cloth.rotation.z = Math.sin(time * 1.6 + c.ph) * 0.12;
      c.cloth.rotation.x = Math.sin(time * 1.1 + c.ph * 1.3) * 0.09;
      c.cloth.position.y = y - c.h / 2 - 0.04 + Math.sin(time * 1.6 + c.ph) * 0.012;
    }
  };
  return g;
}

// سعف النخل بيتمايل مع الهوا
export function palmSway(palmObj) {
  const crown = palmObj.userData.crown;
  if (!crown) return palmObj;
  const px = palmObj.position.x, pz = palmObj.position.z;
  palmObj.userData.tick = (time) => {
    crown.rotation.z = Math.sin(time * 0.85 + px * 0.3) * 0.055;
    crown.rotation.x = Math.cos(time * 0.7 + pz * 0.25) * 0.045;
  };
  return palmObj;
}
