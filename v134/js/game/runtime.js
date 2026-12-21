// محرك اللعب: بيبني المشهد من إعدادات اللعبة ويشغّل اللعب الفعلي.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skeletonClone } from 'three/addons/utils/SkeletonUtils.js';
import { buildProp, buildGhost, buildMonster, buildDragon, animateCreature, skyTexture } from './models.js';
import { assets } from './store.js';
import { makeAsset } from '../engine/registry.js';
import { makeCharacter } from '../chars.js';

export const SOLDIER_URL = new URL('../../../../assets/soldier.glb', import.meta.url).href;

export const WEAPONS = {
  pistol: { name: 'مسدس', dmg: 34, ammo: 12, rate: .32, reload: 1.1, spread: .004, auto: false, range: 90 },
  rifle: { name: 'رشاش', dmg: 22, ammo: 30, rate: .12, reload: 1.6, spread: .006, auto: true, range: 110 },
  shotgun: { name: 'خرطوش', dmg: 16, ammo: 6, rate: .8, reload: 2.1, spread: .045, auto: false, range: 45, pellets: 7 },
  sword: { name: 'سيف', dmg: 70, ammo: 0, rate: .55, reload: 0, spread: 0, auto: true, range: 2.8, melee: true }
};

export const ENEMY_TYPES = {
  soldier: { name: 'جندي', hp: 100, speed: 2.5, dmg: 9, range: 1.9, tint: null, model: 'soldier' },
  zombie: { name: 'زومبي', hp: 160, speed: 1.5, dmg: 13, range: 1.8, tint: '#5f7d4a', model: 'soldier' },
  ghost: { name: 'شبح', hp: 80, speed: 2.9, dmg: 15, range: 2.1, model: 'ghost' },
  monster: { name: 'وحش', hp: 320, speed: 2.1, dmg: 22, range: 2.6, model: 'monster' },
  dragon: { name: 'تنين', hp: 420, speed: 3.1, dmg: 26, range: 3.2, model: 'dragon' }
};

const GROUNDS = {
  sand: { color: '#b9a479', rough: 1 },
  asphalt: { color: '#3a3d42', rough: .92 },
  grass: { color: '#3f6b3a', rough: 1 },
  stone: { color: '#8d8a84', rough: .9 }
};

const LIGHTS = {
  day: { sky: '#9ec5e8', fog: '#9ec5e8', hemi: 1.1, sun: 2.4, sunColor: '#fff4de' },
  dusk: { sky: '#3b2a44', fog: '#3b2a44', hemi: .6, sun: 1.3, sunColor: '#ffb06a' },
  night: { sky: '#05060c', fog: '#070a14', hemi: .22, sun: .35, sunColor: '#8fb3ff' }
};

let soldierCache = null;
export function loadSoldier() {
  if (soldierCache) return soldierCache;
  soldierCache = new Promise((res, rej) => {
    new GLTFLoader().load(SOLDIER_URL, g => res(g), undefined, e => rej(e));
  });
  return soldierCache;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- مؤثرات صوتية بسيطة بدون ملفات ----------
class Sfx {
  constructor() { this.ctx = null; }
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }
  tone(freq, dur, type = 'sine', vol = .15, slide = 0) {
    const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), c.currentTime + dur);
    g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  shot() { this.tone(180, .09, 'square', .12, -120); this.tone(900, .05, 'sawtooth', .05, -700); }
  hit() { this.tone(520, .06, 'triangle', .1, -260); }
  hurt() { this.tone(140, .22, 'sawtooth', .16, -80); }
  die() { this.tone(300, .3, 'triangle', .12, -220); }
  win() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, .3, 'sine', .12), i * 130)); }
  lose() { [330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, .35, 'sine', .13), i * 170)); }
}

export class GameRuntime {
  constructor(host, cfg, hooks = {}) {
    this.host = host;
    this.cfg = cfg;
    this.hooks = hooks;
    this.enemies = [];
    this.tracers = [];
    this.pickups = [];
    this.keys = new Set();
    this.disposed = false;
    this.state = { phase: 'idle', health: 0, ammo: 0, kills: 0, total: 0, time: 0, objective: '' };
    this.sfx = new Sfx();
  }

