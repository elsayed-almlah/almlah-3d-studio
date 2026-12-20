// ورشة المجسمات — محرك واحد: مجسمات + شخصيات + مشاهد + حياة + ألعاب.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { clone as cloneSkeleton } from 'three/addons/utils/SkeletonUtils.js';
import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
import { parse, COLORS } from './parser.js';
import { makeAsset, engines } from './engine/registry.js';
import { pbr } from './engine/pbr.js';
import { initTree } from './tree.js';
import { textToGLB, imagesToGLB, parseBatchPrompts } from './ai.js';
import { saveBlob, projects, migrate } from './io.js';
import { buildProp, PROP_NAMES, animateCreature, skyTexture } from './game/models.js';
import { rbox } from './engine/kit.js';
import { assets, newId } from './game/store.js';
import { route, CHAR_NAMES } from './router.js';
import { LIGHT, GROUND } from './env.js';
import { makeCharacter, makeWalker, updateWalker, makePerson, makeCivilian, makeHF } from './chars.js';
import { duneGround, dustField, updateDust, shrub, palm } from './live.js';
import { chimneySmoke, laundryLine, palmSway } from './life.js';
import { GameRuntime } from './game/runtime.js';
import { exportGameHTML } from './game/export.js';

const $ = s => document.querySelector(s);
const say = (t, bad) => { const m = $('#msg'); m.textContent = t; m.className = bad ? 'bad show' : 'show'; clearTimeout(say.t); say.t = setTimeout(() => m.className = '', 4500); };
const coarse = matchMedia('(pointer:coarse)').matches;

const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: !coarse });
R.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 2));
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
R.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(45, 1, .1, 6000);
const ctl = new OrbitControls(cam, R.domElement);
ctl.enableDamping = true; ctl.maxPolarAngle = Math.PI * .495;
const hemi = new THREE.HemisphereLight('#fff5e0', '#202020', .55); scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff1d6', 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(coarse ? 1024 : 2048, coarse ? 1024 : 2048);
sun.shadow.bias = -.0005; sun.shadow.normalBias = .05;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: '#c9b083', roughness: 1 }));
ground.receiveShadow = true; ground.position.y = -.01; scene.add(ground);
let dunes = null;
const grid = new THREE.GridHelper(400, 80, 0xd4af37, 0x3a3320);
grid.material.opacity = .5; grid.material.transparent = true; grid.position.y = .01; scene.add(grid);

const world = new THREE.Group(); scene.add(world);
const root = new THREE.Group(); root.name = 'المشهد'; world.add(root);

const state = {
  env: { light: 'day', ground: 'sand', fog: .12, size: 70 },
  items: [], sel: null, playing: false, live: true
};

function fit() {
  const m = $('main');
  R.setSize(m.clientWidth, m.clientHeight, false);
  cam.aspect = m.clientWidth / Math.max(1, m.clientHeight);
  cam.updateProjectionMatrix();
}
new ResizeObserver(fit).observe($('main')); fit();

// ---------- البيئة ----------
function applyEnv() {
  const L = LIGHT[state.env.light] || LIGHT.day;
  const skyKey = state.env.light + '|' + L.sky + '|' + L.horizon;
  if (!applyEnv._sky || applyEnv._skyKey !== skyKey) {
    applyEnv._sky = skyTexture(L.sky, L.horizon);
    applyEnv._skyKey = skyKey;
  }
  scene.background = applyEnv._sky;
  const far = Math.max(60, state.env.size * (2.2 - state.env.fog * 1.4));
  scene.fog = new THREE.Fog(new THREE.Color(L.fog), Math.max(8, far * .3), far);
  hemi.intensity = L.hemi; hemi.color.set(L.color);
  sun.intensity = L.sun; sun.color.set(L.color);
  const g = GROUND[state.env.ground] || GROUND.sand;
  const showGround = !!g.color;
  ground.visible = showGround && !g.dunes;
  if (showGround && g.color) ground.material.color.set(g.color);
  ground.scale.set(600, 1, 600);
  grid.visible = showGround && !g.dunes;
  if (g.dunes) {
    if (!dunes) { dunes = duneGround(560, 34, 4); dunes.material.userData.paint = 0; world.add(dunes); }
    dunes.visible = true;
    dunes.material.color.set(L.sky === '#05060c' ? '#8d7f63' : '#ffffff');
  } else if (dunes) dunes.visible = false;
  const s = Math.max(30, state.env.size);
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: s * 6 + 300 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.position.set(s * .45, s * .9, -s * .85);
  sun.target.position.set(0, 0, 0);
}

// ---------- إدارة المشهد ----------
const tree = initTree({ $, scene, getModel: () => root, say, onStruct: () => mark() });
const mark = () => { state.items.forEach(i => { if (i.asset) i.asset.edited = 1; }); };

function disposeObj(o) { o.traverse(m => { if (m.isMesh) { m.geometry && m.geometry.dispose(); } }); }

function itemRadius(it) {
  if (it.rad) return it.rad;
  const b = new THREE.Box3().setFromObject(it.obj);
  const s = b.getSize(new THREE.Vector3());
  it.rad = Math.max(.6, Math.hypot(s.x, s.z) / 2);
  return it.rad;
}

function placeFree(it) {
  if (!state.items.length) { it.obj.position.set(0, 0, 0); return; }
  const r = itemRadius(it);
  for (let ring = 1; ring <= 14; ring++) {
    const Rr = ring * 2.5;
    for (let a = 0; a < 14; a++) {
      const ang = (a / 14) * Math.PI * 2;
      const x = Math.cos(ang) * Rr, z = Math.sin(ang) * Rr;
      const ok = state.items.every(o => o === it || Math.hypot(o.obj.position.x - x, o.obj.position.z - z) > r + itemRadius(o) + .4);
      if (ok) { it.obj.position.set(x, 0, z); return; }
    }
  }
  it.obj.position.set(0, 0, 0);
}

function seatItem(it) {
  it.obj.updateMatrixWorld(true);
  if (it.obj.userData && it.obj.userData.isPerson) return; // الشخص بيتظبط على الأرض في fitPerson بقياس السكيننج
  const box = new THREE.Box3().setFromObject(it.obj);
  if (!isFinite(box.min.y)) return;
  it.obj.position.y -= box.min.y;
  it.obj.updateMatrixWorld(true);
}

function refresh() { tree.render(); info(); syncDims(); }

function addItem(obj, name, meta = {}) {
  obj.name = name || obj.name || 'مجسم';
  obj.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  root.add(obj);
  const it = { obj, name: obj.name, kind: meta.kind || 'model', asset: meta.asset || null, base: null };
  obj.updateMatrixWorld(true);
  it.base = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3()).max(new THREE.Vector3(.001, .001, .001));
  state.items.push(it);
  placeFree(it);
  seatItem(it);
  state.sel = it;
  refresh();
  return it;
}

