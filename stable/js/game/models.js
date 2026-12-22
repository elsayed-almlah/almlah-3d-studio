// مكتبة الأصول ثلاثية الأبعاد لمصنع الألعاب: عناصر مشهد + كائنات.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const dampMat = new THREE.MeshStandardMaterial({ color: '#23241f', roughness: 1, transparent: true, opacity: .42 });
let cacheFacade = null, cacheFacadeMat = null, cacheFacadeMats = null, facadeN = 0, cacheTopMat = null, cacheCurbMat = null, cachePoolTex = null;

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

// دمج مجموعة قطع في مجسم واحد لكل خامة (نداء رسم واحد بدل عدة)
function mergeParts(g, parts) {
  const byMat = new Map();
  for (const pt of parts) {
    const geo = pt.geo.clone();
    geo.applyMatrix4(new THREE.Matrix4().makeTranslation(pt.x, pt.y, pt.z));
    if (!byMat.has(pt.material)) byMat.set(pt.material, []);
    byMat.get(pt.material).push(geo);
  }
  for (const [material, geos] of byMat) {
    let merged = geos[0];
    if (geos.length > 1) merged = mergeGeometries(geos, false);
    if (!merged) { for (const gg of geos) g.add(new THREE.Mesh(gg, material)); continue; }
    const mm = new THREE.Mesh(merged, material);
    mm.castShadow = true; mm.receiveShadow = true;
    g.add(mm);
  }
}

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
export function stoneTex() {
  return canvasTex('stone', 256, 256, (x, w, h) => {
    // مونة غامقة في الخلفية
    x.fillStyle = '#4a453c'; x.fillRect(0, 0, w, h);
    const rows = 5, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let cx0 = (r % 2) ? -w / 6 : -w / 12;
      while (cx0 < w) {
        const bw = (w / 3) * (.62 + Math.random() * .7);
        const top = r * rh + 1 + Math.random() * 3;
        const bh = rh - 2 - Math.random() * 3;
        const g = 96 + Math.random() * 58;
        // بلوك بحدود مش مستقيمة
        x.fillStyle = `rgb(${Math.round(g + 10)},${Math.round(g + 3)},${Math.round(g - 12)})`;
        x.beginPath();
        x.moveTo(cx0 + 1 + Math.random() * 2, top);
        x.lineTo(cx0 + bw - 1 - Math.random() * 3, top + Math.random() * 2);
        x.lineTo(cx0 + bw - 1, top + bh - Math.random() * 2);
        x.lineTo(cx0 + 1, top + bh - 1 - Math.random() * 2);
        x.closePath(); x.fill();
        // ظل تحت البلوك وحرف فاتح فوقه
        x.fillStyle = 'rgba(40,36,30,.45)';
        x.fillRect(cx0 + 2, top + bh - 2, bw - 4, 2);
        x.fillStyle = 'rgba(255,248,230,.14)';
        x.fillRect(cx0 + 2, top, bw - 4, 1);
        // حفر وتفاوت داخل البلوك
        for (let i = 0; i < 55; i++) {
          const gg = g - 50 + Math.random() * 90;
          x.fillStyle = `rgba(${Math.round(gg)},${Math.round(gg - 5)},${Math.round(gg - 14)},${.25 + Math.random() * .4})`;
          const pw = 1 + Math.random() * 4, ph = 1 + Math.random() * 3;
          x.fillRect(cx0 + Math.random() * bw, top + Math.random() * bh, pw, ph);
        }
        cx0 += bw + 1.5;
      }
    }
    noise(x, w, h, 1600, .09, true);
  });
}
const matTex = (key, texFn, opts = {}) => {
  const k = 'tx:' + key;
  if (!cache.has(k)) cache.set(k, new THREE.MeshStandardMaterial({ map: texFn(), roughness: .92, metalness: .04, ...opts }));
  return cache.get(k);
};

// خشب حقيقي للصناديق: المابات بتيجي من المحرك (assets/tex/s_oak_wood_planks_*)
let oakMaps = null;
export function setOakMaps(m) { oakMaps = m; }

export const PROP_NAMES = {
  box: 'صندوق', crate: 'صندوق خشب', wall: 'حائط', pillar: 'عمود', barrel: 'برميل',
  tree: 'شجرة', rock: 'صخرة', car: 'عربية', lamp: 'عمود نور', grave: 'شاهد قبر',
  building: 'مبنى', alleyLamp: 'لمبة حيط', signShop: 'يافطة بقالة', signWork: 'يافطة ورشة', signCafe: 'يافطة قهوة', signBakery: 'يافطة مخبز', balcony: 'بلكونة', clothesline: 'حبل غسيل', curb: 'رصيف', fence: 'سور حديد'
};


// ---------- المدينة: واجهات مباني وأرضية حجرية ----------

// يافطة عربي — نفس النص على وشين
const glowCache = new Map();
export function glowTex(color) {
  if (glowCache.has(color)) return glowCache.get(color);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, color);
  gr.addColorStop(.35, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalAlpha = .85; x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  glowCache.set(color, t);
  return t;
}

const signCache = new Map();
export function signTex(word, bg, fg) {
  const key = word + bg + fg;
  if (signCache.has(key)) return signCache.get(key);
  const c = document.createElement('canvas');
  c.width = 384; c.height = 176;
  const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, 384, 176);
  x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 12; x.strokeRect(6, 6, 372, 164);
  x.fillStyle = fg;
  x.font = 'bold 96px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(word, 192, 92);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  signCache.set(key, t);
  return t;
}

