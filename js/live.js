// حياة المشهد: أرضية رملية بكثبان، غبار متطاير، وناس بتمشي.
import * as THREE from 'three';
import { fbm, rng, sphere, displace } from './engine/kit.js';
import { pbr } from './engine/pbr.js';

// أرضية صحراء: كثبان في الأطراف وأرض مستوية في النص عشان البيوت تقف عليها.
export function duneGround(size = 420, amp = 9, seed = 4) {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x, z) / (size * .5);
    const k = Math.min(1, Math.max(0, (d - .18) / .55));
    const h = (fbm(x / 46 + seed, 0, z / 46 + seed, 4) - .45) * amp * k
      + (fbm(x / 11, 3, z / 11, 3) - .5) * .55 * k;
    p.setY(i, h);
  }
  geo.computeVertexNormals();
  const m = pbr('sand', size / 14);
  const mesh = new THREE.Mesh(geo, m);
  mesh.receiveShadow = true;
  mesh.name = 'صحراء';
  return mesh;
}

// غبار رمل متطاير — نقاط بسيطة تتكرر في مساحة.
export function dustField({ count = 140, size = 90, height = 12 } = {}) {
  const pos = new Float32Array(count * 3);
  const R = rng(11);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (R() - .5) * size;
    pos[i * 3 + 1] = R() * height;
    pos[i * 3 + 2] = (R() - .5) * size;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({ color: '#e8d8b0', size: .18, transparent: true, opacity: .55, depthWrite: false, sizeAttenuation: true });
  const pts = new THREE.Points(g, m);
  pts.name = 'غبار';
  pts.userData.dust = { size, height };
  return pts;
}

export function updateDust(pts, dt) {
  const d = pts.userData.dust;
  if (!d) return;
  const p = pts.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) + dt * (1.2 + (i % 5) * .12);
    let y = p.getY(i) + Math.sin((performance.now() / 1000) + i) * dt * .25;
    if (x > d.size / 2) x -= d.size;
    if (y > d.height) y = 0;
    if (y < 0) y = d.height;
    p.setXYZ(i, x, y, p.getZ(i));
  }
  p.needsUpdate = true;
}

// صبار/شجيرة صحراوية بسيطة
export function shrub(size = 1.2) {
  const g = new THREE.Group();
  g.name = 'شجيرة';
  const R = rng(7 + Math.round(size * 10));
  const geo = displace(sphere(size * .5, 2), v => {
    const k = 1 + (fbm(v.x * 2, v.y * 2, v.z * 2) - .5) * .9;
    v.multiplyScalar(k); v.y *= .8;
  });
  const m = pbr('grass', 1);
  m.color = new THREE.Color('#7a7d3a');
  const mesh = new THREE.Mesh(geo, m);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.position.y = size * .4;
  g.add(mesh);
  return g;
}