function removeItem(it) {
  if (!it) return;
  const i = state.items.indexOf(it);
  if (i >= 0) state.items.splice(i, 1);
  it.obj.removeFromParent();
  disposeObj(it.obj);
  if (state.sel === it) state.sel = null;
}

function clearScene() {
  for (const it of [...state.items]) removeItem(it);
  state.items = []; state.sel = null;
  refresh();
}

function setScene(obj, name, meta) {
  clearScene();
  return addItem(obj, name, meta);
}

function selItem() { return state.sel && state.sel.obj.parent === root ? state.sel : null; }

function itemOf(node) {
  let o = node;
  while (o && o.parent !== root) o = o.parent;
  return o ? state.items.find(i => i.obj === o) || null : null;
}

function targets() {
  const sn = tree.selectedNodes();
  if (sn.length) { const s = [...new Set(sn.map(itemOf).filter(Boolean))]; if (s.length) return s; }
  const s = selItem();
  return s ? [s] : state.items.slice();
}

function sceneBase() {
  const b = new THREE.Box3().setFromObject(root);
  if (b.isEmpty()) return new THREE.Vector3(1, 1, 1);
  return b.getSize(new THREE.Vector3()).max(new THREE.Vector3(.001, .001, .001));
}

let follow = null;
let houseBoxes = [];

function personPoint(obj) {
  let p = null;
  obj.traverse(n => { if (!p && n.isSkinnedMesh) p = n.getWorldPosition(new THREE.Vector3()); });
  if (!p) obj.traverse(n => { if (!p && n.isMesh) p = n.getWorldPosition(new THREE.Vector3()); });
  if (!p) p = obj.getWorldPosition(new THREE.Vector3());
  return p;
}

function frame() {
  follow = null;
  const box = new THREE.Box3().setFromObject(root);
  const empty = box.isEmpty();
  const size = empty ? new THREE.Vector3(12, 4, 12) : box.getSize(new THREE.Vector3());
  const c = empty ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
  const m = Math.max(size.x, size.y, size.z, 3), d = m * 0.92 + 4.2;
  ctl.target.set(c.x, Math.max(.9, c.y * .55), c.z);
  cam.position.set(c.x + d * .42, Math.max(2.2, c.y + d * .3), c.z + d * .95);
  ctl.maxDistance = d * 8; ctl.update();
}

function framePerson() {
  const isPerson = it => /^شخص/.test(it.name || '');
  const people = state.items.filter(isPerson);
  const viewDir = cam.position.clone().sub(ctl.target).normalize();
  if (people.length) {
    people.sort((a, b) => personPoint(b.obj).dot(viewDir) - personPoint(a.obj).dot(viewDir));
  }
  const list = people.length ? people : state.items.slice().sort((a, b) => {
    const ba = new THREE.Box3().setFromObject(a.obj), bb = new THREE.Box3().setFromObject(b.obj);
    const sa = ba.getSize(new THREE.Vector3()), sb = bb.getSize(new THREE.Vector3());
    return (sb.x * sb.y * sb.z) - (sa.x * sa.y * sa.z);
  });
  if (!list.length) { say('مفيش عنصر أقرّب له', 1); return; }
  const t = list[0];
  const person = isPerson(t);
  let box = null, c, h, w;
  if (person) {
    // مركز الشخص وطوله من قياس السكيننج الحقيقي (userData.box)
    const ub = t.obj.userData.box;
    const p0 = t.obj.getWorldPosition(new THREE.Vector3());
    if (ub) { c = p0.clone().add(ub.c); h = ub.h; }
    else {
      const b = new THREE.Box3().setFromObject(t.obj);
      c = b.getCenter(new THREE.Vector3()); h = Math.max(1.2, b.getSize(new THREE.Vector3()).y);
    }
    w = .6;
  } else {
    box = new THREE.Box3().setFromObject(t.obj);
    c = box.getCenter(new THREE.Vector3());
    const sz = box.getSize(new THREE.Vector3());
    h = Math.max(.4, sz.y); w = Math.max(sz.x, sz.z, .4);
  }
  const groundY = person ? (t.obj.userData.box ? c.y - h / 2 : 0) : 0;
  const target = person ? new THREE.Vector3(c.x, groundY + h * .5, c.z) : c.clone();

  const ray = new THREE.Raycaster();
  const dirs = [[0, 1], [.8, .8], [-.8, .8], [1, .1], [-1, .1], [0, -1]];
  const dists = person ? [Math.max(4.4, h * 2.6), Math.max(5.6, h * 3.3), Math.max(6.8, h * 4.0)] : [Math.max(7, Math.max(w, h) * 1.8), Math.max(5, Math.max(w, h) * 1.3)];
  const clearFrom = pos => {
    const dir = target.clone().sub(pos), len = dir.length();
    ray.set(pos, dir.normalize()); ray.far = Math.max(.2, len - .4); ray.near = 0;
    const hits = ray.intersectObjects(root.children, true).filter(o => {
      let n = o.object; while (n) { if (n === t.obj) return false; n = n.parent; }
      return true;
    });
    if (hits.length) return false;
    // نتأكد إن الكاميرا نفسها مش جوّه حيطة: نرمي أشعة قصيرة في الاتجاهات الستة
    const axes = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
    for (const a of axes) {
      ray.set(pos, new THREE.Vector3(a[0], a[1], a[2])); ray.near = 0; ray.far = 1.1;
      const near = ray.intersectObjects(root.children, true).filter(o => {
        let n = o.object; while (n) { if (n === t.obj) return false; n = n.parent; }
        return true;
      });
      if (near.length) return false;
    }
    return true;
  };
  let camPos = null;
  const heights = person ? [.15, .35] : [.55, .9];
  for (const d of dists) {
    for (const [dx, dz] of dirs) {
      for (const hf of heights) {
        const pos = new THREE.Vector3(c.x + dx * d, person ? groundY + 1.55 : c.y + Math.max(2.5, h * hf), c.z + dz * d);
        if (clearFrom(pos)) { camPos = pos; break; }
      }
      if (camPos) break;
    }
    if (camPos) break;
  }
  if (!camPos) camPos = new THREE.Vector3(c.x, c.y + h * .6, c.z + (person ? 3.2 : 8));
  ctl.target.copy(target);
  cam.position.copy(camPos);
  ctl.maxDistance = 300; ctl.update();
  // نوقّف الشخص عشان اللقطة تفضل عليه (بدل ما يمشي ويخرج من الكادر)
  if (person) { t.walk = null; if (t.anim && t.anim.play) t.anim.play('Idle'); }
  follow = null;
  say('لقطة قريبة على ' + (t.name || 'العنصر'));
}