function buildSign(word, bg, fg, armSide) {
  const g = new THREE.Group();
  const metal = mat('#1d1f22', { metalness: .7, roughness: .5 });
  // ذراع معدني من الحيطة على ارتفاع ٣.٢ متر
  const armY = 3.3;
  g.add(mesh(B(1.0, .07, .07), metal, .5, armY, 0));
  g.add(mesh(B(.06, .62, .06), metal, .06, armY - .3, 0));
  g.add(mesh(B(.06, .06, .07), metal, .95, armY - .05, 0));
  // لوح اليافطة بارز، والنور بيطلع منه هو نفسه
  const faceMap = signTex(word, bg, fg);
  const face = new THREE.MeshStandardMaterial({
    map: faceMap, roughness: .6, metalness: 0,
    emissive: new THREE.Color('#ffffff'), emissiveMap: faceMap, emissiveIntensity: .42
  });
  const side = mat('#14161a', { roughness: .85 });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.24, .6, .1), [side, side, side, side, face, face]);
  board.position.set(.86, armY - .34, 0);
  board.castShadow = true;
  g.add(board);
  // هالة نور حوالين اللوح — من غير لمبة زيادة في المشهد
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex(bg), transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, opacity: .2
  }));
  halo.position.set(.86, armY - .34, 0);
  halo.scale.set(2.2, 1.5, 1);
  g.add(halo);
  g.userData.signGlow = { x: .86, y: -.34, z: 0, color: bg };
  return g;
}

export function facadeTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 1024;
  const x = c.getContext('2d');
  x.scale(2, 2);
  x.fillStyle = '#574c3f'; x.fillRect(0, 0, 256, 512);
  // تفاوت في اللون
  for (let i = 0; i < 900; i++) {
    const g = 90 + Math.random() * 55;
    x.fillStyle = `rgba(${g},${g - 4},${g - 10},.18)`;
    x.fillRect(Math.random() * 256, Math.random() * 512, 6 + Math.random() * 20, 4 + Math.random() * 16);
  }
  // شبابيك
  for (let r = 0; r < 4; r++) {
    for (let col = 0; col < 2; col++) {
      const wx = 26 + col * 118, wy = 40 + r * 108, ww = 74, wh = 78;
      x.fillStyle = '#0e0f11'; x.fillRect(wx, wy, ww, wh);
      x.strokeStyle = '#3a3128'; x.lineWidth = 6; x.strokeRect(wx, wy, ww, wh);
      x.strokeStyle = '#4a4c50'; x.lineWidth = 3;
      x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.stroke();
      // شبك مقفول على بعض الشبابيك
      if ((r + col) % 3 === 0) {
        x.fillStyle = 'rgba(120,96,64,.85)';
        for (let k = 0; k < 5; k++) x.fillRect(wx + 2, wy + 8 + k * 14, ww - 4, 7);
      }
    }
  }
  // باب خشب تحت
  x.fillStyle = '#4a3218'; x.fillRect(96, 400, 66, 106);
  x.strokeStyle = '#2f2010'; x.lineWidth = 4; x.strokeRect(96, 400, 66, 106);
  x.fillStyle = '#8a6a3a'; x.fillRect(120, 400, 4, 106);
  // مواسير
  x.fillStyle = '#55585c'; x.fillRect(14, 0, 9, 512); x.fillRect(236, 0, 8, 512);
  x.fillStyle = '#6c7075'; x.fillRect(14, 120, 9, 10); x.fillRect(236, 300, 8, 10);
  // رشومات وبقع
  x.fillStyle = 'rgba(30,30,34,.35)';
  for (let i = 0; i < 14; i++) { x.beginPath(); x.ellipse(Math.random() * 256, Math.random() * 512, 8 + Math.random() * 24, 6 + Math.random() * 20, 0, 0, 7); x.fill(); }
  // يافطات عربي على الحيطة
  const signs = [['بقالة', '#c9b458', 30, 200, 96, 34], ['ورشة', '#7fb0d8', 132, 232, 88, 30], ['قهوة', '#e08a4a', 40, 96, 80, 30], ['مخبز', '#d9d2c4', 140, 148, 92, 32]];
  for (const [word, col, sx, sy, sw, sh] of signs) {
    x.fillStyle = 'rgba(12,12,14,.85)'; x.fillRect(sx - 3, sy - 3, sw + 6, sh + 6);
    x.fillStyle = col; x.fillRect(sx, sy, sw, sh);
    x.fillStyle = '#1a1510';
    x.font = 'bold 22px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(word, sx + sw / 2, sy + sh / 2 + 1);
  }
  // كابلات مكشوفة
  x.strokeStyle = 'rgba(20,20,22,.75)'; x.lineWidth = 3;
  x.beginPath(); x.moveTo(0, 70); x.quadraticCurveTo(70, 120, 150, 84); x.quadraticCurveTo(210, 60, 256, 96); x.stroke();
  x.beginPath(); x.moveTo(0, 300); x.quadraticCurveTo(80, 330, 160, 306); x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function dirtTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  x.fillStyle = '#7d6440'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 240; i++) {
    const g = 58 + Math.random() * 30;
    x.fillStyle = `rgba(${Math.round(g + 24)},${Math.round(g + 8)},${Math.round(g - 10)},.7)`;
    x.beginPath();
    x.ellipse(Math.random() * 512, Math.random() * 512, 8 + Math.random() * 42, 6 + Math.random() * 26, Math.random() * 3, 0, 7);
    x.fill();
  }
  for (let i = 0; i < 850; i++) {
    const g = 64 + Math.random() * 76;
    x.fillStyle = `rgba(${Math.round(g)},${Math.round(g - 6)},${Math.round(g - 18)},.9)`;
    x.beginPath();
    x.arc(Math.random() * 512, Math.random() * 512, .8 + Math.random() * 2.4, 0, 7);
    x.fill();
  }
  for (let i = 0; i < 22; i++) {
    x.strokeStyle = 'rgba(22,18,14,.35)';
    x.lineWidth = 1 + Math.random() * 3;
    x.beginPath();
    const sx = Math.random() * 512;
    x.moveTo(sx, -10);
    x.bezierCurveTo(sx + (Math.random() - .5) * 90, 170, sx + (Math.random() - .5) * 90, 340, sx + (Math.random() - .5) * 60, 522);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 24);
  return t;
}