  async load() {
    const cfg = this.cfg;
    const coarse = matchMedia('(pointer:coarse)').matches || /[?&]touch=1/.test(location.search);
    const host = this.host;
    host.innerHTML = '';

    const canvas = document.createElement('canvas');
    canvas.className = 'game-canvas';
    host.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: !coarse, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.4 : 2));
    renderer.shadowMap.enabled = !coarse;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    this.scene = scene;
    const env = cfg.env || {};
    const L = LIGHTS[env.light] || LIGHTS.day;
    scene.background = new THREE.Color(L.sky);
    const fogAmt = env.fog == null ? .15 : env.fog;
    const far = (env.size || 70) * (1.6 - fogAmt * 1.15);
    scene.fog = new THREE.Fog(new THREE.Color(L.fog), Math.max(6, far * .25), Math.max(20, far));

    const hemi = new THREE.HemisphereLight(L.sunColor, '#20242c', L.hemi);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(L.sunColor, L.sun);
    sun.position.set(28, 46, 18);
    sun.castShadow = !coarse;
    if (sun.castShadow) {
      sun.shadow.mapSize.set(1024, 1024);
      const s = (env.size || 70) * .75;
      Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 220 });
      sun.shadow.bias = -.0006;
    }
    scene.add(sun, sun.target);
    this.sun = sun;

    // أرضية
    const gInfo = GROUNDS[env.ground] || GROUNDS.sand;
    const size = env.size || 70;
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(size * 4, size * 4, 1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: gInfo.color, roughness: gInfo.rough, metalness: 0 })
    );
    ground.receiveShadow = true;
    scene.add(ground);
    const grid = new THREE.GridHelper(size * 4, Math.round(size * 2), 0xffffff, 0xffffff);
    grid.material.opacity = .06; grid.material.transparent = true;
    grid.position.y = .01;
    scene.add(grid);

    // المشهد من الإعدادات
    const propDefs = (cfg.props || []);
    const libIds = [...new Set(propDefs.filter(p => p.lib).map(p => p.lib))];
    const libData = new Map();
    for (const id of libIds) {
      try { const rec = await assets.get(id); if (rec && rec.glb) libData.set(id, rec.glb); } catch (e) { }
    }
    for (const p of propDefs) {
      let obj;
      if (p.lib && libData.has(p.lib)) {
        try {
          const gltf = await new Promise((res, rej) => new GLTFLoader().parse(libData.get(p.lib), '', res, rej));
          obj = gltf.scene;
          obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        } catch (e) { obj = buildProp('box'); }
      } else if (p.char) {
        try { const c = await makeCharacter(p.char); obj = c.obj; } catch (e) { obj = buildProp('box'); }
      } else if (p.engine) {
        try { obj = makeAsset(p.engine, p.params || {}); } catch (e) { obj = buildProp('box'); }
      } else {
        obj = buildProp(p.type || 'box');
      }
      obj.position.set(p.pos[0], 0, p.pos[1]);
      obj.rotation.y = (p.rot || 0) * Math.PI / 180;
      obj.scale.setScalar(p.scale || 1);
      obj.userData.blocks = !p.noBlock;
      scene.add(obj);
      (this.props || (this.props = [])).push(obj);
    }

    // اللاعب
    const player = new THREE.Group();
    scene.add(player);
    this.player = player;
    const p0 = cfg.player && cfg.player.pos ? cfg.player.pos : [0, size * .6];
    player.position.set(p0[0], 0, p0[1]);
    player.rotation.y = 0;
    this.playerRadius = .45;

    let soldier = null;
    try { soldier = await loadSoldier(); } catch (e) { soldier = null; }
    this.soldier = soldier;
    if (soldier) {
      const body = skeletonClone(soldier.scene);
      body.traverse(o => { if (o.isMesh) { o.castShadow = !coarse; o.receiveShadow = false; } });
      body.scale.setScalar(.92);
      player.add(body);
      this.playerBody = body;
      this.playerMixer = new THREE.AnimationMixer(body);
      this.playerActs = {};
      for (const clip of soldier.animations) {
        const a = this.playerMixer.clipAction(clip);
        this.playerActs[clip.name] = a;
      }
      this.playPlayer('Idle');
      // سلاح في إيد الشخصية
      const gun = new THREE.Mesh(new THREE.BoxGeometry(.055, .07, .34),
        new THREE.MeshStandardMaterial({ color: '#1b1b1b', metalness: .7, roughness: .35 }));
      const hand = body.getObjectByName('mixamorig:RightHand') || body.getObjectByName('mixamorig:RightHandIndex1');
      if (hand) {
        gun.position.set(0, .04, .09);
        gun.rotation.set(Math.PI / 2, 0, 0);
        hand.add(gun);
      } else {
        gun.position.set(.28, 1.12, .32);
        player.add(gun);
      }
      this.gunMesh = gun;
    } else {
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(.35, .9, 6, 12),
        new THREE.MeshStandardMaterial({ color: '#3d6ea8', roughness: .6 }));
      body.position.y = .95; body.castShadow = true;
      player.add(body);
      const gun = new THREE.Mesh(new THREE.BoxGeometry(.1, .12, .5),
        new THREE.MeshStandardMaterial({ color: '#111' }));
      gun.position.set(.3, 1.05, .3); player.add(gun); this.gunMesh = gun;
    }

    // كشاف في الرعب/الليل
    if ((env.light === 'night') || (cfg.rules && cfg.rules.dark)) {
      const torch = new THREE.SpotLight('#ffe9c0', 26, 42, Math.PI / 7, .45, 1.4);
      torch.position.set(0, 1.5, 0);
      torch.target.position.set(0, 1.2, -6);
      player.add(torch, torch.target);
      this.torch = torch;
    }

    // كاميرا
    const camera = new THREE.PerspectiveCamera(62, 1, .1, 600);
    scene.add(camera);
    this.camera = camera;
    this.yaw = 0; this.pitch = .06;
    this.camDist = 3.6;

    // أعداء
    const enemyDefs = cfg.enemies || [];
    for (const e of enemyDefs) await this.spawnEnemy(e);
    this.state.total = this.enemies.length;

    // أهداف
    const rules = cfg.rules || {};
    this.weapon = WEAPONS[rules.weapon] || WEAPONS.pistol;
    this.state.ammo = this.weapon.ammo;
    this.state.health = rules.health || 100;
    this.maxHealth = rules.health || 100;
    this.speed = rules.speed || 5.5;
    this.objective = rules.objective || 'kill_all';
    this.timeLimit = rules.time || 0;
    this.state.time = this.timeLimit;

    if (this.objective === 'collect') {
      const n = Math.max(3, Math.min(8, Math.round((cfg.enemies || []).length + 3)));
      this.pickupTotal = n;
      for (let i = 0; i < n; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(.55, .55, .55),
          new THREE.MeshStandardMaterial({ color: '#f3d97a', emissive: '#d4af37', emissiveIntensity: .8, metalness: .6, roughness: .3 }));
        const a = (i / n) * Math.PI * 2 + rnd(-.3, .3);
        const r = size * rnd(.35, .8);
        m.position.set(Math.cos(a) * r, .45, Math.sin(a) * r);
        m.castShadow = true;
        scene.add(m);
        this.pickups.push({ mesh: m, got: false });
      }
    }
    if (this.objective === 'reach') {
      const gp = cfg.goal || [size * .6, -size * .6];
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, .16, 8, 32),
        new THREE.MeshStandardMaterial({ color: '#7cf0a0', emissive: '#2bd36b', emissiveIntensity: 1.2 }));
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(gp[0], .12, gp[1]);
      scene.add(ring);
      this.goalRing = ring;
      this.goalPos = new THREE.Vector3(gp[0], 0, gp[1]);
    }

    this.buildHud();
    this.bindInput(canvas);
    this.resize();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.clock = new THREE.Clock();
    this.started = false;
    return this;
  }

  playPlayer(name) {
    if (!this.playerActs) return;
    const next = this.playerActs[name];
    if (!next || next === this.currentAct) return;
    if (this.currentAct) this.currentAct.fadeOut(.18);
    next.reset().fadeIn(.18).play();
    this.currentAct = next;
  }

  async spawnEnemy(def) {
    const t = ENEMY_TYPES[def.type] || ENEMY_TYPES.soldier;
    const scale = def.scale || 1;
    let root;
    if (t.model === 'soldier' && this.soldier) {
      root = skeletonClone(this.soldier.scene);
      root.scale.setScalar(scale);
      root.traverse(o => {
        if (o.isMesh) {
          o.castShadow = true;
          if (t.tint) {
            o.material = o.material.clone();
            o.material.color = new THREE.Color(t.tint);
            o.material.roughness = .95;
          }
        }
      });
    } else if (t.model === 'ghost') {
      root = buildGhost();
    } else if (t.model === 'dragon') {
      root = buildDragon(scale);
    } else {
      root = buildMonster(scale);
    }
    const pos = def.pos || [rnd(-20, 20), rnd(-20, 20)];
    root.position.set(pos[0], 0, pos[1]);
    root.userData.enemyType = def.type;
    this.scene.add(root);
    const enemy = {
      root, type: def.type, hp: t.hp * (def.hpMul || 1), maxHp: t.hp * (def.hpMul || 1),
      speed: t.speed, dmg: t.dmg, range: t.range, dead: false, cool: rnd(.3, 1.2),
      mixer: null, acts: {}, floating: t.model === 'ghost' || t.model === 'dragon'
    };
    if (this.soldier && t.model === 'soldier') {
      enemy.mixer = new THREE.AnimationMixer(root);
      for (const clip of this.soldier.animations) enemy.acts[clip.name] = enemy.mixer.clipAction(clip);
      if (enemy.acts.Walk) enemy.acts.Walk.play();
    }
    root.userData.enemyRef = enemy;
    this.enemies.push(enemy);
    return enemy;
  }

  buildHud() {
    const hud = document.createElement('div');
    hud.className = 'g-hud';
    hud.innerHTML = `
      <div class="g-top">
        <div class="g-health"><i></i><span>١٠٠</span></div>
        <div class="g-obj"></div>
        <div class="g-timer"></div>
        <div class="g-sys"><button class="g-pause" type="button" aria-label="إيقاف مؤقت">⏸</button><button class="g-fs" type="button" aria-label="ملء الشاشة">⛶</button></div>
      </div>
      <div class="g-cross"><span></span><span></span></div>
      <div class="g-ammo"></div>
      <div class="g-flash"></div>
      <div class="g-center"></div>
      <div class="g-touch">
        <div class="g-stick"><i></i></div>
        <div class="g-btns"><button class="g-fire" type="button">🔫</button><button class="g-reload" type="button">↻</button></div>
      </div>`;
    this.host.appendChild(hud);
    this.hud = hud;
    this.el = {
      health: hud.querySelector('.g-health'),
      healthBar: hud.querySelector('.g-health i'),
      healthTxt: hud.querySelector('.g-health span'),
      obj: hud.querySelector('.g-obj'),
      timer: hud.querySelector('.g-timer'),
      ammo: hud.querySelector('.g-ammo'),
      flash: hud.querySelector('.g-flash'),
      center: hud.querySelector('.g-center'),
      touch: hud.querySelector('.g-touch'),
      stick: hud.querySelector('.g-stick'),
      knob: hud.querySelector('.g-stick i'),
      fire: hud.querySelector('.g-fire'),
      reload: hud.querySelector('.g-reload'),
      pause: hud.querySelector('.g-pause'),
      fs: hud.querySelector('.g-fs')
    };
    const touchMode = matchMedia('(pointer:coarse)').matches || /[?&]touch=1/.test(location.search);
    this.el.touch.style.display = touchMode ? 'block' : 'none';
  }

  bindInput(canvas) {
    const keys = this.keys;
    const onKey = (e, down) => {
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (down) keys.add(k); else keys.delete(k);
      if (down && k === 'r') this.reload();
    };
    this._kd = e => onKey(e, true);
    this._ku = e => onKey(e, false);
    addEventListener('keydown', this._kd);
    addEventListener('keyup', this._ku);

    // ماوس: قفل المؤشر للتصويب
    canvas.addEventListener('mousedown', e => {
      if (e.button !== 0) return;
      this.sfx.ensure();
      if (document.pointerLockElement !== canvas) {
        canvas.requestPointerLock && canvas.requestPointerLock();
        return;
      }
      this.firing = true;
    });
    addEventListener('mouseup', () => { this.firing = false; });
    this._mm = e => {
      if (document.pointerLockElement !== canvas) return;
      this.yaw -= e.movementX * .0022;
      this.pitch = clamp(this.pitch + e.movementY * .0018, -.55, .85);
    };
    addEventListener('mousemove', this._mm);

    // لمس: سحب للنظر
    let lookId = null, lx = 0, ly = 0;
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse') return;
      this.sfx.ensure();
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', e => {
      if (e.pointerId !== lookId) return;
      this.yaw -= (e.clientX - lx) * .006;
      this.pitch = clamp(this.pitch + (e.clientY - ly) * .004, -.55, .85);
      lx = e.clientX; ly = e.clientY;
    });
    const endLook = e => { if (e.pointerId === lookId) lookId = null; };
    canvas.addEventListener('pointerup', endLook);
    canvas.addEventListener('pointercancel', endLook);

    // عصا الحركة
    const stick = this.el.stick;
    let stickId = null;
    const setKnob = (dx, dy) => {
      this.el.knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const max = 44;
      const len = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, len / max);
      this.stickVec = { x: (dx / len) * k, y: (dy / len) * k };
    };
    stick.addEventListener('pointerdown', e => {
      e.preventDefault(); this.sfx.ensure();
      stickId = e.pointerId; stick.setPointerCapture(e.pointerId);
      const r = stick.getBoundingClientRect();
      setKnob(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    stick.addEventListener('pointermove', e => {
      if (e.pointerId !== stickId) return;
      const r = stick.getBoundingClientRect();
      setKnob(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2));
    });
    const stickEnd = e => {
      if (e.pointerId !== stickId) return;
      stickId = null; this.stickVec = { x: 0, y: 0 };
      this.el.knob.style.transform = 'translate(0,0)';
    };
    stick.addEventListener('pointerup', stickEnd);
    stick.addEventListener('pointercancel', stickEnd);

    this.el.fire.addEventListener('pointerdown', e => { e.preventDefault(); this.sfx.ensure(); this.firing = true; });
    this.el.fire.addEventListener('pointerup', () => { this.firing = false; });
    this.el.fire.addEventListener('pointercancel', () => { this.firing = false; });
    this.el.reload.addEventListener('click', () => this.reload());
    this.el.pause.addEventListener('click', e => { e.preventDefault(); this.togglePause(); });
    this.el.fs.addEventListener('click', e => { e.preventDefault(); this.toggleFullscreen(); });
  }

  togglePause() {
    if (this.state.phase === 'playing') {
      this.state.phase = 'paused';
      this.firing = false;
      if (document.pointerLockElement) document.exitPointerLock();
      this.el.center.textContent = 'متوقف — دوس ▶ لتكملة';
      this.el.pause.textContent = '▶';
    } else if (this.state.phase === 'paused') {
      this.state.phase = 'playing';
      this.el.center.textContent = '';
      this.el.pause.textContent = '⏸';
      this.clock.getDelta();
    }
  }

  toggleFullscreen() {
    const el = this.host;
    try {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } catch (e) { }
  }

  resize() {
    const host = this.host;
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.state.phase = 'playing';
    this.clock.start();
    const loop = () => {
      if (this.disposed) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(.05, this.clock.getDelta());
      this.update(dt);
      this.renderer.render(this.scene, this.camera);
    };
    loop();
  }

  reload() {
    if (this.weapon.melee || this.reloading) return;
    if (this.state.ammo >= this.weapon.ammo) return;
    this.reloading = true;
    this.el.center.textContent = 'بتحشّي…';
    setTimeout(() => {
      this.state.ammo = this.weapon.ammo;
      this.reloading = false;
      this.el.center.textContent = '';
      this.sfx.tone(420, .08, 'square', .07);
    }, this.weapon.reload * 1000);
  }

  update(dt) {
    if (this.state.phase !== 'playing') return;
    const t = performance.now() / 1000;
    this.updatePlayer(dt);
    this.updateEnemies(dt, t);
    this.updateBullets(dt);
    this.updateTracers(dt);
    if (this.firing) this.tryFire(t);
    this.updateHud(dt);
  }

  updatePlayer(dt) {
    const k = this.keys, sv = this.stickVec || { x: 0, y: 0 };
    let fwd = 0, side = 0;
    if (k.has('w') || k.has('arrowup')) fwd += 1;
    if (k.has('s') || k.has('arrowdown')) fwd -= 1;
    if (k.has('d') || k.has('arrowright')) side += 1;
    if (k.has('a') || k.has('arrowleft')) side -= 1;
    fwd += -sv.y; side += sv.x;
    const len = Math.hypot(fwd, side);
    if (len > 1) { fwd /= len; side /= len; }

    const fx = -Math.sin(this.yaw), fz = -Math.cos(this.yaw);
    const rx = -fz, rz = fx;
    const vx = (fx * fwd + rx * side), vz = (fz * fwd + rz * side);
    const speed = this.speed * (k.has('shift') ? 1.5 : 1);
    const p = this.player;
    p.position.x += vx * speed * dt;
    p.position.z += vz * speed * dt;

    // حدود الملعب
    const lim = (this.cfg.env && this.cfg.env.size ? this.cfg.env.size : 70) - 2;
    p.position.x = clamp(p.position.x, -lim, lim);
    p.position.z = clamp(p.position.z, -lim, lim);

    // تصادم مع المجسمات
    for (const o of this.props || []) {
      if (!o.userData.blocks) continue;
      if (!o.userData.rad) {
        const b = new THREE.Box3().setFromObject(o);
        const s = b.getSize(new THREE.Vector3());
        o.userData.rad = Math.max(.35, Math.min(3, Math.max(s.x, s.z) * .45));
      }
      const dx = p.position.x - o.position.x, dz = p.position.z - o.position.z;
      const d = Math.hypot(dx, dz), min = o.userData.rad + this.playerRadius;
      if (d < min && d > .001) {
        p.position.x = o.position.x + (dx / d) * min;
        p.position.z = o.position.z + (dz / d) * min;
      }
    }

    // اتجاه الجسم
    if (len > .05) {
      const target = Math.atan2(vx, vz) + Math.PI;
      let d = target - p.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      p.rotation.y += d * Math.min(1, dt * 12);
    }
    if (this.playerMixer) {
      const moving = len > .05;
      this.playPlayer(moving ? (k.has('shift') ? 'Run' : 'Walk') : 'Idle');
      this.playerMixer.update(dt * (moving ? 1 : 1));
    }

    // الكاميرا
    const dist = this.camDist, cy = Math.cos(this.pitch);
    const cx = p.position.x + Math.sin(this.yaw) * dist * cy;
    const cz = p.position.z + Math.cos(this.yaw) * dist * cy;
    this.camera.position.set(cx, p.position.y + 1.55 + Math.sin(this.pitch) * dist, cz);
    this.camera.lookAt(p.position.x, p.position.y + 1.3, p.position.z);

    // الأهداف
    if (this.objective === 'collect') {
      for (const pk of this.pickups) {
        if (pk.got) continue;
        pk.mesh.rotation.y += dt * 2;
        pk.mesh.position.y = .45 + Math.sin(performance.now() / 400) * .08;
        if (p.position.distanceTo(pk.mesh.position) < 1.4) {
          pk.got = true; pk.mesh.visible = false;
          this.sfx.tone(880, .12, 'sine', .1, 300);
          const left = this.pickups.filter(x => !x.got).length;
          if (left === 0) this.finish(true);
        }
      }
    }
    if (this.objective === 'reach' && this.goalPos) {
      this.goalRing.rotation.z += dt * .8;
      if (p.position.distanceTo(this.goalPos) < 2.4) this.finish(true);
    }
  }

  updateEnemies(dt, t) {
    const p = this.player.position;
    for (const e of this.enemies) {
      if (e.dead) {
        if (e.root.parent) {
          e.root.rotation.x = Math.min(Math.PI / 2, (e.root.rotation.x || 0) + dt * 3);
          e.fade = (e.fade || 1) - dt * .6;
          e.root.traverse(o => { if (o.isMesh) { o.material && (o.material.transparent = true); o.material && (o.material.opacity = Math.max(0, e.fade)); } });
          if (e.fade <= 0) { this.scene.remove(e.root); }
        }
        continue;
      }
      const dx = p.x - e.root.position.x, dz = p.z - e.root.position.z;
      const d = Math.hypot(dx, dz) || .001;
      const yaw = Math.atan2(dx, dz) + Math.PI;
      e.root.rotation.y = yaw;
      e.cool -= dt;
      if (d > e.range) {
        const sp = e.speed * dt;
        e.root.position.x += (dx / d) * sp;
        e.root.position.z += (dz / d) * sp;
        e.moving = true;
        if (e.mixer) {
          if (e.acts.Run) { e.acts.Walk && e.acts.Walk.stop(); if (!e.acts.Run.isRunning()) e.acts.Run.play(); }
        }
      } else {
        e.moving = false;
        if (e.mixer && e.acts.Run) e.acts.Run.stop();
        if (e.cool <= 0) {
          e.cool = 1.15;
          this.damagePlayer(e.dmg);
          e.attackT = .25;
        }
      }
      if (e.attackT > 0) {
        e.attackT -= dt;
        e.root.position.y = Math.sin((1 - e.attackT / .25) * Math.PI) * .12;
      } else if (e.floating) {
        e.root.position.y = (e.type === 'dragon' ? 1.4 : .9) + Math.sin(t * 1.7) * .18;
      }
      if (e.mixer) e.mixer.update(dt);
      if (e.root.userData.wings) animateCreature(e.root, t, e.moving);
      // إبعاد الأعداء عن بعض
      for (const o of this.enemies) {
        if (o === e || o.dead) continue;
        const ox = e.root.position.x - o.root.position.x, oz = e.root.position.z - o.root.position.z;
        const od = Math.hypot(ox, oz);
        if (od < 1.1 && od > .001) {
          e.root.position.x += (ox / od) * .02;
          e.root.position.z += (oz / od) * .02;
        }
      }
    }
  }

  tryFire(t) {
    const w = this.weapon;
    if (this.reloading) return;
    if (t - (this.lastShot || 0) < w.rate) return;
    this.lastShot = t;
    if (w.melee) { this.melee(); return; }
    if (this.state.ammo <= 0) { this.reload(); return; }
    this.state.ammo--;
    this.sfx.shot();
    this.el.flash.style.opacity = .25;
    setTimeout(() => { if (this.el) this.el.flash.style.opacity = 0; }, 60);

    const origin = this.camera.position.clone();
    const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    const aim = this.player.position.clone().addScaledVector(fwd, 45).add(new THREE.Vector3(0, 1.15, 0));
    const dir = aim.sub(origin).normalize();
    const pellets = w.pellets || 1;
    for (let i = 0; i < pellets; i++) {
      const d2 = dir.clone();
      if (w.spread) {
        d2.x += rnd(-w.spread, w.spread);
        d2.y += rnd(-w.spread, w.spread);
        d2.z += rnd(-w.spread, w.spread);
        d2.normalize();
      }
      const ray = new THREE.Raycaster(origin, d2, .1, w.range);
      const targets = this.enemies.filter(e => !e.dead).map(e => e.root);
      const hits = ray.intersectObjects(targets, true);
      let end = origin.clone().add(d2.clone().multiplyScalar(w.range));
      let hit = null;
      if (hits.length) {
        end = hits[0].point.clone();
        let o = hits[0].object, ref = null;
        while (o && !ref) { ref = o.userData && o.userData.enemyRef; o = o.parent; }
        hit = ref || null;
      }
      if (!hit) {
        // مساعدة تصويب: أقرب عدو جوه زاوية صغيرة من اتجاه الطلقة
        let best = null, bestDot = Math.cos(THREE.MathUtils.degToRad(4.5));
        for (const en of this.enemies) {
          if (en.dead) continue;
          const to = en.root.position.clone().setY(1).sub(origin);
          const dist = to.length();
          if (dist > w.range) continue;
          const dot = to.normalize().dot(d2);
          if (dot > bestDot) { bestDot = dot; best = en; }
        }
        if (best) { hit = best; end = best.root.position.clone().setY(1); }
      }
      if (hit) this.hitEnemy(hit, w.dmg);
      this.addTracer(origin.clone(), end);
    }
    if (this.state.ammo === 0) this.reload();
  }

  melee() {
    this.sfx.tone(220, .12, 'sawtooth', .1, -80);
    const p = this.player.position;
    const f = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    for (const e of this.enemies) {
      if (e.dead) continue;
      const to = e.root.position.clone().sub(p);
      const d = to.length();
      if (d < this.weapon.range && to.normalize().dot(f) > .45) this.hitEnemy(e, this.weapon.dmg);
    }
  }

  hitEnemy(e, dmg) {
    e.hp -= dmg;
    this.sfx.hit();
    const flash = e.root;
    flash.traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.material.emissiveIntensity = 1.6; setTimeout(() => { if (o.material) o.material.emissiveIntensity = 0; }, 90); } });
    this.hitMark = .12;
    if (e.hp <= 0) {
      e.dead = true;
      this.state.kills++;
      this.sfx.die();
      if (this.objective === 'kill_all' && this.state.kills >= this.enemies.length) this.finish(true);
    }
  }

  addTracer(a, b) {
    const geo = new THREE.BufferGeometry().setFromPoints([a, b]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .9 }));
    this.scene.add(line);
    this.tracers.push({ line, life: .09 });
  }

  updateTracers(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.line.material.opacity = Math.max(0, t.life / .09);
      if (t.life <= 0) { this.scene.remove(t.line); t.line.geometry.dispose(); t.line.material.dispose(); this.tracers.splice(i, 1); }
    }
  }

  updateBullets() { }

  damagePlayer(dmg) {
    if (this.state.phase !== 'playing') return;
    this.state.health -= dmg;
    this.sfx.hurt();
    if (this.el) {
      this.el.flash.style.background = 'radial-gradient(circle, rgba(180,20,20,.55), rgba(120,0,0,.15))';
      this.el.flash.style.opacity = .55;
      setTimeout(() => { if (this.el) { this.el.flash.style.opacity = 0; this.el.flash.style.background = 'radial-gradient(circle, rgba(255,240,200,.5), rgba(255,220,120,.1))'; } }, 130);
    }
    if (this.state.health <= 0) { this.state.health = 0; this.finish(false); }
  }

  updateHud(dt) {
    const s = this.state;
    if (this.timeLimit > 0) {
      if (this.objective === 'survive') {
        s.time = Math.max(0, s.time - dt);
        if (s.time <= 0) this.finish(true);
      } else {
        s.time = Math.max(0, s.time - dt);
        if (s.time <= 0) this.finish(false);
      }
    }
    const hp = Math.max(0, Math.round(s.health));
    this.el.healthBar.style.width = (hp / this.maxHealth * 100) + '%';
    this.el.healthTxt.textContent = hp;
    this.el.ammo.textContent = this.weapon.melee ? this.weapon.name : `${s.ammo} / ${this.weapon.ammo}`;
    const mm = Math.floor(s.time / 60), ss = Math.floor(s.time % 60);
    this.el.timer.textContent = this.timeLimit > 0 ? `${mm}:${String(ss).padStart(2, '0')}` : '';
    let txt = '';
    if (this.objective === 'kill_all') txt = `الأعداء: ${s.kills} / ${this.enemies.length}`;
    else if (this.objective === 'survive') txt = `اصمد: ${Math.ceil(s.time)} ث`;
    else if (this.objective === 'collect') txt = `الصناديق: ${this.pickups.filter(p => p.got).length} / ${this.pickups.length}`;
    else txt = 'اوصل للدائرة الخضراء';
    this.el.obj.textContent = txt;
    this.hitMark = Math.max(0, (this.hitMark || 0) - dt);
    const cross = this.hud.querySelector('.g-cross');
    cross.style.borderColor = this.hitMark > 0 ? '#ff5252' : 'rgba(255,255,255,.75)';
  }

  finish(win) {
    if (this.state.phase !== 'playing') return;
    this.state.phase = win ? 'won' : 'lost';
    this.firing = false;
    if (document.pointerLockElement) document.exitPointerLock();
    win ? this.sfx.win() : this.sfx.lose();
    const box = document.createElement('div');
    box.className = 'g-end ' + (win ? 'win' : 'lose');
    box.innerHTML = `<h2>${win ? 'كسبت 🎉' : 'خسرت'}</h2>
      <p>${win ? 'خلصت المهمة.' : 'العدو وصلك. جرّب تاني.'}</p>
      <div class="row"><button class="again" type="button">إعادة</button><button class="exit" type="button">خروج</button></div>`;
    this.host.appendChild(box);
    box.querySelector('.again').onclick = () => { this.hooks.onRestart && this.hooks.onRestart(); };
    box.querySelector('.exit').onclick = () => { this.hooks.onExit && this.hooks.onExit(); };
    this.hooks.onEnd && this.hooks.onEnd(win);
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (document.pointerLockElement) document.exitPointerLock();
    removeEventListener('keydown', this._kd);
    removeEventListener('keyup', this._ku);
    removeEventListener('mousemove', this._mm);
    if (this.ro) this.ro.disconnect();
    this.scene && this.scene.traverse(o => {
      if (o.isMesh) { o.geometry && o.geometry.dispose(); }
    });
    this.renderer && this.renderer.dispose();
    this.host.innerHTML = '';
  }
}