function info() {
  const t = selItem();
  const ub = t && t.obj && t.obj.userData && t.obj.userData.box;
  const s = (ub && ub.w) ? new THREE.Vector3(ub.w, ub.h, ub.d) : new THREE.Box3().setFromObject(t ? t.obj : root).getSize(new THREE.Vector3());
  let tri = 0;
  (t ? t.obj : root).traverse(m => { if (m.isMesh) { const g = m.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  const n = state.items.length;
  $('#hud').textContent = `${t ? t.name + ' — ' : 'المشهد — '}${s.x.toFixed(1)}×${s.y.toFixed(1)}×${s.z.toFixed(1)} م | مثلثات: ${Math.round(tri).toLocaleString('ar-EG')}${n > 1 ? ' | عناصر: ' + n.toLocaleString('ar-EG') : ''}`;
}

function syncDims() {
  const t = selItem();
  const obj = t ? t.obj : root;
  const base = t ? t.base : sceneBase();
  for (const [k, ax] of [['W', 'x'], ['H', 'y'], ['D', 'z']]) $('#' + k).value = (base[ax] * obj.scale[ax]).toFixed(2);
}

function applyDims() {
  const t = selItem();
  const obj = t ? t.obj : root;
  const base = t ? t.base : sceneBase();
  for (const [k, ax] of [['W', 'x'], ['H', 'y'], ['D', 'z']]) {
    const v = parseFloat($('#' + k).value);
    if (v > 0) obj.scale[ax] = v / base[ax];
  }
  if (t) seatItem(t);
  info();
}

function matsOf(obj) {
  const a = new Set();
  (obj || root).traverse(m => { if (m.isMesh) [].concat(m.material).forEach(x => a.add(x)); });
  return [...a];
}

function paintSet() {
  const sn = tree.selectedNodes();
  if (sn.length) {
    const a = [...new Set(sn.flatMap(n => { const r = []; n.traverse(m => m.isMesh && r.push(...[].concat(m.material))); return r; }))];
    if (a.length) return a;
  }
  const t = selItem();
  return matsOf(t ? t.obj : root);
}

const clock = new THREE.Clock();
R.setAnimationLoop(() => {
  if (document.body.dataset.tab === 'game' || state.playing) return;
  const dt = Math.min(.05, clock.getDelta());
  if (state.live) {
    const sa = performance.now() / 1000 * 0.012;
    sun.position.set(Math.cos(sa) * 42, 32, Math.sin(sa) * 42);
    for (const it of state.items) {
      if (it.anim && it.anim.mixer) it.anim.mixer.update(dt);
      if (it.walk) {
        updateWalker(it, dt);
        if (houseBoxes.length) {
          const p = it.obj.position;
          for (const b of houseBoxes) {
            const dx = p.x - b.x, dz = p.z - b.z;
            if (Math.abs(dx) < b.rx && Math.abs(dz) < b.rz) {
              const ox = b.rx - Math.abs(dx), oz = b.rz - Math.abs(dz);
              if (ox < oz) p.x = b.x + Math.sign(dx || 1) * b.rx;
              else p.z = b.z + Math.sign(dz || 1) * b.rz;
            }
          }
        }
      }
      if (it.obj.userData.tick) it.obj.userData.tick(performance.now() / 1000, dt);
      if (follow && follow.item === it) { const p = personPoint(it.obj); p.y += .9; ctl.target.copy(p); cam.position.copy(p).add(follow.off); }
      if (it.obj.userData.floats || it.obj.userData.wings) animateCreature(it.obj, performance.now() / 1000, !!it.walk);
    }
    if (dust) updateDust(dust, dt);
  }
  tree.update();
  ctl.autoRotate = $('#rot').checked;
  ctl.update();
  R.render(scene, cam);
});

let dust = null;
function ensureDust(on) {
  if (on && !dust) { dust = dustField({ count: 150, size: 120, height: 14 }); world.add(dust); }
  if (dust) dust.visible = !!on;
}

// ---------- بناء المحتوى ----------
const EN = {
  tree: 'nature.tree', rock: 'nature.rock', terrain: 'nature.terrain', water: 'nature.water',
  house: 'arch.house', building: 'arch.building', room: 'arch.interior', vehicle: 'vehicle',
  furn: 'furn', road: 'infra.road', bridge: 'infra.bridge', city: 'city.city', world: 'city.world'
};

function paramsFromParsed(s) {
  const P = { seed: 1 + Math.floor(Math.random() * 99), color: s.color, floors: s.floors || undefined, length: s.length || undefined, lanes: s.lanes || undefined, blocks: s.blocks || undefined, kind: s.kind, species: s.species, curve: s.curve };
  if (s.size) { P.height = s.size; P.size = s.size; }
  return P;
}

function addEngine(id, params, name) {
  const obj = makeAsset(id, params);
  return addItem(obj, name, { kind: 'model', asset: { engine: id, params } });
}

async function addCharacter(type, opts = {}) {
  const c = await makeCharacter(type);
  const it = addItem(c.obj, opts.name || CHAR_NAMES[type] || 'شخصية', { kind: 'character' });
  if (c.mixer) it.anim = { mixer: c.mixer, acts: c.acts, play: c.play };
  it.charType = type;
  if (opts.walk) makeWalker(it, opts.walk);
  return it;
}

function addProp(type) {
  return addItem(buildProp(type), PROP_NAMES[type] || type, { kind: 'prop' });
}

// مشهد كامل من جملة واحدة
async function buildScene(kind) {
  clearScene();
  if (kind === 'desert') { await desertScene(); }
  else if (kind === 'village') { await villageScene(); }
  else if (kind === 'room' || kind === 'bedroom' || kind === 'kitchen') {
    addEngine('arch.interior', { kind: kind === 'bedroom' ? 'bedroom' : kind === 'kitchen' ? 'kitchen' : 'living' }, kind === 'bedroom' ? 'غرفة نوم' : kind === 'kitchen' ? 'مطبخ' : 'غرفة معيشة');
    state.env.light = 'day'; state.env.ground = 'stone'; state.env.fog = .05; syncEnv();
  } else if (kind === 'house') {
    addEngine('arch.house', { floors: 2, color: '#efe8da' }, 'منزل');
    addProp('car'); addProp('tree'); addProp('lamp');
    state.env.light = 'day'; state.env.ground = 'grass'; state.env.fog = .1; syncEnv();
  } else if (kind === 'street') {
    addEngine('infra.road', { length: 120, lanes: 2 }, 'شارع');
    addProp('car'); addProp('car'); addProp('lamp'); addProp('lamp'); addProp('tree'); addProp('tree');
    state.env.light = 'dusk'; state.env.ground = 'asphalt'; state.env.fog = .12; syncEnv();
  } else if (kind === 'city') {
    addEngine('city.city', { blocks: 3, seed: 9 }, 'مدينة');
    state.env.light = 'day'; state.env.ground = 'asphalt'; state.env.fog = .1; syncEnv();
  } else if (kind === 'garden') {
    for (let i = 0; i < 5; i++) addEngine('nature.tree', { height: 7 + i, seed: i + 3 }, 'شجرة');
    addEngine('nature.rock', { size: 1.4 }, 'صخرة'); addProp('lamp');
    state.env.light = 'day'; state.env.ground = 'grass'; state.env.fog = .08; syncEnv();
  } else if (kind === 'arena') {
    for (let i = 0; i < 4; i++) addProp('wall');
    addProp('pillar'); addProp('crate'); addProp('barrel');
    state.env.light = 'dusk'; state.env.ground = 'sand'; state.env.fog = .18; syncEnv();
  } else if (kind === 'world') {
    addEngine('city.world', { seed: 6 }, 'عالم');
    state.env.light = 'day'; state.env.ground = 'none'; state.env.fog = .1; syncEnv();
  }
  frame(); refresh();
  say('تم بناء المشهد');
}

// صحراء حقيقية: كثبان + بيوت + نخيل + ناس بتمشي + غبار
async function desertScene() {
  state.env.light = 'day'; state.env.ground = 'sand'; state.env.fog = .14; state.env.size = 90;
  syncEnv();
  const variants = [
    { w: 13, d: 10, floors: 1, roof: 'gable', color: '#efe6d2' },
    { w: 11, d: 9, floors: 2, roof: 'gable', color: '#e8dcc4' },
    { w: 9, d: 8, floors: 1, roof: 'flat', color: '#d9c7a4' },
    { w: 15, d: 11, floors: 2, roof: 'flat', color: '#efe8da' },
    { w: 10, d: 9, floors: 1, roof: 'gable', color: '#e2d3b4' }
  ];
  for (let i = 0; i < variants.length; i++) {
    const a = (i / variants.length) * Math.PI * 2 + .35;
    const r = 14 + (i % 2) * 5;
    const it = addEngine('arch.house', variants[i], 'بيت ' + (i + 1));
    it.obj.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    it.obj.rotation.y = -a + Math.PI / 2;
    it.rad = null;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + .15, r = 7 + (i % 3) * 3;
    const it = addItem(palm(6 + (i % 3)), 'نخلة', { kind: 'model' });
    it.obj.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    it.obj.rotation.y = a;
    palmSway(it.obj);
  }
  for (let i = 0; i < 4; i++) addItem(shrub(1 + (i % 2) * .4), 'شجيرة', { kind: 'prop' });
  const spots = [[0, 10], [6, 9], [-6, 9.5], [2.5, 12], [10, 11], [-10.5, 12.5]];
  const kinds = ['m', 'f', 'm', 'f', 'm'];
  // ٦ أشخاص واقعيين من HumanForge: مشي حقيقي، واحد منهم بيجري
  const hfKeys = ['m1', 'f1', 'm2', 'f2', 'm3', 'm2'];
  const preview = new URLSearchParams(location.search).has('rpm');
  for (let i = 0; i < spots.length; i++) {
    try {
      let p;
      if (preview) p = await makeCivilian(kinds[i % kinds.length] === 'f' ? 'f' : 'm');
      else {
        try { p = await makeHF(hfKeys[i], { talk: i % 3 === 0, garment: i === 5 ? '#2f4f6f' : null }); }
        catch (eHF) { p = await makePerson({ kind: kinds[i % kinds.length] === 'f' ? 'w' : 'm' }); }
      }
      if (preview) p.obj.userData.talk = (i % 2 === 0);
      const it = addItem(p.obj, 'شخص ' + (i + 1), { kind: 'model', anim: p });
      it.anim = p;
      makeWalker(it, { radius: 2.6 + (i % 3) * 1.3, speed: 0.95 + (i % 2) * 0.15, phase: i * 1.1, cx: spots[i][0], cz: spots[i][1] });
      if (i === 2) { p.play('run'); it.walk.speed = 2.5; it.walk.radius = 4.4; }
    } catch (e) {
      try {
        const it = await addCharacter(i === 4 ? 'zombie' : 'soldier', { name: 'شخص ' + (i + 1), walk: { radius: 3.2, speed: 1.15, phase: i * 1.3, cx: spots[i][0], cz: spots[i][1] } });
        it.obj.scale.setScalar(1.5); brightenChar(it.obj);
      } catch (e2) { say('تعذر تحميل شخصية — كمّلت المشهد بدونها', 1); }
    }
  }
  houseBoxes = state.items.filter(it => /^بيت/.test(it.name || '')).map(it => {
    const b = new THREE.Box3().setFromObject(it.obj), c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    return { x: c.x, z: c.z, rx: sz.x / 2 + .45, rz: sz.z / 2 + .45 };
  });
  // حياة القرية: دخان من المداخن + حبل هدوم
  const houses = state.items.filter(it => /^بيت/.test(it.name || ''));
  houses.forEach((h, i) => {
    const b = new THREE.Box3().setFromObject(h.obj);
    const c = b.getCenter(new THREE.Vector3());
    const top = b.max.y - 0.35;
    const sm = chimneySmoke(c.x, c.z, top, { count: 8 });
    sm.userData.isLife = true;
    scene.add(sm);
    state.items.push({ obj: sm, name: 'دخان', kind: 'prop', rad: null });
  });
  if (houses.length >= 2) {
    const b1 = new THREE.Box3().setFromObject(houses[0].obj);
    const b2 = new THREE.Box3().setFromObject(houses[1].obj);
    const c1 = b1.getCenter(new THREE.Vector3()), c2 = b2.getCenter(new THREE.Vector3());
    const dirv = new THREE.Vector3().subVectors(c2, c1).normalize();
    const p1 = c1.clone().addScaledVector(dirv, 7.5), p2 = c2.clone().addScaledVector(dirv, -7.5);
    const line = laundryLine(p1.x, p1.z, p2.x, p2.z, 2.8);
    line.userData.isLife = true;
    scene.add(line);
    state.items.push({ obj: line, name: 'حبل هدوم', kind: 'prop', rad: null });
  }
  ensureDust(true);
  state.items.forEach(it => { it.rad = null; });
  frame(); refresh();
}

function brightenChar(o){try{o.traverse(n=>{if(!n.isMesh)return;const ms=Array.isArray(n.material)?n.material:[n.material];ms.forEach(m=>{if(!m||!m.color)return;const c=m.color;if(c.r*0.3+c.g*0.6+c.b*0.1<0.34){c.setHex(0xd9cbb0);}m.roughness=0.9;});});}catch(e){}}
async function villageScene() {
  state.env.light = 'day'; state.env.ground = 'grass'; state.env.fog = .1; state.env.size = 80;
  syncEnv();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const it = addEngine('arch.house', { floors: 1 + (i % 2), color: ['#efe8da', '#d8c9a8', '#e2d3b4'][i % 3] }, 'بيت ' + (i + 1));
    it.obj.position.set(Math.cos(a) * 14, 0, Math.sin(a) * 14);
    it.obj.rotation.y = -a + Math.PI / 2;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + .3;
    const it = addEngine('nature.tree', { height: 6 + (i % 3), seed: i + 2 }, 'شجرة');
    it.obj.position.set(Math.cos(a) * 8, 0, Math.sin(a) * 8);
  }
  await addPeople(5, 9);
  ensureDust(true);
  frame(); refresh();
}

async function addPeople(n, radius) {
  for (let i = 0; i < n; i++) {
    try {
      const it = await addCharacter(i % 4 === 3 ? 'zombie' : 'soldier', { name: 'شخص ' + (i + 1), walk: { radius: radius + (i % 2) * 3, speed: 1 + (i % 3) * .25, phase: (i / n) * Math.PI * 2 } });
      it.obj.scale.setScalar(.92);
    } catch (e) { say('تعذر تحميل شخصية — كمّلت المشهد بدونها', 1); break; }
  }
}

// ---------- الموجّه: اكتب أي حاجة ----------
async function makeFromText(text) {
  const raw = String(text || '').trim();
  if (!raw) return say('اكتب اللي عايزه الأول', 1);
  const r = route(raw);
  if (r.kind === 'game') return openFactoryTemplate(r.template);
  if (r.kind === 'character') { say('بجيب الشخصية…'); return addCharacter(r.type); }
  if (r.kind === 'prop') { addProp(r.prop); return say('تمت إضافة ' + PROP_NAMES[r.prop]); }
  if (r.kind === 'scene') { say('ببني المشهد…'); return buildScene(r.scene); }
  if (r.kind === 'model') {
    const s = r.parsed;
    try { addEngine(EN[s.type], paramsFromParsed(s), s.label); say('تم إنشاء: ' + s.label); frame(); }
    catch (e) { say('خطأ أثناء الإنشاء: ' + e.message, 1); }
    return;
  }
  return aiGenerate(raw);
}

$('#smartGo').onclick = () => makeFromText($('#smart').value);

function openFactoryTemplate(tpl) {
  if (!window.__openGameTab) return say('مصنع الألعاب لسه بيتحمّل، جرّب تاني', 1);
  window.__openGameTab(null).then(() => {
    setTimeout(() => { const b = document.querySelector('.tpl[data-tpl="' + tpl + '"]'); if (b) b.click(); }, 700);
  });
}
document.querySelectorAll('.category-card').forEach(b => b.onclick = () => {
  $('#smart').value = b.dataset.t || '';
  makeFromText(b.dataset.t || '');
  if (matchMedia('(max-width:800px)').matches) { $('#panel').classList.add('open'); $('#tgl').setAttribute('aria-expanded', 'true'); }
});

// ---------- البيئة ----------
function syncEnv() {
  $('#envLight').value = state.env.light;
  $('#envGround').value = state.env.ground;
  $('#envFog').value = state.env.fog;
  $('#envSize').value = state.env.size;
  applyEnv();
}
$('#envLight').onchange = e => { state.env.light = e.target.value; applyEnv(); };
$('#envGround').onchange = e => { state.env.ground = e.target.value; applyEnv(); };
$('#envFog').oninput = e => { state.env.fog = +e.target.value; applyEnv(); };
$('#envSize').oninput = e => { state.env.size = +e.target.value; applyEnv(); };
$('#liveTgl').onchange = e => { state.live = e.target.checked; };

// ---------- الأدوات ----------
$('#tgl').onclick = () => { const p = $('#panel'); p.classList.toggle('open'); $('#tgl').setAttribute('aria-expanded', p.classList.contains('open') ? 'true' : 'false'); };
$('#panelClose').onclick = () => { $('#panel').classList.remove('open'); $('#tgl').setAttribute('aria-expanded', 'false'); };
$('#rst').onclick = frame;
$('#closeup').onclick = framePerson;
$('#clearScene').onclick = () => { clearScene(); say('تم مسح المشهد'); };

for (const k of ['W', 'H', 'D']) $('#' + k).oninput = applyDims;
$('#col').oninput = e => { paintSet().forEach(m => { if (m.color) m.color.set(e.target.value); }); mark(); };
$('#rough').oninput = e => { paintSet().forEach(m => { if ('roughness' in m) m.roughness = +e.target.value; }); mark(); };
$('#metal').oninput = e => { paintSet().forEach(m => { if ('metalness' in m) m.metalness = +e.target.value; }); mark(); };
$('#wire').onchange = e => { matsOf(root).forEach(m => { m.wireframe = e.target.checked; }); };
$('#shd').onchange = e => { sun.castShadow = e.target.checked; };
$('#sun').oninput = e => { sun.intensity = +e.target.value; };

// خامات واقعية
document.querySelectorAll('.pbr-btn').forEach(b => b.onclick = () => {
  const kind = b.dataset.k;
  const set = paintSet();
  if (!set.length) return say('اعمل مجسم الأول', 1);
  set.forEach(m => {
    if (!('roughness' in m)) return;
    const src = pbr(kind, 2);
    if ('map' in m) m.map = src.map;
    if ('normalMap' in m) m.normalMap = src.normalMap;
    if ('roughnessMap' in m) m.roughnessMap = src.roughnessMap;
    m.roughness = 1; m.metalness = src.metalness; m.color.set('#ffffff');
    m.needsUpdate = true;
  });
  mark(); say('تم تطبيق خامة: ' + b.textContent.trim());
});

// شخصيات وعناصر
document.querySelectorAll('.char-btn').forEach(b => b.onclick = async () => {
  b.disabled = true;
  try { await addCharacter(b.dataset.c); frame(); say('تمت إضافة ' + b.textContent.trim()); }
  catch (e) { say('تعذر تحميل الشخصية: ' + e.message, 1); }
  finally { b.disabled = false; }
});
document.querySelectorAll('.prop-btn').forEach(b => b.onclick = () => { addProp(b.dataset.p); frame(); say('تمت إضافة ' + b.textContent.trim()); });

// العنصر المحدد
function cur() { const t = selItem(); if (!t) { say('اختار عنصر من الشجرة أو من الشاشة', 1); return null; } return t; }
document.querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => {
  const t = cur(); if (!t) return;
  const d = .5, dir = b.dataset.nudge;
  if (dir === 'left') t.obj.position.x -= d;
  if (dir === 'right') t.obj.position.x += d;
  if (dir === 'fwd') t.obj.position.z -= d;
  if (dir === 'back') t.obj.position.z += d;
  info();
});
$('#selRot2').oninput = e => { const t = selItem(); if (t) t.obj.rotation.y = +e.target.value * Math.PI / 180; };
$('#selScale2').oninput = e => { const t = selItem(); if (t) { t.obj.scale.setScalar(+e.target.value); seatItem(t); info(); } };
$('#selDel2').onclick = () => { const t = cur(); if (!t) return; removeItem(t); refresh(); };
$('#selDup2').onclick = async () => {
  const t = cur(); if (!t) return;
  const copy = cloneSkeleton(t.obj);
  const it = addItem(copy, t.name + ' (نسخة)', { kind: t.kind, asset: t.asset ? { ...t.asset } : null });
  it.obj.position.set(t.obj.position.x + 2, t.obj.position.y, t.obj.position.z + 2);
  refresh();
};
$('#selAnim').onchange = e => { const t = selItem(); if (t && t.anim) t.anim.play(e.target.value); };
$('#selWalk').onchange = e => {
  const t = selItem(); if (!t) return;
  if (e.target.checked) { makeWalker(t, { radius: 5, speed: 1.1, phase: Math.random() * 6.28 }); if (t.anim) t.anim.play('Walk'); }
  else { t.walk = null; if (t.anim) t.anim.play('Idle'); }
};

// اختيار بالضغط على المجسم في الشاشة
(() => {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  R.domElement.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY }; });
  R.domElement.addEventListener('pointerup', e => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) { down = null; return; }
    down = null;
    const r = R.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    ray.setFromCamera(ndc, cam);
    const hits = ray.intersectObjects(state.items.map(i => i.obj), true);
    if (!hits.length) return;
    const it = itemOf(hits[0].object);
    if (it) { state.sel = it; tree.render(); info(); syncDims(); }
  });
})();