export function streetTex() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const x = c.getContext('2d');
  // أسفلت غامق — ليل
  x.fillStyle = '#191a1e'; x.fillRect(0, 0, 512, 512);
  // رقع أسفلت بدرجات مختلفة
  for (let i = 0; i < 150; i++) {
    const g = 20 + Math.random() * 20;
    x.fillStyle = `rgba(${g},${g + 1},${g + 4},.85)`;
    x.beginPath();
    x.ellipse(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 44, 8 + Math.random() * 32, Math.random() * 3, 0, 7);
    x.fill();
  }
  // انترلوك غير منتظم — بلوكات بأحجام مختلفة ومفاصل متعرجة (مش شبكة حمام)
  let yy = 0;
  while (yy < 512) {
    const h = 34 + Math.random() * 26;
    let xx = -Math.random() * 60;
    while (xx < 512) {
      const w = 46 + Math.random() * 46;
      const g = 44 + Math.random() * 24;
      x.fillStyle = `rgb(${g},${g + 1},${g + 5})`;
      x.fillRect(xx + 1.5, yy + 1.5, w - 3, h - 3);
      for (let k = 0; k < 6; k++) {
        const gg = Math.round(g + (Math.random() - .5) * 26);
        x.fillStyle = `rgba(${gg},${gg},${gg + 4},.45)`;
        x.fillRect(xx + 2 + Math.random() * (w - 14), yy + 2 + Math.random() * (h - 10), 4 + Math.random() * 14, 3 + Math.random() * 8);
      }
      xx += w;
    }
    yy += h;
  }
  // شروخ
  x.strokeStyle = 'rgba(10,10,12,.34)';
  for (let i = 0; i < 5; i++) {
    x.lineWidth = 1 + Math.random() * 1.4;
    x.beginPath();
    let cx2 = Math.random() * 512, cy2 = Math.random() * 512;
    x.moveTo(cx2, cy2);
    for (let k = 0; k < 6; k++) { cx2 += (Math.random() - .5) * 70; cy2 += (Math.random() - .5) * 70; x.lineTo(cx2, cy2); }
    x.stroke();
  }
  // بقع زيت ووساخ
  x.fillStyle = 'rgba(8,8,10,.32)';
  for (let i = 0; i < 3; i++) { x.beginPath(); x.ellipse(Math.random() * 512, Math.random() * 512, 10 + Math.random() * 18, 8 + Math.random() * 14, Math.random() * 3, 0, 7); x.fill(); }
  // خط أصفر باهت على الأرض
  x.fillStyle = 'rgba(196,164,72,.35)';
  for (let i = 0; i < 512; i += 96) x.fillRect(16, i, 8, 54);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

