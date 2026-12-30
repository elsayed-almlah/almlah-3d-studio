// مصنع الألعاب: محرر مشهد + قواعد + تجربة + تصدير.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildProp, PROP_NAMES, skyTexture, streetTex } from './models.js';
import { assets, games, newId } from './store.js';
import { GameRuntime, WEAPONS, ENEMY_TYPES } from './runtime.js';
import { StageRuntime } from './stages.js';
import { TEMPLATES, cloneTemplate, emptyGame } from './templates.js';
import { sfxSettings, saveSfx } from './settings.js';
import { exportGameHTML, exportGameOfflineHTML } from './export.js';
import { makeAsset } from '../engine/registry.js';
import { makeCharacter } from '../chars.js';
import { importFile } from './glbimport.js';

// ترميز اللعبة جوه اللينك: gzip + base64url
async function buildGameLink(cfg) {
  const json = JSON.stringify(cfg);
  let bytes = null;
  try {
    if (window.CompressionStream) {
      const cs = new CompressionStream('gzip');
      const stream = new Blob([json]).stream().pipeThrough(cs);
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
  } catch (e) { bytes = null; }
  let b64;
  if (bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    b64 = btoa(bin);
  } else {
    b64 = btoa(unescape(encodeURIComponent(json)));
  }
  const enc = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  // اللينك دايمًا على النسخة الثابتة في جذر الموقع (مش مجلد نسخة مرقّمة)
  const dir = location.pathname.replace(/[^/]*$/, '');
  const root = dir.replace(/v\d+\/$/, '');
  return location.origin + root + 'index.html?g=' + enc;
}

const GROUNDS = {
  street: { color: '#cfd3d9', rough: .95, tex: true },
  sand: { color: '#b9a479', rough: 1 },
  asphalt: { color: '#3a3d42', rough: .92 },
  grass: { color: '#3f6b3a', rough: 1 },
  stone: { color: '#8d8a84', rough: .9 }
};
const ENEMY_COLORS = { soldier: '#c0392b', zombie: '#5f7d4a', ghost: '#8fb3ff', monster: '#7a3b8f', dragon: '#9b59b6' };
const LIGHT_PRESETS = {
  day: { sky: '#5f9fd6', horizon: '#e6eef2', fog: '#dfe7ea', hemi: 1.0, sun: 2.3, color: '#fff4de' },
  dusk: { sky: '#2c1f3a', horizon: '#c9784f', fog: '#8a5a4a', hemi: .6, sun: 1.4, color: '#ffb06a' },
  night: { sky: '#04050b', horizon: '#141a2c', fog: '#0a0e1a', hemi: .24, sun: .4, color: '#8fb3ff' }
};

export class GameEditor {
  constructor() {
    this.cfg = emptyGame();
    this.items = [];
    this.libCache = new Map();
    this.sel = null;
    this.playing = false;
  }

  tr(msg) {
    try {
      this._t = (this._t || []);
      this._t.push(msg + ' @' + Math.round(performance.now()));
      localStorage.setItem('__trace', this._t.slice(-25).join(' | '));
    } catch (e) { }
  }

  async init() {
    this.tr('init-start');
    const host = document.getElementById('vGame');
    this.host = host;
    const canvas = document.getElementById('gc');
    this.canvas = canvas;
    const coarse = matchMedia('(pointer:coarse)').matches;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse });
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.4 : 2));
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    const cam = new THREE.PerspectiveCamera(55, 1, .1, 800);
    cam.position.set(0, 22, 34);
    this.camera = cam;
    const ctl = new OrbitControls(cam, canvas);
    ctl.enableDamping = true;
    ctl.maxPolarAngle = Math.PI * .49;
    ctl.minDistance = 6;
    ctl.maxDistance = 200;
    ctl.target.set(0, 0, 0);
    this.ctl = ctl;

    this.tr('renderer+scene');
    this.hemi = new THREE.HemisphereLight('#fff4de', '#20242c', 1);
    scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight('#fff4de', 2.2);
    this.sun.position.set(30, 45, 20);
    this.sun.castShadow = !coarse;
    if (this.sun.castShadow) {
      this.sun.shadow.mapSize.set(1024, 1024);
      Object.assign(this.sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 240 });
      this.sun.shadow.bias = -.0006;
    }
    scene.add(this.sun, this.sun.target);

    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#b9a479', roughness: 1 }));
    this.ground.receiveShadow = true;
    scene.add(this.ground);
    this.grid = new THREE.GridHelper(140, 70, 0xd4af37, 0x554a2a);
    this.grid.material.opacity = .12;
    this.grid.material.transparent = true;
    this.grid.position.y = .02;
    scene.add(this.grid);

    this.world = new THREE.Group();
    scene.add(this.world);

    this.tr('lights');
    this.applyEnv();
    this.tr('env');
    this.bindPointer();
    this.tr('pointer');
    this.bindPanel();
    this.bindPanel();
    this.tr('panel');
    await this.refreshLib();
    this.tr('lib');
    await this.rebuild();
    this.tr('rebuilt');
    this.loadList();

    this.frameScene();
    const fit = () => {
      const w = host.clientWidth || 1, h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      cam.aspect = w / h;
      cam.updateProjectionMatrix();
    };
    new ResizeObserver(fit).observe(host);
    fit();

    renderer.setAnimationLoop(() => {
      if (document.body.dataset.tab !== 'game' || this.playing) return;
      ctl.update();
      if (this.helper) this.helper.update();
      renderer.render(scene, cam);
    });
  }

  frameScene() {
    const box = new THREE.Box3().setFromObject(this.world);
    if (box.isEmpty()) { this.camera.position.set(0, 26, 40); this.ctl.target.set(0, 0, 0); this.ctl.update(); return; }
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const m = Math.max(size.x, size.z, 10);
    this.camera.position.set(c.x + m * .5, c.y + m * .55, c.z + m * .82);
    this.ctl.target.set(c.x, Math.max(0, c.y * .4), c.z);
    this.ctl.update();
  }

  applyEnv() {
    const env = this.cfg.env;
    const L = LIGHT_PRESETS[env.light] || LIGHT_PRESETS.day;
    this.scene.background = skyTexture(L.sky, L.horizon || '#dfe7ea');
    const size = env.size || 70;
    const far = Math.max(140, size * (2.8 - (env.fog || 0) * 1.5));
    this.scene.fog = new THREE.Fog(new THREE.Color(L.fog), far * .5, far);
    this.hemi.intensity = L.hemi;
    this.hemi.color.set(L.color);
    this.sun.intensity = L.sun;
    this.sun.color.set(L.color);
    const g = GROUNDS[env.ground] || GROUNDS.sand;
    const gm = this.ground.material;
    gm.color.set(g.color || '#b9a479');
    gm.roughness = g.rough ?? 1;
    gm.metalness = g.tex ? .06 : 0;
    if (g.tex) {
      const tx = streetTex();
      tx.repeat.set(size * 2, size * 2);
      gm.map = tx;
    } else {
      gm.map = null;
    }
    gm.needsUpdate = true;
    this.ground.scale.set(size * 4, 1, size * 4);
    this.ground.position.y = -.01;
    this.grid.scale.setScalar((size * 4) / 140);
    this.sun.target.position.set(0, 0, 0);
  }

  clearWorld() {
    while (this.world.children.length) {
      const c = this.world.children.pop();
      this.world.remove(c);
      c.traverse && c.traverse(o => { if (o.isMesh) o.geometry && o.geometry.dispose(); });
    }
    this.items = [];
  }

  async rebuild() {
    this.clearWorld();
    const cfg = this.cfg;
    for (let i = 0; i < cfg.props.length; i++) {
      const p = cfg.props[i];
      let obj;
      if (p.lib) {
        obj = await this.loadLib(p.lib);
        obj = obj ? obj.clone(true) : buildProp('box');
      } else if (p.char) {
        try { const c = await makeCharacter(p.char); obj = c.obj; } catch (e) { obj = buildProp('box'); }
      } else if (p.engine) {
        try { obj = makeAsset(p.engine, p.params || {}); } catch (e) { obj = buildProp('box'); }
      } else obj = buildProp(p.type);
      obj.position.set(p.pos[0], 0, p.pos[1]);
      obj.rotation.y = (p.rot || 0) * Math.PI / 180;
      obj.scale.setScalar(p.scale || 1);
      obj.userData.edit = { kind: 'prop', idx: i };
      this.world.add(obj);
      this.items.push({ kind: 'prop', idx: i, obj });
    }
    for (let i = 0; i < cfg.enemies.length; i++) {
      const e = cfg.enemies[i];
      const color = ENEMY_COLORS[e.type] || '#c0392b';
      const m = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.42, 1.1, 6, 12),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .25, roughness: .7 }));
      body.position.y = .95; body.castShadow = true;
      m.add(body);
      const ringM = new THREE.Mesh(new THREE.TorusGeometry(.7, .06, 6, 20),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .8 }));
      ringM.rotation.x = -Math.PI / 2; ringM.position.y = .06;
      m.add(ringM);
      m.position.set(e.pos[0], 0, e.pos[1]);
      m.userData.edit = { kind: 'enemy', idx: i };
      this.world.add(m);
      this.items.push({ kind: 'enemy', idx: i, obj: m });
    }
    // نقطة البداية
    const ps = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.4, 4),
      new THREE.MeshStandardMaterial({ color: '#37d67a', emissive: '#0b8f43', emissiveIntensity: .5 }));
    cone.rotation.x = Math.PI / 2; cone.position.y = .8; cone.castShadow = true;
    ps.add(cone);
    const pr = new THREE.Mesh(new THREE.TorusGeometry(.9, .07, 6, 24),
      new THREE.MeshStandardMaterial({ color: '#37d67a', emissive: '#0b8f43', emissiveIntensity: .8 }));
    pr.rotation.x = -Math.PI / 2; pr.position.y = .06;
    ps.add(pr);
    ps.position.set(cfg.player.pos[0], 0, cfg.player.pos[1]);
    ps.userData.edit = { kind: 'player', idx: 0 };
    this.world.add(ps);
    this.items.push({ kind: 'player', idx: 0, obj: ps });

    // نقطة الخروج
    const gs = new THREE.Group();
    const gr = new THREE.Mesh(new THREE.TorusGeometry(1.6, .12, 8, 28),
      new THREE.MeshStandardMaterial({ color: '#f3d97a', emissive: '#d4af37', emissiveIntensity: .9 }));
    gr.rotation.x = -Math.PI / 2; gr.position.y = .1;
    gs.add(gr);
    const gl = Array.isArray(cfg.goal) && cfg.goal.length >= 2 ? cfg.goal : [30, -30];
    gs.position.set(gl[0], 0, gl[1]);
    gs.userData.edit = { kind: 'goal', idx: 0 };
    gs.visible = cfg.rules.objective === 'reach';
    this.world.add(gs);
    this.items.push({ kind: 'goal', idx: 0, obj: gs });
    this.goalObj = gs;
    this.updateEnemyList();
    if (this.sel) this.select(this.sel.kind, this.sel.idx);
  }

  async loadLib(id) {
    if (this.libCache.has(id)) return this.libCache.get(id);
    try {
      const rec = await assets.get(id);
      if (!rec || !rec.glb) return null;
      const gltf = await new Promise((res, rej) => new GLTFLoader().parse(rec.glb, '', res, rej));
      const obj = gltf.scene;
      obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.libCache.set(id, obj);
      return obj;
    } catch (e) { return null; }
  }

  bindPointer() {
    const c = this.canvas;
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const hit = new THREE.Vector3();
    const setRay = e => {
      const r = c.getBoundingClientRect();
      ndc.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      ndc.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(ndc, this.camera);
    };
    const pick = e => {
      setRay(e);
      const hits = ray.intersectObjects(this.items.map(i => i.obj), true);
      if (!hits.length) return null;
      let o = hits[0].object, ref = null;
      while (o && !ref) { ref = o.userData && o.userData.edit; o = o.parent; }
      return ref ? ref : null;
    };
    let drag = null;
    c.addEventListener('pointerdown', e => {
      if (this.playing) return;
      const ref = pick(e);
      if (!ref) { this.select(null); return; }
      this.select(ref.kind, ref.idx);
      const item = this.items.find(i => i.kind === ref.kind && i.idx === ref.idx);
      if (!item) return;
      drag = item;
      this.ctl.enabled = false;
      try { c.setPointerCapture(e.pointerId); } catch (_) { }
    });
    c.addEventListener('pointermove', e => {
      if (!drag) return;
      setRay(e);
      if (ray.ray.intersectPlane(plane, hit)) {
        drag.obj.position.x = Math.round(hit.x * 2) / 2;
        drag.obj.position.z = Math.round(hit.z * 2) / 2;
        this.commitPos(drag);
      }
    });
    const end = () => {
      if (!drag) return;
      drag = null;
      this.ctl.enabled = true;
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
  }

  commitPos(item) {
    const { kind, idx, obj } = item;
    const x = Math.round(obj.position.x * 10) / 10, z = Math.round(obj.position.z * 10) / 10;
    if (kind === 'prop') { this.cfg.props[idx].pos = [x, z]; }
    else if (kind === 'enemy') { this.cfg.enemies[idx].pos = [x, z]; }
    else if (kind === 'player') { this.cfg.player.pos = [x, z]; }
    else if (kind === 'goal') { this.cfg.goal = [x, z]; }
  }

  select(kind, idx) {
    if (this.helper) { this.scene.remove(this.helper); this.helper = null; }
    const box = document.getElementById('selCtl');
    const info = document.getElementById('selBox');
    if (!kind) {
      this.sel = null;
      box.hidden = true;
      info.textContent = 'مفيش حاجة محددة. دوس على أي مجسم في الشاشة.';
      return;
    }
    const item = this.items.find(i => i.kind === kind && i.idx === idx);
    if (!item) return;
    this.sel = { kind, idx };
    this.helper = new THREE.BoxHelper(item.obj, 0xf3d97a);
    this.scene.add(this.helper);
    box.hidden = false;
    const labels = { prop: 'مجسم', enemy: 'عدو', player: 'نقطة البداية', goal: 'نقطة الخروج' };
    let extra = '';
    if (kind === 'prop') {
      const p = this.cfg.props[idx];
      extra = p.lib ? ' (من مكتبة الورشة)' : ' — ' + (PROP_NAMES[p.type] || p.type);
    } else if (kind === 'enemy') {
      extra = ' — ' + (ENEMY_TYPES[this.cfg.enemies[idx].type] || {}).name;
    }
    info.textContent = labels[kind] + extra;
    document.getElementById('selRot').value = kind === 'prop' ? (this.cfg.props[idx].rot || 0) : 0;
    document.getElementById('selScale').value = kind === 'prop' ? (this.cfg.props[idx].scale || 1) : 1;
  }

  updateEnemyList() {
    const el = document.getElementById('enemyList');
    if (!el) return;
    const counts = {};
    for (const e of this.cfg.enemies) counts[e.type] = (counts[e.type] || 0) + 1;
    const parts = Object.entries(counts).map(([k, v]) => `${(ENEMY_TYPES[k] || {}).name || k}: ${v}`);
    el.textContent = this.cfg.enemies.length ? 'الأعداء: ' + parts.join(' · ') : 'مفيش أعداء في المشهد.';
  }

  bindPanel() {
    const $ = s => document.querySelector(s);
    const cfg = this.cfg;

    // ألعاب جاهزة: زرار واحد = القالب بيتجهّز واللعب بيبدأ على طول
    const READY = { horror: 'الملاح والمقبرة', shooter: 'ميدان الملاح', mythic: 'الملاح ووحوش الليل' };
    document.querySelectorAll('[data-ready]').forEach(b => b.onclick = async () => {
      const key = b.dataset.ready;
      if (!TEMPLATES[key] || this.playing) return;
      Object.assign(this.cfg, cloneTemplate(key));
      this.cfg.name = READY[key] || TEMPLATES[key].name;
      this.sel = null;
      this.syncForm();
      await this.rebuild();
      await this.play();
    });

    document.querySelectorAll('.tpl').forEach(b => b.onclick = async () => {
      const key = b.dataset.tpl;
      Object.assign(this.cfg, cloneTemplate(key));
      this.sel = null;
      this.syncForm();
      await this.rebuild();
      this.msg('تم تجهيز قالب: ' + TEMPLATES[key].name);
    });

    $('#gGround').onchange = e => { cfg.env.ground = e.target.value; this.applyEnv(); };
    $('#gLight').onchange = e => { cfg.env.light = e.target.value; this.applyEnv(); };
    $('#gFog').oninput = e => { cfg.env.fog = +e.target.value; this.applyEnv(); };
    $('#gSize').oninput = e => { cfg.env.size = +e.target.value; this.applyEnv(); };

    document.querySelectorAll('[data-prop]').forEach(b => b.onclick = async () => {
      const size = cfg.env.size || 70;
      cfg.props.push({ type: b.dataset.prop, pos: [Math.round((Math.random() - .5) * size * .5), Math.round((Math.random() - .5) * size * .5)], rot: 0, scale: 1 });
      await this.rebuild();
      this.select('prop', cfg.props.length - 1);
    });
    const impEl = document.getElementById('gImport');
    if (impEl) impEl.onchange = async () => {
      const f = impEl.files && impEl.files[0];
      const info = document.getElementById('gImportInfo');
      if (!f) return;
      if (info) info.textContent = 'بيقرأ الملف…';
      try {
        const m = await importFile(f);
        this.cfg.importModel = true;
        if (info) info.textContent = 'الموديل: ' + m.name + ' — عظام ' + m.meta.bones + ' · كليبات ' + m.meta.clipCount + ' (' + (m.meta.clips || []).join(' / ') + ') · مقاس ' + (m.meta.size || []).join('×') + 'م. الأعداء هيستخدموه بدل الموديلات الجاهزة.';
        if (this.refreshEnemyList) this.refreshEnemyList();
      } catch (e) {
        if (info) info.textContent = 'الملف مش مقروء: ' + (e && e.message ? e.message : 'خطأ');
      }
    };
    document.querySelectorAll('[data-enemy]').forEach(b => b.onclick = async () => {
      const size = cfg.env.size || 70;
      cfg.enemies.push({ type: b.dataset.enemy, pos: [Math.round((Math.random() - .5) * size * .5), Math.round((Math.random() - .5) * size * .4) - 8] });
      await this.rebuild();
      this.select('enemy', cfg.enemies.length - 1);
    });

    $('#gLibAdd').onclick = async () => {
      const id = $('#gLib').value;
      if (!id) return this.msg('اختار مجسم من المكتبة الأول');
      const size = cfg.env.size || 70;
      cfg.props.push({ lib: id, pos: [0, -6], rot: 0, scale: 1 });
      await this.rebuild();
      this.select('prop', cfg.props.length - 1);
      this.msg('تمت إضافة مجسم من مكتبة الورشة');
    };

    $('#gObjective').onchange = e => { cfg.rules.objective = e.target.value; if (this.goalObj) this.goalObj.visible = e.target.value === 'reach'; };
    $('#gTime').onchange = e => { cfg.rules.time = Math.max(15, Math.min(900, +e.target.value || 120)); e.target.value = cfg.rules.time; };
    $('#gHealth').onchange = e => { cfg.rules.health = Math.max(20, Math.min(500, +e.target.value || 100)); e.target.value = cfg.rules.health; };
    $('#gWeapon').onchange = e => { cfg.rules.weapon = e.target.value; };
    $('#gSpeed').oninput = e => { cfg.rules.speed = +e.target.value; };

    $('#selRot').oninput = e => {
      if (!this.sel || this.sel.kind !== 'prop') return;
      this.cfg.props[this.sel.idx].rot = +e.target.value;
      const it = this.items.find(i => i.kind === 'prop' && i.idx === this.sel.idx);
      if (it) it.obj.rotation.y = +e.target.value * Math.PI / 180;
    };
    $('#selScale').oninput = e => {
      if (!this.sel || this.sel.kind !== 'prop') return;
      this.cfg.props[this.sel.idx].scale = +e.target.value;
      const it = this.items.find(i => i.kind === 'prop' && i.idx === this.sel.idx);
      if (it) it.obj.scale.setScalar(+e.target.value);
    };
    document.querySelectorAll('[data-nudge]').forEach(b => b.onclick = () => {
      if (!this.sel) return;
      const it = this.items.find(i => i.kind === this.sel.kind && i.idx === this.sel.idx);
      if (!it) return;
      const d = 1;
      const dir = b.dataset.nudge;
      if (dir === 'left') it.obj.position.x -= d;
      if (dir === 'right') it.obj.position.x += d;
      if (dir === 'fwd') it.obj.position.z -= d;
      if (dir === 'back') it.obj.position.z += d;
      this.commitPos(it);
      if (this.helper) this.helper.update();
    });
    $('#selDel').onclick = async () => {
      if (!this.sel) return;
      const { kind, idx } = this.sel;
      if (kind === 'prop') this.cfg.props.splice(idx, 1);
      else if (kind === 'enemy') this.cfg.enemies.splice(idx, 1);
      else return this.msg('نقطة البداية والخروج بتتحرك بس');
      this.sel = null;
      await this.rebuild();
      document.getElementById('selCtl').hidden = true;
    };
    $('#selDup').onclick = async () => {
      if (!this.sel || this.sel.kind !== 'prop') return;
      const p = this.cfg.props[this.sel.idx];
      this.cfg.props.push({ ...JSON.parse(JSON.stringify(p)), pos: [p.pos[0] + 2, p.pos[1] + 2] });
      await this.rebuild();
      this.select('prop', this.cfg.props.length - 1);
    };

    $('#gPlay').onclick = () => this.play();

    // مستوى الصوت + كتم (بيتحفظ في المتصفح)
    const playBtn = $('#gPlay');
    if (playBtn && !document.getElementById('gSfxRow')) {
      const row = document.createElement('div');
      row.className = 'g-sfx';
      row.id = 'gSfxRow';
      row.innerHTML = '<button type="button" id="gMute">' + (sfxSettings.muted ? '🔇 مكتوم' : '🔊 الصوت') + '</button>' +
        '<input type="range" id="gVol" min="0" max="100" value="' + Math.round(sfxSettings.vol * 100) + '" aria-label="مستوى الصوت">';
      playBtn.parentNode.insertBefore(row, playBtn.nextSibling);
      const mute = row.querySelector('#gMute'), vol = row.querySelector('#gVol');
      const sync = () => {
        mute.textContent = sfxSettings.muted ? '🔇 مكتوم' : '🔊 الصوت';
        vol.value = Math.round(sfxSettings.vol * 100);
        if (this.rt && this.rt.sfx) this.rt.sfx.setVol(sfxSettings.vol, sfxSettings.muted);
      };
      mute.onclick = () => { sfxSettings.muted = !sfxSettings.muted; saveSfx(); sync(); };
      vol.oninput = () => { sfxSettings.vol = (+vol.value) / 100; saveSfx(); sync(); };
      this.syncSfx = sync;
    }

    // سطر إسناد الموديلات المجانية
    if (playBtn && !document.getElementById('gCredit')) {
      const cr = document.createElement('div');
      cr.id = 'gCredit';
      cr.className = 'g-credit';
      cr.textContent = 'موديلات مجانية: Khronos glTF Sample Models (CC BY 4.0) — مجسم الجندي والكائن';
      playBtn.parentNode.insertBefore(cr, playBtn.nextSibling.nextSibling);
    }
    $('#gStop').onclick = () => this.stop();
    $('#gSave').onclick = () => this.save();
    $('#gOpen').onclick = () => this.open();
    $('#gDel').onclick = () => this.del();
    $('#gExport').onclick = () => this.exportHTML();
    if ($('#gExportOnline')) $('#gExportOnline').onclick = () => this.exportHTML(true);
    const pubBtn = document.getElementById('gPublish');
    if (pubBtn) pubBtn.onclick = () => this.publishGame();

    const newBtn = document.getElementById('gNewBtn');
    if (newBtn) newBtn.onclick = () => this.showNewGame();

    $('#gTgl').onclick = () => {
      const p = document.getElementById('gpanel');
      p.classList.toggle('open');
      $('#gTgl').setAttribute('aria-expanded', p.classList.contains('open') ? 'true' : 'false');
    };
    $('#gClose').onclick = () => document.getElementById('gpanel').classList.remove('open');
    // لمسة على رأس الشيت تفتحه وتقفله — زي ما المستخدم بيتوقع
    const gHead = document.querySelector('#gpanel .panel-head');
    if (gHead) gHead.onclick = e => {
      if (e.target.closest('#gClose')) return;
      const p = document.getElementById('gpanel');
      if (!p) return;
      p.classList.toggle('open');
      $('#gTgl').setAttribute('aria-expanded', p.classList.contains('open') ? 'true' : 'false');
    };
    this.syncForm();
  }

  syncForm() {
    const $ = s => document.querySelector(s);
    const cfg = this.cfg;
    $('#gGround').value = cfg.env.ground;
    $('#gLight').value = cfg.env.light;
    $('#gFog').value = cfg.env.fog;
    $('#gSize').value = cfg.env.size;
    $('#gObjective').value = cfg.rules.objective;
    $('#gTime').value = cfg.rules.time;
    $('#gHealth').value = cfg.rules.health;
    $('#gWeapon').value = cfg.rules.weapon;
    $('#gSpeed').value = cfg.rules.speed;
    $('#gName').value = cfg.name || '';
  }

  async refreshLib() {
    const sel = document.getElementById('gLib');
    if (!sel) return;
    try {
      const list = (await assets.all()).sort((a, b) => b.t - a.t);
      sel.innerHTML = '<option value="">— اختر مجسم —</option>';
      for (const a of list) {
        const o = document.createElement('option');
        o.value = a.id; o.textContent = a.name;
        sel.append(o);
      }
      const info = document.getElementById('gameLibInfo');
      if (info) info.textContent = list.length ? `مكتبة الألعاب فيها ${list.length} مجسم من الورشة.` : 'مكتبة الألعاب فاضية — اعمل مجسم في الورشة واضغط «أرسل المجسم الحالي لمكتبة الألعاب».';
    } catch (e) { }
  }

  msg(t, bad) {
    const el = document.getElementById('gmsg');
    if (!el) return;
    el.textContent = t;
    el.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(this._mt);
    this._mt = setTimeout(() => { el.className = ''; }, 3500);
  }

  // نشر اللعبة: زرار واحد، وبعد الضغط اللينك كبير في نص الشاشة + زرار نسخ واحد
  async publishGame() {
    const name = (this.cfg.name || 'لعبتي').trim();
    const link = await buildGameLink(this.cfg);
    const url = new URL(link, location.href).href;
    document.getElementById('gPubModal')?.remove();
    const shown = url.replace(/^https?:\/\//, '');
    const shortUrl = shown.length > 44 ? shown.slice(0, 44) + '…' : shown;
    const box = document.createElement('div');
    box.id = 'gPubModal';
    box.innerHTML = `<div class="gpub-card" role="dialog" aria-modal="true">
      <button id="gPubClose" class="gpub-x" type="button" aria-label="اقفل">✕</button>
      <p class="gpub-t">لينك لعبة «${name}»</p>
      <a id="gPubUrl" class="gpub-url" href="${url}" target="_blank" rel="noopener" title="${url}">${shortUrl}</a>
      <button id="gPubCopy" class="gold gpub-copy" type="button">انسخ اللينك</button>
      <p class="gpub-note">اللينك طويل لأن اللعبة كلها جواه. دوس «انسخ اللينك» وابعته — بيفتح من أي متصفح على أي تليفون، مفيش تثبيت.</p>
    </div>`;
    document.body.appendChild(box);
    box.querySelector('#gPubClose').onclick = () => box.remove();
    box.onclick = e => { if (e.target === box) box.remove(); };
    box.querySelector('#gPubCopy').onclick = async ev => {
      const b = ev.currentTarget;
      try { await navigator.clipboard.writeText(url); b.textContent = 'اتنسخ ✓'; }
      catch (e) {
        const r = document.createRange(); r.selectNodeContents(box.querySelector('#gPubUrl'));
        const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
        b.textContent = 'اللينك محدّد — انسخه';
      }
      setTimeout(() => { b.textContent = 'انسخ اللينك'; }, 2600);
    };
  }

  // شاشة واحدة: اختار نوع اللعبة، اكتب الاسم، اعمل اللعبة
  showNewGame() {
    if (!this.host) return;
    const old = document.getElementById('gNew');
    if (old) old.remove();
    const box = document.createElement('div');
    box.id = 'gNew';
    const desc = { action: 'أعداء ومهمة قتال', horror: 'ضباب وأشباح', shooter: 'ميدان وأهداف', city: 'أزقة وعربيات', mythic: 'وحوش خارقة' };
    const keys = Object.keys(TEMPLATES);
    const shortName = k => TEMPLATES[k].name.split('—')[0].trim();
    const cards = keys.map(k => `<button class="gnew-card" data-k="${k}" type="button"><b>${shortName(k)}</b><small>${desc[k] || ''}</small></button>`).join('');
    box.innerHTML = `<div class="gnew-in">
      <h2>اعمل لعبة جديدة</h2>
      <p class="sub">اختار نوع اللعبة، اكتب اسمها، ودوس اعمل اللعبة.</p>
      <div class="gnew-grid">${cards}</div>
      <label class="gnew-name"><span>اسم اللعبة</span><input id="gnewName" placeholder="اكتب اسم اللعبة هنا" maxlength="40" autocomplete="off"></label>
      <button id="gnewGo" class="gold" type="button">اعمل اللعبة</button>
      <button id="gnewClose" type="button">رجوع للمصنع</button>
    </div>`;
    this.host.appendChild(box);
    this.newKey = keys[0];
    const nm = box.querySelector('#gnewName');
    const mark = () => box.querySelectorAll('.gnew-card').forEach(b => b.classList.toggle('on', b.dataset.k === this.newKey));
    box.querySelectorAll('.gnew-card').forEach(b => b.onclick = () => {
      this.newKey = b.dataset.k;
      nm.value = shortName(this.newKey);
      mark();
    });
    nm.value = shortName(this.newKey);
    mark();
    box.querySelector('#gnewClose').onclick = () => box.remove();
    box.querySelector('#gnewGo').onclick = async () => {
      const key = this.newKey;
      const name = (nm.value || '').trim() || shortName(key);
      Object.assign(this.cfg, cloneTemplate(key));
      this.cfg.name = name;
      this.sel = null;
      this.syncForm();
      await this.rebuild();
      box.remove();
      this.play();
    };
  }

  // اسم اللعبة اللي يظهر للاعب: الاسم الحقيقي، وإلا اسم نوع اللعبة
  displayName() {
    const raw = ((this.cfg && this.cfg.name) || '').trim();
    const tplNames = Object.values(TEMPLATES).map(t => t.name);
    const isPlaceholder = !raw || raw === 'لعبة جديدة' || tplNames.includes(raw);
    if (!isPlaceholder) return raw;
    // اسم كتبه اللاعب: يظهر زي ما هو (من غير تقصير)
    const k = this.cfg && this.cfg._tpl;
    if (k && TEMPLATES[k]) return TEMPLATES[k].name.split('—')[0].trim();
    return 'لعبة';
  }

  async play() {
    if (this.playing) return;
    // لو المشهد فاضي تقريباً، جهّز ساحة أكشن كاملة قبل اللعب
    if ((this.cfg.enemies || []).length < 3 && !(this.cfg.props || []).length) {
      Object.assign(this.cfg, cloneTemplate('action'));
      this.sel = null;
      this.syncForm();
      await this.rebuild();
      this.msg('جهّزت لك ساحة أكشن كاملة (٥ أعداء ومجسمات) — تقدر تغيّرها من القوالب');
    }
    this.playing = true;
    const host = document.getElementById('vGame');
    const stage = document.createElement('div');
    stage.className = 'game-stage';
    host.appendChild(stage);
    host.classList.add('playing');
    document.getElementById('gPlay').hidden = true;
    document.getElementById('gStop').hidden = false;
    this.msg('');
    // شاشة تحميل حقيقية: شريط التقدم بيتحرك مع خطوات التحميل الفعلية
    const gl = document.createElement('div');
    gl.className = 'game-loading';
    gl.innerHTML = '<div class="gl-in"><div class="gl-title"></div><div class="gl-sub">بنجهّز الساحة…</div>' +
      '<div class="gl-bar"><i></i></div><div class="gl-pct">0%</div></div>';
    const glTitle = this.displayName();
    gl.querySelector('.gl-title').textContent = glTitle;
    document.body.appendChild(gl); // فوق كل حاجة — تغطي شاشة البداية لحد ما التحميل يخلص
    { const old = document.getElementById('gBootLoad'); if (old) old.remove(); }
    const glBar = gl.querySelector('.gl-bar i'), glPct = gl.querySelector('.gl-pct');
    const glT0 = performance.now();
    const glDone = () => {
      glBar.style.width = '100%'; glPct.textContent = '100%';
      // خلي الشاشة تبان على الأقل نص ثانية حتى لو التحميل كان سريع من الكاش
      const wait = Math.max(0, 650 - (performance.now() - glT0));
      setTimeout(() => {
        gl.classList.add('done');
        setTimeout(() => { try { gl.remove(); } catch (e) { } }, 420);
      }, wait);
    };
    const cfgRun = JSON.parse(JSON.stringify(this.cfg));
    cfgRun.name = glTitle;
    const rt = new StageRuntime(stage, cfgRun, {
      onRestart: () => { this.stop(); this.play(); },
      onExit: () => this.stop(),
      onStep: p => {
        glBar.style.width = Math.max(4, Math.min(100, p)) + '%';
        glPct.textContent = Math.round(p) + '%';
        const sub = gl.querySelector('.gl-sub');
        if (sub) sub.textContent = p < 50 ? 'بنجهّز المشهد…' : p < 74 ? 'بنحمّل المجسمات…' : 'بنرتّب الأعداء…';
      }
    });
    this.rt = rt;
    try {
      await rt.load();
      if (!this.playing) { try { gl.remove(); } catch (e) { } return; }
      rt.start();
      // مش بنشيل شاشة التحميل غير لما الريندر يرسم كادرات حقيقية
      // (تجميع الشيدرز بيعطّل الـmain thread فالـrAF مش بيتنفذ والشاشة بتفضل ظاهرة)
      {
        let n = 0;
        const glT1 = performance.now();
        const waitFrames = () => {
          n++;
          const f = (rt.renderer && rt.renderer.info && rt.renderer.info.render.frame) || 0;
          const el = performance.now() - glT1;
          if ((el > 900 && n > 16 && f > 16) || el > 20000) glDone();
          else requestAnimationFrame(waitFrames);
        };
        requestAnimationFrame(waitFrames);
      }
      document.getElementById('gState').textContent = 'لعب';
    } catch (e) {
      console.error(e);
      this.msg('تعذر تشغيل اللعبة: ' + (e && e.message ? e.message : e), 1);
      try { gl.remove(); } catch (er) { }
      this.stop();
    }
  }

  stop() {
    if (this.rt) { try { this.rt.dispose(); } catch (e) { } this.rt = null; }
    const st = this.host.querySelector('.game-stage');
    if (st) st.remove();
    this.host.classList.remove('playing');
    this.playing = false;
    document.getElementById('gPlay').hidden = false;
    document.getElementById('gStop').hidden = true;
    document.getElementById('gState').textContent = 'تحرير';
    if (this.sel) this.select(this.sel.kind, this.sel.idx);
  }

  async save() {
    const name = (document.getElementById('gName').value || '').trim() || this.cfg.name || 'لعبة';
    this.cfg.name = name;
    const id = this.currentId || newId();
    try {
      await games.put({ id, name, cfg: JSON.parse(JSON.stringify(this.cfg)), t: Date.now() });
      this.currentId = id;
      await this.loadList();
      this.msg('تم حفظ اللعبة: ' + name);
    } catch (e) {
      this.msg('تعذر الحفظ: ' + (e.message || e), 1);
    }
  }

  async loadList() {
    const sel = document.getElementById('gList');
    if (!sel) return;
    try {
      const list = (await games.all()).sort((a, b) => b.t - a.t);
      sel.innerHTML = '';
      for (const g of list) {
        const o = document.createElement('option');
        o.value = g.id;
        o.textContent = g.name + ' — ' + new Date(g.t).toLocaleDateString('en-GB');
        sel.append(o);
      }
    } catch (e) { }
  }

  async open() {
    const id = document.getElementById('gList').value;
    if (!id) return this.msg('اختار لعبة محفوظة', 1);
    const rec = await games.get(id);
    if (!rec) return this.msg('اللعبة مش موجودة', 1);
    this.currentId = id;
    Object.assign(this.cfg, rec.cfg);
    this.sel = null;
    this.syncForm();
    await this.rebuild();
    this.msg('تم فتح: ' + rec.name);
  }

  async del() {
    const id = document.getElementById('gList').value;
    if (!id) return this.msg('اختار لعبة محفوظة', 1);
    await games.del(id);
    await this.loadList();
    this.msg('تم الحذف');
  }

  async exportHTML(online) {
    const cfg = JSON.parse(JSON.stringify(this.cfg));
    cfg.name = (document.getElementById('gName').value || cfg.name || 'لعبة').trim();
    this.msg(online ? 'بيتصدّر…' : 'بيتصدّر أوفلاين… (ممكن ياخد شوية)');
    if (online) await exportGameHTML(cfg);
    else await exportGameOfflineHTML(cfg);
    this.msg(online ? 'تم تصدير نسخة مربوطة بالموقع' : 'تم تصدير لعبة أوفلاين — ملف واحد يشتغل من غير نت');
  }

  async loadCfg(cfg) {
    this.cfg = JSON.parse(JSON.stringify(cfg));
    this.sel = null;
    this.currentId = null;
    this.syncForm();
    await this.rebuild();
    this.frameScene();
    this.msg('تم تحميل المشهد من الورشة');
  }

}