// ---------- الذكاء الاصطناعي ----------
const PROXYK = 'elmallah3d.ai.threews.proxy';
$('#threeWsProxy').value = localStorage.getItem(PROXYK) || 'https://el-sayed-mallah-3d-proxy.mnzxgh1.workers.dev';
function updateAIStatus() {
  const ready = !!$('#threeWsProxy').value.trim();
  $('#aiStatus').dataset.state = ready ? 'configured' : 'off';
  $('#aiStatusText').textContent = ready ? 'خادم التوليد متصل — اكتب أي حاجة مش موجودة في المحركات وهتتولد' : 'أدخل رابط Cloudflare Worker لتفعيل التوليد';
}
$('#threeWsProxy').addEventListener('change', () => {
  try { const u = $('#threeWsProxy').value.trim(); if (u) localStorage.setItem(PROXYK, u); else localStorage.removeItem(PROXYK); } catch (e) { }
  updateAIStatus();
});
updateAIStatus();

const parseAIGLB = buffer => new Promise((res, rej) => new GLTFLoader().parse(buffer, '', g => { res(g.scene); }, rej));

// بديل فوري لو التوليد وقع: يبني أقرب مجسم من المحركات أو نموذج مبدئي بلون الوصف
function fallbackBuild(text) {
  const raw = String(text || '').trim();
  const p = parse(raw);
  if (p) {
    const it = addEngine(EN[p.type], paramsFromParsed(p), p.label);
    frame(); refresh();
    say('التوليد وقع — بنيت «' + p.label + '» من المحرك الإجرائي، تقدر تعدله');
    return it;
  }
  const norm = s2 => String(s2 || '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  const t = norm(raw);
  let color = '#b08d57';
  let best = 1e9;
  for (const [k, h] of COLORS) { const i = t.indexOf(k); if (i >= 0 && i < best) { best = i; color = h; } }
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: .55, metalness: .35 });
  const body = new THREE.Mesh(rbox(1.2, 1.6, 1.2, .12), mat);
  body.position.y = .8; body.castShadow = body.receiveShadow = true;
  const top = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, .5, 16), mat);
  top.position.y = 1.85; top.castShadow = true;
  g.add(body, top);
  const it = addItem(g, raw.slice(0, 24) || 'نموذج مبدئي', { kind: 'fallback' });
  frame(); refresh();
  say('التوليد وقع — عملتلك نموذج مبدئي بلون الوصف، تقدر تعدله أو تغيّر مقاسه');
  return it;
}