export function mistTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(190,205,225,.5)');
  gr.addColorStop(1, 'rgba(190,205,225,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function buildProp(type) {
  const g = new THREE.Group();
  g.userData.propType = type;
  switch (type) {
    case 'coverLow':
    case 'coverLowStone':
    case 'coverLowWood': {
      // حيطة واطية: بتحجب النص الواطي وتسدّ الحركة، وتقدر تضرب من فوقها
      const kind = type === 'coverLowStone' ? 'stone' : type === 'coverLowWood' ? 'wood' : 'concrete';
      const cw = kind === 'stone' ? matTex('stone', stoneTex, { roughness: .97 })
        : kind === 'wood' ? mat('#5a4126', { roughness: .95 })
          : matTex('concrete', concreteTex, { roughness: .95 });
      const capC = kind === 'stone' ? '#8a8578' : kind === 'wood' ? '#6d4f2c' : '#8b8578';
      g.add(mesh(B(3.2, 1.02, .34), cw, 0, .51, 0));
      g.add(mesh(B(3.36, .12, .46), mat(capC, { roughness: .95 }), 0, 1.08, 0));
      if (kind !== 'stone') g.add(mesh(B(3.24, .06, .36), mat('#4a4438'), 0, .55, 0));
      break;
    }
    case 'sandbags': {
      const bag = mat('#9c8a63', { roughness: .98 });
      const bag2 = mat('#8b7a55', { roughness: .98 });
      for (let r = 0; r < 3; r++) {
        const n = r === 2 ? 3 : 4;
        for (let i = 0; i < n; i++) {
          const b = mesh(C(.17, .17, .42, 8), (i + r) % 2 ? bag : bag2,
            -0.72 + i * .48 + (r === 1 ? .24 : 0), .1 + r * .19, 0);
          b.rotation.z = Math.PI / 2; b.scale.set(1, 1, .8);
          g.add(b);
        }
      }
      break;
    }
    case 'platform':
    case 'platformStone':
    case 'platformWood': {
      // منصة مرتفعة بمنحدر: اللاعب يطلعها، والأعداء يقفوا فوقها أو تحتها
      const pk = type === 'platformStone' ? 'stone' : type === 'platformWood' ? 'wood' : 'concrete';
      const cw = pk === 'stone' ? matTex('stone', stoneTex, { roughness: .97 })
        : pk === 'wood' ? mat('#5b4227', { roughness: .95 })
          : matTex('concrete', concreteTex, { roughness: .95 });
      const deck = pk === 'stone' ? matTex('stoneDeck', stoneTex, { roughness: .92, color: '#cfc7b6' })
        : mat(pk === 'wood' ? '#6d4f2c' : '#6d675c', { roughness: .92 });
      g.add(mesh(B(7, 2.4, 7), cw, 0, 1.2, 0));
      g.add(mesh(B(7.2, .14, 7.2), deck, 0, 2.4, 0));
      if (pk === 'stone') {
        // حواف حجر بارزة: السطح يقرا حجر مش صندوق
        const edge = mat('#5d584e', { roughness: .95 });
        for (const [ex, ez, ew, ed] of [[0, 3.56, 7.3, .16], [0, -3.56, 7.3, .16], [3.56, 0, .16, 7.3], [-3.56, 0, .16, 7.3]])
          g.add(mesh(B(ew, .3, ed), edge, ex, 2.32, ez));
        // كسر في الزوايا: بلوكات متفاوتة على الوش
        for (const [bx, by, bz, bw2, bh2] of [[3.52, 1.5, 1.2, .1, .5], [-3.52, .9, -1.6, .1, .6], [1.4, 1.9, 3.52, .7, .45], [-1.8, 1.2, -3.52, .9, .4]])
          g.add(mesh(B(bw2, bh2, .1), edge, bx, by, bz));
        // بلاطات متفاوتة على السطح — السطح مش مستوى واحد
        for (const [sx, sz, sw, sd, sh] of [[-2.1, -1.6, 2.4, 1.8, .05], [1.3, -2.2, 2.0, 1.5, .07], [-1.2, 1.9, 2.8, 1.6, .06], [2.2, 1.4, 1.8, 2.0, .04], [0.2, 0.3, 1.6, 1.4, .08]]) {
          const slab = mesh(B(sw, sh, sd), deck, sx, 2.47 + sh / 2, sz);
          slab.rotation.y = (Math.random() - .5) * .08;
          g.add(slab);
        }
      }
      const ramp = mesh(B(3.0, .28, 4.5), deck, 0, 1.1, -5.45);
      ramp.rotation.x = -Math.atan2(2.4, 4.0);
      g.add(ramp);
      const rail = mat('#2f3338', { metalness: .08, roughness: .92 });
      for (const [px, pz, w, d] of [[0, 3.45, 7, .08], [3.45, 0, .08, 7], [-3.45, 0, .08, 7]]) {
        g.add(mesh(B(w, .07, d), rail, px, 3.35, pz));
        g.add(mesh(B(w, .06, d), rail, px, 2.85, pz));
      }
      g.userData.walk = { hx: 3.5, hz: 3.5, top: 2.4, ramp: { z0: -7.6, z1: -3.2, w: 3.0 } };
      break;
    }
    case 'crate': {
      // صندوق الخشب: تكستشر خشب حقيقي (ألواح) بدل اللون المسطح
      const crateMat = oakMaps
        ? new THREE.MeshStandardMaterial({ map: oakMaps.d, normalMap: oakMaps.n, roughness: .92, metalness: 0, color: '#b98d5c' })
        : matTex('wood', woodTex, { roughness: .88 });
      g.add(mesh(B(1.2, 1.2, 1.2), crateMat, 0, .6, 0));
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
    case 'path': {
      // مسار ترابي بحصى — بدل الأسفلت
      const m = new THREE.MeshStandardMaterial({ map: dirtTex(), color: '#6e6a60', roughness: 1, metalness: 0 });
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 46), m);
      pl.rotation.x = -Math.PI / 2;
      pl.position.y = .02;
      pl.receiveShadow = true;
      pl.name = 'dirtPath';
      g.add(pl);
      break;
    }
    case 'fence': {
      // سور مقبرة منخفض (متر ونص) — حديد على قواعد حجرية
      const iron = mat('#191b1f', { metalness: .55, roughness: .6 });
      const base = mat('#4a463d', { roughness: .95 });
      g.add(mesh(B(4, .07, .07), iron, 0, 1.42, 0));
      g.add(mesh(B(4, .05, .05), iron, 0, .62, 0));
      for (let x = -1.8; x <= 1.81; x += .4) {
        g.add(mesh(B(.055, 1.45, .055), iron, x, .75, 0));
        g.add(mesh(B(.08, .08, .08), iron, x, 1.5, 0));
      }
      for (const x of [-1.9, 0, 1.9]) g.add(mesh(B(.3, .34, .3), base, x, .17, 0));
      break;
    }
    case 'curb': {
      const stone = mat('#3d3b36', { roughness: .96 });
      const top = mat('#585449', { roughness: .9 });
      g.add(mesh(B(.34, .16, 2.4), stone, 0, .08, 0));
      g.add(mesh(B(.36, .035, 2.42), top, 0, .17, 0));
      for (let i = -1; i <= 1; i++) g.add(mesh(B(.36, .17, .04), mat('#1b1a18', { roughness: .96 }), 0, .085, i * .8));
      break;
    }
    case 'skyline': {
      // أفق مدينة: سيلويت متنوّع بلون الضباب — الأشكال هي اللي بتقرا مدينة
      const rr = (a, b) => a + Math.random() * (b - a);
      // تدرّج عمق: القريب أغمق والبعيد أفتح شوية — يبان مسافة مش شريط كرتون
      const far = (k) => new THREE.MeshStandardMaterial({ color: new THREE.Color('#4b5260').lerp(new THREE.Color('#8d95a2'), k), roughness: 1, metalness: 0 });
      const spire = new THREE.MeshStandardMaterial({ color: '#6d7480', roughness: 1 });
      for (let side = 0; side < 4; side++) {
        const a = side * Math.PI / 2;
        const dirx = Math.sin(a), dirz = Math.cos(a);
        const cosA = Math.cos(a), sinA = Math.sin(a);
        for (let i = 0; i < 7; i++) {
          const off = -36 + i * 11 + rr(-2, 2);
          const dist = 28 + rr(0, 9);
          const px = dirx * dist + cosA * off;
          const pz = dirz * dist - sinA * off;
          const shade = far(Math.min(1, (dist - 26) / 12));
          const kind = (i + side) % 5;
          if (kind === 0) {
            // برج طويل رفيع + قمة
            const w = 5 + rr(0, 2), h = 24 + rr(0, 12);
            g.add(mesh(B(w, h, w), shade, px, h / 2, pz));
            g.add(mesh(new THREE.ConeGeometry(w * .5, 4, 4), spire, px, h + 2, pz));
          } else if (kind === 1) {
            // مبنى عريض قصير
            const w = 16 + rr(0, 8), d = 10 + rr(0, 4), h = 9 + rr(0, 5);
            g.add(mesh(B(w, h, d), shade, px, h / 2, pz));
          } else if (kind === 2) {
            // قبة
            const w = 11 + rr(0, 4), h = 10 + rr(0, 4);
            g.add(mesh(B(w, h, w), shade, px, h / 2, pz));
            g.add(mesh(new THREE.SphereGeometry(w * .46, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), shade, px, h, pz));
          } else if (kind === 3) {
            // سطح مائل
            const w = 12 + rr(0, 5), h = 12 + rr(0, 6);
            g.add(mesh(B(w, h, w), shade, px, h / 2, pz));
            const roof = mesh(B(w * 1.1, .6, w * 1.1), shade, px, h + 1.6, pz);
            roof.rotation.x = .42; g.add(roof);
          } else {
            // مدرّج: كتلتين فوق بعض
            const w = 13 + rr(0, 4), h = 8 + rr(0, 4);
            g.add(mesh(B(w, h, w), shade, px, h / 2, pz));
            g.add(mesh(B(w * .55, h * 1.3, w * .55), shade, px, h + h * .65, pz));
          }
        }
      }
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
      const leaf = mat('#20301f', { roughness: 1, metalness: 0 });
      const leaf2 = mat('#2a3a26', { roughness: 1, metalness: 0 });
      g.add(mesh(new THREE.ConeGeometry(1.6, 2.2, 10), leaf, 0, 3.1, 0));
      g.add(mesh(new THREE.ConeGeometry(1.25, 1.9, 10), leaf2, 0, 4.2, 0));
      g.add(mesh(new THREE.ConeGeometry(.85, 1.5, 10), leaf, 0, 5.1, 0));
      break;
    }
    case 'ruinColumn': {
      const st = matTex('stoneWarm', stoneTex, { roughness: .97, color: '#c2a684' });
      const dark = mat('#6b665c', { roughness: 1 });
      g.add(mesh(B(1.1, .3, 1.1), dark, 0, .15, 0));
      g.add(mesh(C(.34, .40, 2.6, 12), st, 0, 1.6, 0));
      // راس مكسور
      g.add(mesh(B(.62, .28, .62), st, .04, 3.02, 0));
      g.add(mesh(B(.34, .22, .5), st, -.08, 3.2, .06));
      g.add(mesh(B(.3, .18, .26), st, .12, 3.35, -.08));
      // شقوق
      g.add(mesh(B(.05, 1.1, .05), mat('#3b382f', { roughness: 1 }), .3, 1.5, .18));
      break;
    }
    case 'ruinArch': {
      const st = matTex('stoneWarm', stoneTex, { roughness: .97, color: '#c2a684' });
      g.add(mesh(C(.4, .46, 3.4, 12), st, -1.5, 1.7, 0));
      g.add(mesh(C(.4, .46, 2.4, 12), st, 1.5, 1.2, 0));
      g.add(mesh(B(.9, .3, .9), st, -1.5, .15, 0));
      g.add(mesh(B(.9, .3, .9), st, 1.5, .15, 0));
      g.add(mesh(B(3.9, .45, .8), st, 0, 3.6, 0));
      g.add(mesh(B(1.1, .3, .8), st, 1.1, 3.95, .1));
      break;
    }
    case 'ruinSteps': {
      const st = matTex('stoneWarm', stoneTex, { roughness: .98, color: '#c2a684' });
      g.add(mesh(B(7, .5, 5), st, 0, .25, 0));
      g.add(mesh(B(5.6, .5, 3.8), st, 0, .75, 0));
      g.add(mesh(B(4.2, .5, 2.6), st, 0, 1.25, 0));
      g.add(mesh(B(2.8, .9, 1.4), st, 0, 1.95, 0));
      // حجر مايل ومكسور
      const blk = mat('#8a7355', { roughness: 1 });
      const b1 = mesh(B(.9, .7, .9), blk, 2.6, .55, 2.6); b1.rotation.z = .5; g.add(b1);
      const b2 = mesh(B(1.2, .5, .8), blk, -2.9, .4, 2.2); b2.rotation.y = .6; g.add(b2);
      break;
    }
    case 'rock': {
      // تفصيل أعلى + تشويه أهدى: صخرة مش ورق مطوي
      const geo = new THREE.IcosahedronGeometry(.9, 1);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const s = .86 + Math.random() * .26;
        const y = p.getY(i);
        p.setXYZ(i, p.getX(i) * s, y * (y > 0 ? .74 : .92) * s, p.getZ(i) * s);
      }
      geo.computeVertexNormals();
      // لون أغمق من الرملة شوية — الصخرة الفاتحة كانت بتقرا كورة بلاستيك
      g.add(mesh(geo, mat('#9c8a68', { roughness: 1 }), 0, .62, 0));
      break;
    }
    case 'car': {
      const body = mat('#3d6088', { roughness: .28, metalness: .62 });
      g.add(mesh(B(1.9, .7, 4.2), body, 0, .62, 0));
      g.add(mesh(B(1.7, .62, 2.1), mat('#1b2c42', { roughness: .2, metalness: .6 }), 0, 1.2, -.15));
      const tyre = mat('#141414', { roughness: .95 });
      for (const [x, z] of [[-.95, 1.35], [.95, 1.35], [-.95, -1.35], [.95, -1.35]]) {
        const w = mesh(C(.38, .38, .28, 14), tyre, x, .38, z);
        w.rotation.z = Math.PI / 2;
        g.add(w);
      }
      // فوانيس صغيرة بدل شريط أبيض بعرض العربية — الشريط كان بيخليها علبة
      const lampM = mat('#f2e7c9', { emissive: '#fff2c0', emissiveIntensity: .5 });
      g.add(mesh(B(.34, .14, .06), lampM, -.6, .72, 2.12));
      g.add(mesh(B(.34, .14, .06), lampM, .6, .72, 2.12));
      // زجاج جانبي غامق: العربية تتقرا عربية
      const glass = mat('#101a26', { roughness: .18, metalness: .55 });
      g.add(mesh(B(.03, .34, 1.7), glass, -.86, 1.18, -.15));
      g.add(mesh(B(.03, .34, 1.7), glass, .86, 1.18, -.15));
      break;
    }
    case 'lamp': {
      // عمود معدني فاتح بدل الأسود المصمت — معدنية قليلة عشان يبان في الليل
      const poleMat = mat('#6b6b66', { metalness: .25, roughness: .62 });
      g.add(mesh(C(.075, .095, 4.0, 10), poleMat, 0, 2.0, 0));
      g.add(mesh(C(.16, .16, .12, 10), poleMat, 0, .06, 0));           // قاعدة
      g.add(mesh(C(.06, .06, .5, 8), poleMat, .22, 4.06, 0));           // دراع
      g.add(mesh(B(.34, .1, .24), poleMat, .45, 4.16, 0));
      g.add(mesh(B(.28, .06, .2), new THREE.MeshStandardMaterial({ color: '#fff6da', emissive: '#ffe9a8', emissiveIntensity: 1.6 }), .45, 4.08, 0));
      // بقعة نور دافية على الأرض — من غيرها اللمبة ديكور
      if (!cachePoolTex) {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const x = c.getContext('2d');
        const gr = x.createRadialGradient(64, 64, 2, 64, 64, 62);
        gr.addColorStop(0, 'rgba(255,214,150,1)');
        gr.addColorStop(.35, 'rgba(255,182,104,.72)');
        gr.addColorStop(.72, 'rgba(255,158,80,.24)');
        gr.addColorStop(1, 'rgba(255,150,60,0)');
        x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
        cachePoolTex = new THREE.CanvasTexture(c);
      }
      const pool = new THREE.Mesh(
        new THREE.PlaneGeometry(6.4, 6.4).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: cachePoolTex, transparent: true, opacity: .95, depthWrite: false })
      );
      pool.position.set(.45, .035, 0);
      pool.renderOrder = 2;
      pool.userData.lampPool = true;
      g.add(pool);
      g.userData.lamp = true;   // عشان المحرك يحط النور الحقيقي (PointLight) على العمود
      break;
    }
    case 'building': {
      // تكسير التكرار حسب طول كل وش عشان الشبابيك والأبواب تبان بمقاس حقيقي
      if (!cacheFacade) {
        cacheFacade = facadeTex(); cacheFacade.repeat.set(2.4, 1);
        // أربع درجات لون مختلفة عشان الشارع مايبقاش نفس الحيطة مكررة
        cacheFacadeMats = ['#ffffff', '#aeb6c2', '#9c6a52', '#cfc4ae'].map(c =>
          new THREE.MeshStandardMaterial({ map: cacheFacade, color: c, roughness: .95 }));
        cacheFacadeMat = cacheFacadeMats[0];
        cacheTopMat = mat('#3f3d3a', { roughness: .95 });
        cacheCurbMat = mat('#5a5854', { roughness: .95 });
      }
      const idx = facadeN++ % 4;
      // تنويع بالطوابق مش بمقاس الطابق: ١ / ٢ / ٣ طوابق (كل طابق ٦ متر ثابتة)
      const floors = [2, 1, 3, 1][idx];
      const H = 6 * floors;
      const facadeGeo = new THREE.BoxGeometry(4, H, 10);
      {
        // نمدد الـUV رأسياً بعدد الطوابق عشان الشبابيك تفضل بنفس المقاس
        const uv = facadeGeo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * floors);
        uv.needsUpdate = true;
      }
      const parts = [];
      const push = (geo, material, x, y, z) => parts.push({ geo, material, x, y, z });
      push(facadeGeo, cacheFacadeMats[idx], 0, H / 2, 0);
      // كورنيش فوق
      push(B(4.3, .28, 10.3), cacheTopMat, 0, H + .1, 0);
      // رصيف صغير تحت
      push(B(4.2, .22, 10.2), cacheCurbMat, 0, .11, 0);
      // تفاصيل صغيرة تكسر تكرار الواجهة
      {
        const wood = mat('#3b2a17', { roughness: .95 });
        const dark = mat('#1d1f22', { roughness: .9 });
        const steel = mat('#4a4f55', { metalness: .3, roughness: .7 });
        const damp = dampMat;
        for (const sx of [1, -1]) {
          const fx = sx * 2.02;
          // وصمة رطوبة أسفل الحيطة
          push(B(.02, .95, 9.7), damp, fx, .48, 0);
          if (idx === 0) {          // باب خشب
            push(B(.07, 2.25, 1.12), wood, fx, 1.13, 2.1);
            push(B(.12, .12, 1.34), steel, fx, 2.32, 2.1);
          } else if (idx === 1) {   // شبابيك بشيش خشب
            for (const z of [-2.4, 1.2]) {
              push(B(.06, 1.05, .62), wood, fx, 4.15, z);
              push(B(.06, 1.05, .62), wood, fx, 4.15, z + .66);
            }
          } else if (idx === 2) {   // تكييف
            push(B(.44, .38, .52), steel, fx + sx * .22, 4.5, -1.8);
            push(B(.5, .05, .1), dark, fx + sx * .22, 4.28, -1.8);
          } else {                  // ماسورة نازلة
            push(C(.042, .042, 5.4, 8), mat('#3a3e42', { metalness: .35, roughness: .7 }), fx + sx * .05, 2.7, 4.2);
          }
        }
      }
      // دمج هندسة المبنى في مجسم واحد لكل خامة — بيقلل نداءات الرسم كتير
      try { mergeParts(g, parts); }
      catch (e) { for (const pt of parts) g.add(mesh(pt.geo, pt.material, pt.x, pt.y, pt.z)); }
      break;
    }
    case 'signShop': { g.add(buildSign('بقالة', '#d8c26a', '#241a08')); break; }
    case 'signWork': { g.add(buildSign('ورشة', '#6f9fc0', '#0b1620')); break; }
    case 'signCafe': { g.add(buildSign('قهوة', '#c8763a', '#1a0f06')); break; }
    case 'signBakery': { g.add(buildSign('مخبز', '#cfc7b4', '#241d12')); break; }
    case 'balcony': {
      const metal = mat('#454b52', { metalness: .35, roughness: .62 });
      const slab = mat('#4a443c', { roughness: .95 });
      g.add(mesh(B(2.6, .12, .8), slab, 0, 3.1, .4));
      for (let i = 0; i < 10; i++) g.add(mesh(B(.022, .9, .022), metal, -1.24 + i * .275, 3.6, .78));
      g.add(mesh(B(2.6, .04, .04), metal, 0, 4.04, .78));
      g.add(mesh(B(2.6, .03, .03), metal, 0, 3.32, .78));
      // شبك تحت الدرابزين
      g.add(mesh(B(2.6, .44, .015), mat('#2a2d30', { roughness: .9, transparent: true, opacity: .38 }), 0, 3.58, .77));
      break;
    }
    case 'clothesline': {
      const rope = mat('#6f6858', { roughness: .95 });
      const line = mesh(C(.035, .035, 7, 6), rope, 0, 3.55, 0);
      line.rotation.z = Math.PI / 2;
      g.add(line);
      // هدوم على الحبل: صغيرة ومايلة وبلون غامق — مش مستطيلات فاتحة طايرة في الهوا
      const cloths = [['#8d9aab', -.95, .52, .6, .12], ['#9a4f42', .35, .46, .52, -.16], ['#b3ab97', 1.45, .5, .56, .09], ['#5d7466', 2.4, .44, .5, -.1]];
      for (const [col, x, w, h, tilt] of cloths) {
        const p = mesh(B(w, h, .02, 2, 3, 1), mat(col, { roughness: .96 }), x, 3.55 - h / 2 - .04, 0);
        p.rotation.y = .05 + tilt * .5;
        p.rotation.x = tilt;
        p.rotation.z = tilt * .35;
        g.add(p);
      }
      break;
    }
    case 'alleyLamp': {
      const metal = mat('#2c2e30', { metalness: .7, roughness: .45 });
      g.add(mesh(B(.34, .42, .06), metal, 0, 3.0, .02));
      g.add(mesh(B(.12, .12, .5), metal, 0, 3.1, .25));
      g.add(mesh(C(.26, .16, .3, 12), metal, 0, 2.95, .5));
      const bulb = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff9d3d', emissiveIntensity: 3.2 });
      g.add(mesh(new THREE.SphereGeometry(.14, 10, 8), bulb, 0, 2.8, .5));
      g.userData.lamp = true;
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
// الشبح: مادة داكنة مش مضيئة — بيبان من شكله وحركته في الضلمة، مش من لونه
const ghostMat = () => {
  const m = new THREE.MeshStandardMaterial({
    color: '#a9b7c9', transparent: true, opacity: .40, roughness: 1,
    metalness: 0, depthWrite: false
  });
  m.userData.ghost = true;
  return m;
};
const ghostHaloMat = (o) => {
  const m = new THREE.MeshBasicMaterial({ color: '#5d6d80', transparent: true, opacity: o, depthWrite: false, fog: true });
  m.userData.ghost = true;
  return m;
};

export function buildGhost() {
  const g = new THREE.Group();
  const m = ghostMat();
  const body = mesh(C(.34, .58, 1.5, 14), m, 0, .95, 0);
  g.add(body);
  g.add(mesh(new THREE.SphereGeometry(.34, 16, 12), m, 0, 1.85, 0));
  const eye = new THREE.MeshStandardMaterial({ color: '#10151c', emissive: '#8fa6bd', emissiveIntensity: .45 });
  g.add(mesh(new THREE.SphereGeometry(.06, 8, 8), eye, -.12, 1.9, .29));
  g.add(mesh(new THREE.SphereGeometry(.06, 8, 8), eye, .12, 1.9, .29));
  for (const s of [-1, 1]) {
    const arm = mesh(C(.07, .05, .9, 8), m, s * .38, 1.15, .12);
    arm.rotation.z = s * .35;
    g.add(arm);
  }
  // ذيل بيتلاشى تحت + هالة ناعمة واحدة — مش كورة زرقا
  const wisp = mesh(new THREE.ConeGeometry(.52, 1.5, 16, 1, true), ghostHaloMat(.07), 0, .78, 0);
  wisp.rotation.x = Math.PI;
  g.add(wisp);
  const aura = mesh(new THREE.SphereGeometry(.56, 16, 12), ghostHaloMat(.03), 0, 1.2, 0);
  aura.scale.set(1, 1.2, 1);
  g.add(aura);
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

// مجسم السلاح في إيد اللاعب — كل سلاح له شكل مختلف
export function buildWeaponMesh(type) {
  const g = new THREE.Group();
  // gunmetal غامق — السلاح أغمق حاجة على الشخص (سطوع ~٤٠-٤٥) مش بلاستيك فاتح
  const dark = new THREE.MeshStandardMaterial({ color: '#22262b', metalness: .1, roughness: .9, emissive: '#101418', emissiveIntensity: .3 });
  const metal = new THREE.MeshStandardMaterial({ color: '#3a4149', metalness: .45, roughness: .45, emissive: '#12161a', emissiveIntensity: .28 });
  const wood = new THREE.MeshStandardMaterial({ color: '#4a3220', metalness: .05, roughness: .9, emissive: '#1a1008', emissiveIntensity: .3 });
  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    g.add(m);
    return m;
  };
  const tube = (r, len, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
    m.rotation.x = Math.PI / 2;
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  if (type === 'rifle') {
    box(.06, .075, .52, dark, 0, 0, .04);
    tube(.016, .28, metal, 0, .012, .42);
    box(.05, .15, .08, dark, 0, -.1, .02);
    box(.055, .09, .17, wood, 0, -.01, -.28);
  } else if (type === 'smg') {
    box(.062, .08, .34, dark, 0, 0, 0);
    tube(.014, .13, metal, 0, .012, .24);
    box(.045, .21, .07, metal, 0, -.13, .03);
    box(.05, .06, .14, dark, 0, 0, -.2);
  } else if (type === 'shotgun') {
    box(.065, .08, .64, wood, 0, 0, .06);
    tube(.021, .52, metal, 0, .045, .34);
    box(.05, .09, .2, wood, 0, -.02, -.28);
    box(.055, .07, .1, dark, 0, -.01, -.02);
  } else if (type === 'sniper') {
    box(.055, .07, .6, dark, 0, 0, .06);
    tube(.013, .5, metal, 0, .012, .46);
    const sc = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .24, 12), metal);
    sc.rotation.x = Math.PI / 2; sc.position.set(0, .085, .04); g.add(sc);
    box(.05, .14, .08, dark, 0, -.1, 0);
    box(.055, .09, .18, wood, 0, -.01, -.3);
  } else if (type === 'sword') {
    box(.03, .09, .8, metal, 0, .02, .3);
    box(.05, .05, .18, wood, 0, -.02, -.16);
    box(.14, .04, .05, metal, 0, .02, -.05);
  } else {
    box(.055, .07, .24, dark, 0, 0, 0);
    box(.05, .13, .06, dark, 0, -.085, -.02);
  }
  return g;
}
