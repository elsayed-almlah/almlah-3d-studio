// مكتبة الأصول ثلاثية الأبعاد لمصنع الألعاب: عناصر مشهد + كائنات.
import * as THREE from 'three';

const cache = new Map();
const mat = (color, opts = {}) => {
  const key = color + JSON.stringify(opts);
  if (!cache.has(key)) cache.set(key, new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: .05, ...opts }));
  return cache.get(key);
};
const mesh = (geo, material, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, s = 14) => new THREE.CylinderGeometry(rt, rb, h, s);


// ---------- خامات مولّدة بالكود (خشب/معدن/أسمنت) بتفاصيل واقعية ----------
const texCache = new Map();
function canvasTex(key, w, h, draw, repeat = [1, 1]) {
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}
const noise = (x, w, h, n, alpha, dark) => {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * alpha;
    x.fillStyle = dark ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`;
    x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
};
export function woodTex() {
  return canvasTex('wood', 256, 256, (x, w, h) => {
    x.fillStyle = '#8a5a2b'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5; i++) {
      const px = (i / 5) * w;
      x.fillStyle = i % 2 ? '#7d5024' : '#8f6030';
      x.fillRect(px, 0, w / 5 - 2, h);
      x.fillStyle = 'rgba(60,35,12,.55)';
      x.fillRect(px + w / 5 - 2, 0, 2, h);
    }
    for (let i = 0; i < 90; i++) {
      x.strokeStyle = `rgba(${60 + Math.random() * 40},${35 + Math.random() * 25},15,${.06 + Math.random() * .16})`;
      x.lineWidth = .6 + Math.random() * 1.4;
      const y0 = Math.random() * h;
      x.beginPath(); x.moveTo(0, y0);
      for (let k = 0; k <= w; k += 16) x.lineTo(k, y0 + Math.sin(k * .05 + i) * 2.5);
      x.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const kx = Math.random() * w, ky = Math.random() * h;
      x.fillStyle = 'rgba(55,32,12,.6)';
      x.beginPath(); x.ellipse(kx, ky, 5, 3, 0, 0, 7); x.fill();
    }
    noise(x, w, h, 900, .05, true);
  });
}
export function rustTex() {
  return canvasTex('rust', 256, 256, (x, w, h) => {
    x.fillStyle = '#8f2f22'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const g = x.createRadialGradient(Math.random() * w, Math.random() * h, 1, Math.random() * w, Math.random() * h, 20 + Math.random() * 40);
      g.addColorStop(0, 'rgba(120,60,25,.5)'); g.addColorStop(1, 'rgba(120,60,25,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    }
    noise(x, w, h, 1600, .07, true);
    noise(x, w, h, 500, .05, false);
  });
}
export function concreteTex() {
  return canvasTex('concrete', 256, 256, (x, w, h) => {
    x.fillStyle = '#9c968a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      x.fillStyle = `rgba(${120 + Math.random() * 60},${115 + Math.random() * 55},${105 + Math.random() * 50},.35)`;
      x.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
    }
    x.strokeStyle = 'rgba(70,66,58,.45)'; x.lineWidth = 2;
    for (let r = 0; r < 4; r++) {
      const y = (r / 4) * h;
      x.beginPath(); x.moveTo(0, y); x.lineTo(w, y); x.stroke();
      const off = r % 2 ? w / 4 : 0;
      for (let cxp = 0; cxp <= w; cxp += w / 2) {
        x.beginPath(); x.moveTo(cxp + off, y); x.lineTo(cxp + off, y + h / 4); x.stroke();
      }
    }
    noise(x, w, h, 800, .05, true);
  });
}
const matTex = (key, texFn, opts = {}) => {
  const k = 'tx:' + key;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ map: texFn(), roughness: .92, metalness: .04, ...opts }));
  return cache.get(k);
};

export const PROP_NAMES = {
  box: 'صندوق', crate: 'صندوق خشب', wall: 'حائط', pillar: 'عمود', barrel: 'برميل',
  tree: 'شجرة', rock: 'صخرة', car: 'عربية', lamp: 'عمود نور', grave: 'شاهد قبر'
};

export function buildProp(type) {
  const g = new THREE.Group();
  g.userData.propType = type;
  switch (type) {
    case 'crate': {
      g.add(mesh(B(1.2, 1.2, 1.2), matTex('wood', woodTex, { roughness: .88 }), 0, .6, 0));
      const edge = mat('#4a2f13', { roughness: .9 });
      for (const [x, z] of [[-.56, -.56], [.56, -.56], [-.56, .56], [.56, .56]])
        g.add(mesh(B(.1, 1.24, .1), edge, x, .6, z));
      // شرايط معدنية أفقية
      for (const y of [.18, 1.02]) {
        g.add(mesh(B(1.26, .07, 1.26), mat('#3a3a3a', { metalness: .7, roughness: .5 }), 0, y, 0));
      }
      // لوح مكتوب عليه
      const label = mat('#c9b98a', { roughness: .9 });
      g.add(mesh(B(.42, .3, .02), label, 0, .62, .61));
      break;
    }
    case 'wall': {
      const cw = matTex('concrete', concreteTex, { roughness: .95 });
      g.add(mesh(B(4, 2.6, .35), cw, 0, 1.3, 0));
      g.add(mesh(B(4.2, .18, .45), mat('#7d786d', { roughness: .95 }), 0, 2.65, 0));
      // فواصل صبّ
      for (const y of [.9, 1.8]) g.add(mesh(B(4.02, .05, .37), mat('#6f6a60'), 0, y, 0));
      break;
    }
    case 'pillar': {
      g.add(mesh(C(.34, .42, 4, 18), matTex('concrete', concreteTex, { roughness: .9 }), 0, 2, 0));
      g.add(mesh(B(1, .2, 1), mat('#8e887c', { roughness: .95 }), 0, .1, 0));
      g.add(mesh(B(.9, .16, .9), mat('#8e887c', { roughness: .95 }), 0, 3.95, 0));
      break;
    }
    case 'barrel': {
      g.add(mesh(C(.5, .5, 1.1, 20), matTex('rust', rustTex, { roughness: .72, metalness: .35 }), 0, .55, 0));
      const band = mat('#33322f', { metalness: .7, roughness: .45 });
      g.add(mesh(C(.53, .53, .09, 20), band, 0, .95, 0));
      g.add(mesh(C(.53, .53, .09, 20), band, 0, .18, 0));
      g.add(mesh(C(.52, .52, .07, 20), band, 0, .56, 0));
      g.add(mesh(C(.42, .42, .03, 20), mat('#2a2926', { metalness: .5, roughness: .6 }), 0, 1.1, 0));
      break;
    }
    case 'tree': {
      g.add(mesh(C(.22, .32, 2.6, 8), mat('#4a3520', { roughness: 1 }), 0, 1.3, 0));
      const leaf = mat('#2f6b34', { roughness: .95 });
      g.add(mesh(new THREE.ConeGeometry(1.6, 2.2, 10), leaf, 0, 3.1, 0));
      g.add(mesh(new THREE.ConeGeometry(1.25, 1.9, 10), leaf, 0, 4.2, 0));
      g.add(mesh(new THREE.ConeGeometry(.85, 1.5, 10), leaf, 0, 5.1, 0));
      break;
    }
    case 'rock': {
      const geo = new THREE.IcosahedronGeometry(.9, 0);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const s = .75 + Math.random() * .5;
        p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * .8, p.getZ(i) * s);
      }
      geo.computeVertexNormals();
      g.add(mesh(geo, mat('#6f6a63', { roughness: 1 }), 0, .65, 0));
      break;
    }
    case 'car': {
      const body = mat('#27405e', { roughness: .35, metalness: .55 });
      g.add(mesh(B(1.9, .7, 4.2), body, 0, .62, 0));
      g.add(mesh(B(1.7, .62, 2.1), mat('#1b2c42', { roughness: .2, metalness: .6 }), 0, 1.2, -.15));
      const tyre = mat('#141414', { roughness: .95 });
      for (const [x, z] of [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]]) {
        const w = mesh(C(.38, .38, .28, 14), tyre, x, .38, z);
        w.rotation.z = Math.PI / 2;
        g.add(w);
      }
      g.add(mesh(B(1.5, .16, .06), mat('#f2e7c9', { emissive: '#fff2c0', emissiveIntensity: .35 }), 0, .72, 2.12));
      break;
    }
    case 'lamp': {
      g.add(mesh(C(.11, .14, 4.2, 8), mat('#3a3a3a', { metalness: .7, roughness: .5 }), 0, 2.1, 0));
      g.add(mesh(B(.9, .12, .3), mat('#3a3a3a', { metalness: .7 }), .35, 4.2, 0));
      g.add(mesh(B(.7, .1, .24), new THREE.MeshStandardMaterial({ color: '#fff3cf', emissive: '#ffe9a8', emissiveIntensity: 1.1 }), .5, 4.1, 0));
      break;
    }
    case 'grave': {
      g.add(mesh(B(.9, 1.2, .18), mat('#8b877e', { roughness: .95 }), 0, .6, 0));
      const top = mesh(C(.45, .45, .18, 14), mat('#8b877e', { roughness: .95 }), 0, 1.2, 0);
      top.rotation.x = Math.PI / 2;
      g.add(top);
      g.add(mesh(B(1.1, .12, .5), mat('#6b675f'), 0, .06, .1));
      break;
    }
    case 'box':
    default: {
      g.add(mesh(B(1, 1, 1), mat('#6b7280', { roughness: .6, metalness: .25 }), 0, .5, 0));
      g.add(mesh(B(1.04, .06, 1.04), mat('#3f4550'), 0, 1.02, 0));
      break;
    }
  }
  return g;
}

// ---------- الكائنات ----------
const ghostMat = () => new THREE.MeshStandardMaterial({
  color: '#dfe9ff', transparent: true, opacity: .55, roughness: .3,
  emissive: '#7fa8ff', emissiveIntensity: .55, depthWrite: false
});

export function buildGhost() {
  const g = new THREE.Group();
  const m = ghostMat();
  const body = mesh(C(.34, .58, 1.5, 14), m, 0, .95, 0);
  g.add(body);
  g.add(mesh(new THREE.SphereGeometry(.34, 16, 12), m, 0, 1.85, 0));
  const eye = new THREE.MeshStandardMaterial({ color: '#0b1030', emissive: '#63b3ff', emissiveIntensity: 2 });
  g.add(mesh(new THREE.SphereGeometry(.06, 8, 8), eye, -.12, 1.9, .29));
  g.add(mesh(new THREE.SphereGeometry(.06, 8, 8), eye, .12, 1.9, .29));
  for (const s of [-1, 1]) {
    const arm = mesh(C(.07, .05, .9, 8), m, s * .38, 1.15, .12);
    arm.rotation.z = s * .35;
    g.add(arm);
  }
  g.userData.floats = true;
  return g;
}

export function buildMonster(scale = 1) {
  const g = new THREE.Group();
  const skin = mat('#4b2f2a', { roughness: .95 });
  const dark = mat('#2a1c19', { roughness: 1 });
  g.add(mesh(new THREE.SphereGeometry(.62, 16, 12), skin, 0, 1.45, 0));
  g.add(mesh(new THREE.SphereGeometry(.34, 14, 10), skin, 0, 2.15, .06));
  g.add(mesh(B(.5, .22, .34), dark, 0, 2.05, .3));
  const eye = new THREE.MeshStandardMaterial({ color: '#200', emissive: '#ff2a2a', emissiveIntensity: 2.4 });
  g.add(mesh(new THREE.SphereGeometry(.07, 8, 8), eye, -.12, 2.2, .34));
  g.add(mesh(new THREE.SphereGeometry(.07, 8, 8), eye, .12, 2.2, .34));
  const horn = mat('#d9cfae', { roughness: .6 });
  for (const s of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(.09, .42, 8), horn, s * .22, 2.44, 0);
    h.rotation.z = s * .35;
    g.add(h);
  }
  for (const s of [-1, 1]) {
    const arm = mesh(B(.22, .95, .22), skin, s * .72, 1.5, 0);
    arm.rotation.z = s * .12;
    g.add(arm);
    g.add(mesh(B(.26, .26, .26), dark, s * .82, 1.02, .04));
    g.add(mesh(B(.28, .95, .3), dark, s * .26, .48, 0));
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildDragon(scale = 1) {
  const g = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: '#3b1f52', roughness: .55, metalness: .25 });
  const belly = new THREE.MeshStandardMaterial({ color: '#7d3f9c', roughness: .6 });
  const membrane = new THREE.MeshStandardMaterial({ color: '#5a2a72', roughness: .8, side: THREE.DoubleSide, transparent: true, opacity: .92 });
  const glow = new THREE.MeshStandardMaterial({ color: '#ffcf4d', emissive: '#ffb300', emissiveIntensity: 2.2 });

  g.add(mesh(new THREE.SphereGeometry(.72, 16, 12), skin, 0, 2.1, 0));
  g.add(mesh(new THREE.SphereGeometry(.58, 14, 10), belly, 0, 1.95, .22));
  const neck = mesh(C(.26, .34, 1.3, 10), skin, 0, 2.85, .12);
  neck.rotation.x = -.28; g.add(neck);
  const head = new THREE.Group();
  head.add(mesh(B(.42, .36, .78), skin, 0, 0, 0));
  head.add(mesh(B(.3, .22, .38), skin, 0, -.04, .5));
  head.add(mesh(new THREE.SphereGeometry(.06, 8, 8), glow, -.13, .09, .2));
  head.add(mesh(new THREE.SphereGeometry(.06, 8, 8), glow, .13, .09, .2));
  const horn = mat('#e8dcc0', { roughness: .5 });
  for (const s of [-1, 1]) {
    const h = mesh(new THREE.ConeGeometry(.06, .38, 8), horn, s * .14, .24, -.18);
    h.rotation.x = -.5; head.add(h);
  }
  head.position.set(0, 3.45, .3);
  g.add(head);
  const tail = mesh(C(.1, .3, 1.9, 10), skin, 0, 1.95, -.95);
  tail.rotation.x = .55; g.add(tail);
  g.add(mesh(new THREE.ConeGeometry(.2, .5, 8), skin, 0, 1.55, -1.9));

  const wings = [];
  for (const s of [-1, 1]) {
    const w = new THREE.Group();
    const bone = mesh(C(.07, .09, 1.9, 8), skin, s * .95, 0, 0);
    bone.rotation.z = Math.PI / 2 * s * .92; bone.rotation.x = -.1;
    w.add(bone);
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.lineTo(1.9, .5); shape.lineTo(1.7, -.7); shape.lineTo(0, -.35); shape.closePath();
    const wing = new THREE.Mesh(new THREE.ShapeGeometry(shape), membrane);
    wing.position.set(s * .1, .12, -.1);
    wing.rotation.y = s > 0 ? 0 : Math.PI;
    wing.castShadow = true;
    w.add(wing);
    w.position.set(s * .55, 2.5, -.05);
    w.userData.side = s;
    wings.push(w);
    g.add(w);
  }
  g.userData.wings = wings;
  for (const s of [-1, 1]) {
    g.add(mesh(B(.26, .8, .3), skin, s * .5, 1.35, -.05));
    g.add(mesh(B(.3, .22, .46), skin, s * .52, .95, .1));
  }
  g.scale.setScalar(scale);
  return g;
}

export function animateCreature(root, t, moving) {
  if (root.userData.wings) {
    for (const w of root.userData.wings) {
      w.rotation.z = w.userData.side * (0.25 + Math.sin(t * (moving ? 7 : 3.4)) * .35);
    }
  }
  if (root.userData.floats) {
    root.position.y = Math.sin(t * 1.6) * .12;
  }
}

export function skyTexture(top, bottom) {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, top); g.addColorStop(.62, bottom); g.addColorStop(1, bottom);
  x.fillStyle = g; x.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