async function aiGenerate(text) {
  const proxy = $('#threeWsProxy').value.trim();
  if (!proxy) { say('مفيش خادم توليد — ببني من المحركات', 1); return fallbackBuild(text || $('#aiPrompt').value); }
  let prompts;
  try { prompts = parseBatchPrompts(text || $('#aiPrompt').value, $('#aiBatch').value, 8); }
  catch (e) { return say(e.message, 1); }
  const btn = $('#aiTextGo');
  btn.disabled = true;
  try {
    for (let i = 0; i < prompts.length; i++) {
      say(`بدء المجسم ${i + 1} من ${prompts.length}...`);
      try {
        const b = await textToGLB(prompts[i], proxy, {
          category: $('#aiCategory').value, tier: $('#aiQuality').value,
          onStatus: t => say(`(${i + 1}/${prompts.length}) ${t}`)
        });
        const obj = await parseAIGLB(b);
        const it = addItem(obj, prompts[i].slice(0, 30), { kind: 'ai' });
        it.rad = null;
        frame();
        say(`تم تحميل مجسم ${i + 1} من ${prompts.length}`);
      } catch (e) {
        say(`تعذر التوليد (${e.message}) — ببني بديل فوري`, 1);
        fallbackBuild(prompts[i]);
        if (/طلبت دفعًا/.test(e.message)) break;
      }
    }
    refresh();
  } finally {
    btn.disabled = false;
    btn.textContent = '✦ أنشئ المجسم / نفّذ الأوامر';
  }
}
$('#aiTextGo').onclick = () => aiGenerate($('#aiPrompt').value);

