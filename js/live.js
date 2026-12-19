// حياة المشهد: أرضية رملية بكثبان، غبار متطاير، وناس بتمشي.
import * as THREE from 'three';
import { fbm, ridge, rng, sphere, displace } from './engine/kit.js';
import { pbr } from './engine/pbr.js';

// أرضية صحراء: كثبان في الأطراف وأرض مستوية في النص عشان البيوت تقف عليها.
export function duneGround(size = 420, amp = 9, seed = 4) {
  const seg = 96;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg).rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const d = Math.hypot(x, z) / (size * .5);
    const k = Math.min(1, Math.max(0, (d - .09) / .13));
    const crest = ridge(x / 62 + seed, 3.1, z / 62 + seed, 3);
    const h = (crest - .42) * amp * k * 1.6
      + (fbm(x / 13, 3, z / 13, 3) - .5) * 2.2 * k
      + (fbm(x / 3.5, 7, z / 3.5, 2) - .5) * .5 * k;
    p.setY(i, h);
  }
  geo.computeVertexNormals();
  const m = pbr('sand', size / 34);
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

// نخلة صحراوية: جذع منحني بحلقات + سعف
export function palm(height = 7) {
  const g = new THREE.Group();
  g.name = 'نخلة';
  const trunkPts = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    trunkPts.push([0.16 - t * 0.05, t * height]);
  }
  const trunk = new THREE.LatheGeometry(trunkPts.map(p => new THREE.Vector2(p[0], p[1])), 10);
  const tm = pbr('wood', 2);
  tm.color = new THREE.Color('#8a6a44');
  const t = new THREE.Mesh(trunk, tm);
  t.castShadow = t.receiveShadow = true;
  t.position.set(0, 0, 0);
  g.add(t);
  const lm = new THREE.MeshStandardMaterial({ color: '#3f7a34', roughness: .85, side: THREE.DoubleSide });
  const fronds = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.quadraticCurveTo(1.6, .55, 3.1, -.25);
    shape.quadraticCurveTo(1.6, -.15, 0, -.32);
    const geo = new THREE.ShapeGeometry(shape, 6);
    geo.rotateX(-Math.PI / 2);
    geo.rotateZ(-.35);
    const f = new THREE.Mesh(geo, lm);
    f.castShadow = true;
    f.rotation.y = a;
    f.position.set(Math.cos(a) * .1, height, Math.sin(a) * .1);
    fronds.push(f);
  }
  const crown = new THREE.Group();
  crown.add(...fronds);
  g.add(crown);
  g.userData.crown = crown;
  return g;
}