$('#aiImageGo').onclick = async () => {
  const files = $('#aiImages').files, proxy = $('#threeWsProxy').value.trim();
  if (!files.length) return say('اختر صورة واحدة على الأقل', 1);
  if (!proxy) return say('أدخل رابط Cloudflare Worker أولًا', 1);
  const btn = $('#aiImageGo');
  btn.disabled = true;
  try {
    const b = await imagesToGLB(files, proxy, { prompt: $('#aiImagePrompt').value, tier: $('#aiQuality').value, onStatus: say });
    const obj = await parseAIGLB(b);
    const it = addItem(obj, 'مجسم من صورة', { kind: 'ai' });
    it.rad = null;
    frame(); refresh();
    say('تم تحويل الصورة لمجسم ووضعه في المشهد');
  } catch (e) {
    say('لم يكتمل تحويل الصورة: ' + e.message, 1);
  } finally {
    btn.disabled = false;
    btn.textContent = '▧ حوّل الصور إلى مجسم 3D';
  }
};

// ---------- الصورة المرجعية ----------
let img = null, imgUrl = null, avg = '#d4af37';
$('#img').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  imgUrl && URL.revokeObjectURL(imgUrl);
  imgUrl = URL.createObjectURL(f);
  const im = new Image();
  im.onload = () => {
    img = im; $('#prev').src = imgUrl;
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
    avg = '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    say('تم تحميل الصورة');
  };
  im.onerror = () => say('تعذر قراءة الصورة', 1);
  im.src = imgUrl;
};
$('#relief').onclick = () => {
  if (!img) return say('اختر صورة أولًا', 1);
  const w = 128, h = Math.max(8, Math.round(128 * img.height / img.width));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const px = x.getImageData(0, 0, w, h).data, dep = +$('#depth').value, W = 20, Hh = W * h / w;
  const geo = new THREE.PlaneGeometry(W, Hh, w - 1, h - 1), p = geo.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const r = px[i * 4] / 255, g = px[i * 4 + 1] / 255, b = px[i * 4 + 2] / 255;
    p.setZ(i, (.299 * r + .587 * g + .114 * b) * dep);
    col.set([r, g, b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const grp = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }); m.userData.paint = 1;
  const a = new THREE.Mesh(geo, m); a.position.y = Hh / 2 + .3;
  const fr = new THREE.Mesh(new THREE.BoxGeometry(W + .8, Hh + .8, .4), new THREE.MeshStandardMaterial({ color: '#d4af37', metalness: .9, roughness: .3 }));
  fr.position.set(0, Hh / 2 + .3, -.25);
  grp.add(a, fr);
  setScene(grp, 'نقش من صورة', { kind: 'relief' });
  frame(); say('تم إنشاء النقش البارز');
};
$('#imgtex').onclick = () => {
  if (!img) return say('اختر صورة أولًا', 1);
  const t = new THREE.TextureLoader().load(imgUrl);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  paintSet().forEach(m => { m.map = t; if ('vertexColors' in m) m.vertexColors = false; if (m.color) m.color.set('#ffffff'); m.needsUpdate = true; });
  say('طُبّقت الصورة كخامة');
};
$('#imgcol').onclick = () => { if (!img) return say('اختر صورة أولًا', 1); $('#col').value = avg; $('#col').oninput({ target: $('#col') }); };

// ---------- استيراد وتصدير ----------
$('#imp').onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  const ext = f.name.split('.').pop().toLowerCase(), nm = f.name.replace(/\.\w+$/, '');
  try {
    if (ext === 'obj') {
      const o = new OBJLoader().parse(await f.text());
      o.traverse(m => { if (m.isMesh) m.material = new THREE.MeshStandardMaterial({ color: '#b8b8b8', roughness: .6, metalness: .1 }); });
      setScene(o, nm, { kind: 'import' }); frame(); say('تم استيراد OBJ');
    } else if (ext === 'glb' || ext === 'gltf') {
      const d = ext === 'glb' ? await f.arrayBuffer() : await f.text();
      new GLTFLoader().parse(d, '', g => { setScene(g.scene, nm, { kind: 'import' }); frame(); say('تم الاستيراد'); },
        er => say('فشل الاستيراد (قد يحتاج ملفات خارجية): ' + (er.message || er), 1));
    } else say('صيغة غير مدعومة', 1);
  } catch (er) { say('فشل الاستيراد: ' + er.message, 1); }
  e.target.value = '';
};

function sceneClips() {
  const clips = [];
  state.items.forEach(it => { if (it.anim && it.anim.acts) Object.values(it.anim.acts).forEach(a => { if (a && a.getClip && !clips.includes(a.getClip())) clips.push(a.getClip()); }); });
  return clips;
}
function exportGLTF(cb, { binary = true } = {}) {
  if (!state.items.length) return say('المشهد فاضي', 1);
  const anims = sceneClips();
  const opts = anims.length === 1 || state.items.filter(i => i.anim).length <= 1 ? { binary, animations: anims } : { binary };
  try {
    new GLTFExporter().parse(root, r => cb(r), er => say('فشل التصدير: ' + (er && er.message || er), 1), opts);
  } catch (er) { say('فشل التصدير: ' + er.message, 1); }
}
const fbase = () => 'elmallah-' + (root.userData.slug || 'scene');
$('#eglb').onclick = () => exportGLTF(r => saveBlob(r, fbase() + '.glb', 'model/gltf-binary'));
$('#egltf').onclick = () => exportGLTF(r => saveBlob(JSON.stringify(r), fbase() + '.gltf', 'model/gltf+json'), { binary: false });
$('#eobj').onclick = () => {
  if (!state.items.length) return say('المشهد فاضي', 1);
  try { saveBlob(new OBJExporter().parse(root), fbase() + '.obj', 'text/plain'); }
  catch (er) { say('فشل تصدير OBJ: ' + er.message, 1); }
};

// ---------- المشاريع ----------
const errm = e => (e && e.message) || String(e);
async function listProjects() {
  try {
    const a = (await projects.all()).sort((x, y) => y.t - x.t), s = $('#plist');
    s.innerHTML = '';
    for (const p of a) {
      const o = document.createElement('option');
      o.value = p.name; o.textContent = p.name + ' — ' + new Date(p.t).toLocaleString('ar');
      s.append(o);
    }
  } catch (e) { say('تعذر فتح قاعدة المشاريع: ' + errm(e), 1); }
}
$('#psave').onclick = () => exportGLTF(async r => {
  const n = $('#pname').value.trim() || 'مشروع ' + new Date().toLocaleString('ar');
  try { await projects.put({ name: n, t: Date.now(), glb: r, env: { ...state.env } }); await listProjects(); say('تم حفظ المشروع: ' + n); }
  catch (e) { say('تعذر الحفظ: ' + errm(e), 1); }
});
$('#popen').onclick = async () => {
  const k = $('#plist').value;
  if (!k) return say('اختر مشروعًا', 1);
  try {
    const p = await projects.get(k);
    if (!p) return say('المشروع غير موجود', 1);
    new GLTFLoader().parse(p.glb || p.json, '', g => {
      setScene(g.scene, k, { kind: 'project' });
      if (p.env) { Object.assign(state.env, p.env); syncEnv(); }
      $('#pname').value = k; frame(); refresh(); say('تم فتح: ' + k);
    }, er => say('فشل الفتح: ' + errm(er), 1));
  } catch (e) { say('فشل الفتح: ' + errm(e), 1); }
};
$('#pdel').onclick = async () => {
  const k = $('#plist').value;
  if (!k) return say('اختر مشروعًا', 1);
  try { await projects.del(k); await listProjects(); say('تم الحذف'); } catch (e) { say('تعذر الحذف: ' + errm(e), 1); }
};

// ---------- مكتبة الألعاب ----------
async function refreshLib() {
  try {
    const list = (await assets.all()).sort((a, b) => b.t - a.t);
    const s = $('#libSel');
    if (s) {
      s.innerHTML = '<option value="">— اختر مجسم من المكتبة —</option>';
      for (const a of list) { const o = document.createElement('option'); o.value = a.id; o.textContent = a.name; s.append(o); }
    }
    const info = $('#libInfo');
    if (info) info.textContent = list.length ? `المكتبة فيها ${list.length} مجسم.` : 'المكتبة فاضية — ابعت مجسم أو مشهد من الورشة.';
    return list;
  } catch (e) { return []; }
}
$('#libAdd').onclick = async () => {
  const id = $('#libSel').value;
  if (!id) return say('اختار مجسم من المكتبة', 1);
  try {
    const rec = await assets.get(id);
    if (!rec || !rec.glb) return say('المجسم مش موجود', 1);
    const g = await new Promise((res, rej) => new GLTFLoader().parse(rec.glb, '', res, rej));
    addItem(g.scene, rec.name || 'مجسم', { kind: 'library' });
    frame(); refresh(); say('تمت إضافة ' + (rec.name || 'مجسم') + ' للمشهد');
  } catch (e) { say('تعذر فتح المجسم: ' + e.message, 1); }
};
async function sendToLibrary() {
  if (!state.items.length) return say('المشهد فاضي', 1);
  const t = selItem();
  const name = (t ? t.name : $('#pname').value.trim() || 'مشهد') + ' — ' + new Date().toLocaleTimeString('ar-EG');
  exportGLTF(async r => {
    try {
      await assets.put({ id: newId(), name, glb: r, t: Date.now() });
      await refreshLib();
      if (window.__gameEditor) window.__gameEditor.refreshLib();
      say('تمت إضافة «' + name + '» لمكتبة الألعاب');
    } catch (e) { say('تعذر الحفظ في المكتبة: ' + e.message, 1); }
  });
}

// ---------- المشهد → لعبة ----------
async function sceneToGame() {
  if (!state.items.length) { say('المشهد فاضي', 1); return null; }
  const cfg = {
    name: ($('#pname').value.trim() || 'مشهد ' + new Date().toLocaleDateString('ar-EG')),
    env: { ...state.env }, props: [], enemies: [],
    player: { pos: [0, 0] }, goal: [0, 0],
    rules: { objective: 'reach', time: 0, health: 100, weapon: 'pistol', speed: 5.5 }
  };
  say('بحوّل المشهد للعب…');
  let k = 0;
  for (const it of state.items) {
    const p = it.obj.position, rot = Math.round(it.obj.rotation.y * 180 / Math.PI), sc = it.obj.scale.x;
    k++;
    if (k % 3 === 0) say('بحوّل المشهد للعب… ' + k + '/' + state.items.length);
    if (it.charType) {
      cfg.props.push({ char: it.charType, pos: [p.x, p.z], rot, scale: sc });
      continue;
    }
    if (it.asset && it.asset.engine && !it.asset.edited) {
      cfg.props.push({ engine: it.asset.engine, params: it.asset.params, pos: [p.x, p.z], rot, scale: sc });
    } else {
      const glb = await new Promise((res, rej) => new GLTFExporter().parse(it.obj, res, rej, { binary: true }));
      const id = newId();
      await assets.put({ id, name: it.name, glb, t: Date.now() });
      cfg.props.push({ lib: id, pos: [p.x, p.z], rot, scale: sc });
    }
  }
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  cfg.env.size = Math.max(40, Math.ceil(Math.max(size.x, size.z) / 2) + 25);
  cfg.player.pos = [Math.round(c.x), Math.round(box.max.z + 7)];
  cfg.goal = [Math.round(c.x), Math.round(box.min.z - 7)];
  return cfg;
}

let sceneRt = null, sceneStage = null;
async function playScene() {
  const cfg = await sceneToGame();
  if (!cfg) return;
  state.playing = true;
  const host = $('#vStudio');
  sceneStage = document.createElement('div');
  sceneStage.className = 'game-stage';
  host.appendChild(sceneStage);
  host.classList.add('scene-playing');
  sceneRt = new GameRuntime(sceneStage, cfg, {
    onRestart: () => { stopScene(); playScene(); },
    onExit: () => stopScene()
  });
  try {
    await sceneRt.load();
    if (!state.playing) return;
    sceneRt.start();
    say('بتلعب المشهد — زرار الخروج فوق');
  } catch (e) {
    say('تعذر تشغيل المشهد: ' + (e.message || e), 1);
    stopScene();
  }
}
function stopScene() {
  if (sceneRt) { try { sceneRt.dispose(); } catch (e) { } sceneRt = null; }
  if (sceneStage) { sceneStage.remove(); sceneStage = null; }
  $('#vStudio').classList.remove('scene-playing');
  state.playing = false;
}
$('#playScene').onclick = () => { if (!state.playing) playScene(); };
$('#sceneStop').onclick = stopScene;
$('#factoryBtn').onclick = async () => {
  const cfg = await sceneToGame();
  if (!cfg) return;
  if (window.__openGameTab) window.__openGameTab(cfg);
  else say('مصنع الألعاب لسه بيتحمّل، جرّب تاني', 1);
};
$('#exportGame').onclick = async () => {
  const cfg = await sceneToGame();
  if (!cfg) return;
  exportGameHTML(cfg);
  say('تم تصدير اللعبة كملف HTML');
};

// ---------- تشغيل ----------
window.__studio = {
  R,
  getScene: () => root,
  cam, ctl, scene, getDunes: () => dunes,
  getItems: () => state.items,
  getModel: () => (selItem() ? selItem().obj : root),
  sendToLibrary, refreshLib, makeFromText, sceneToGame, addItem, clearScene,
  state, frame, refresh
};
syncEnv();
applyEnv();
addEventListener('error', e => say('خطأ: ' + e.message, 1));
addEventListener('unhandledrejection', e => say('خطأ: ' + errm(e.reason), 1));
migrate().catch(e => console.warn('migrate', e)).then(listProjects);
refreshLib();
makeFromText('فيلا من طابقين بيضاء');
