// مراحل اللعبة: تشغيل أكتر من مستوى ورا بعض في نفس الجلسة.
// الفكرة: أي لعبة ليها cfg.stages = [{name, env?, props?, enemies?, player?, goal?, rules?}]
// بتتلاعب مرحلة ورا مرحلة، والانتقال لما تخلص، والتقدم بيتحفظ عشان ترجع تكمل من مكانك.
import { GameRuntime } from './runtime.js';

const keyOf = cfg => 'almlah_stage_' + ((cfg && (cfg.id || cfg.name)) || 'game');

export function savedStage(cfg) {
  try { return Math.max(0, +(localStorage.getItem(keyOf(cfg)) || 0) || 0); } catch (e) { return 0; }
}
export function saveStage(cfg, i) {
  try { localStorage.setItem(keyOf(cfg), String(Math.max(0, i | 0))); } catch (e) { }
}
export function clearStage(cfg) {
  try { localStorage.removeItem(keyOf(cfg)); } catch (e) { }
}

export function stageCount(cfg) {
  return (cfg && Array.isArray(cfg.stages) && cfg.stages.length) ? cfg.stages.length : 1;
}

// دمج المرحلة فوق إعدادات اللعبة الأساسية: المرحلة بتورّث أي حاجة مش محددة فيها
export function stageCfg(cfg, i) {
  const list = (cfg && Array.isArray(cfg.stages)) ? cfg.stages : null;
  if (!list || !list.length) return cfg;
  const n = list.length;
  const s = list[Math.max(0, Math.min(n - 1, i))] || {};
  const out = JSON.parse(JSON.stringify(cfg));
  delete out.stages;
  if (s.name) out.name = s.name;
  if (s.env) out.env = { ...(out.env || {}), ...s.env };
  if (s.props) out.props = s.props;
  if (s.enemies) out.enemies = s.enemies;
  if (s.player) out.player = { ...(out.player || {}), ...s.player };
  if (s.goal) out.goal = s.goal;
  if (s.nav !== undefined) out.nav = s.nav;
  out.rules = { ...(out.rules || {}), ...(s.rules || {}) };
  return out;
}

// غلاف حوالين GameRuntime بنفس الشكل (load/start/dispose/renderer)
// عشان أي مكان بينشئ GameRuntime يشتغل بالمراحل من غير تغيير في باقي الكود.
export class StageRuntime {
  constructor(host, cfg, hooks = {}) {
    this.host = host;
    this.cfg = cfg;
    this.hooks = hooks;
    this.total = stageCount(cfg);
    this.idx = Math.min(savedStage(cfg), this.total - 1);
    this.rt = null;
    this.disposed = false;
    this._badge = null;
  }

  get renderer() { return this.rt && this.rt.renderer; }
  // نفس واجهة GameRuntime اللى بره بيستخدمها (الصوت والحالة)
  get sfx() { return this.rt && this.rt.sfx; }
  get state() { return (this.rt && this.rt.state) || { phase: 'idle' }; }

  async load() { await this._make(this.idx); }

  start() {
    if (!this.rt) return;
    this.rt.start();
    this._badgeUpdate();
  }

  _make(i) {
    const sub = stageCfg(this.cfg, i);
    sub.name = (this.cfg.name || 'لعبة') + (this.total > 1 ? ' — مرحلة ' + (i + 1) : '');
    const rt = new GameRuntime(this.host, sub, {
      onRestart: () => { this.hooks.onRestart && this.hooks.onRestart(); },
      onExit: () => { this.hooks.onExit && this.hooks.onExit(); },
      onStep: p => { this.hooks.onStep && this.hooks.onStep(p); },
      onEnd: win => this._end(win)
    });
    this.rt = rt;
    return rt.load();
  }

  async _advance() {
    if (this.disposed) return;
    const next = this.idx + 1;
    if (next >= this.total) return;
    try { this.rt && this.rt.dispose && this.rt.dispose(); } catch (e) { }
    this.idx = next;
    saveStage(this.cfg, next);
    await this._make(next);
    if (this.disposed) return;
    this.rt.start();
    this._badgeUpdate();
  }

  _end(win) {
    if (this.disposed) return;
    const more = this.idx + 1 < this.total;
    if (win && more) {
      // شيل كارت الفوز بتاع المرحلة، واعرض كارت الانتقال
      const old = this.host.querySelector('.g-end');
      if (old) old.remove();
      const card = document.createElement('div');
      card.className = 'g-end win';
      card.innerHTML = `<div class="g-end-card"><h2>خلصت المرحلة ${this.idx + 1}</h2>
        <p>فاضل ${this.total - this.idx - 1} مرحلة.</p>
        <div class="row"><button class="again" type="button">المرحلة اللي بعدها</button></div></div>`;
      this.host.appendChild(card);
      let moved = false;
      const go = () => { if (moved) return; moved = true; try { card.remove(); } catch (e) { } this._advance(); };
      card.querySelector('.again').onclick = go;
      setTimeout(go, 2600);
      return;
    }
    if (win) { clearStage(this.cfg); }
    this.hooks.onEnd && this.hooks.onEnd(win);
  }

  _badgeUpdate() {
    if (this.total < 2) return;
    if (!this._badge || !this._badge.isConnected) {
      const b = document.createElement('div');
      b.className = 'g-stage-badge';
      b.style.cssText = 'position:absolute;top:120px;inset-inline-start:10px;z-index:30;padding:5px 11px;border-radius:999px;' +
        'background:rgba(8,12,18,.62);color:#f3d97a;font:600 12px/1 Tahoma,system-ui,sans-serif;' +
        'border:1px solid rgba(243,217,122,.35);pointer-events:none';
      this.host.appendChild(b);
      this._badge = b;
    }
    this._badge.textContent = `المرحلة ${this.idx + 1} من ${this.total}`;
  }

  dispose() {
    this.disposed = true;
    try { this._badge && this._badge.remove(); } catch (e) { }
    try { this.rt && this.rt.dispose && this.rt.dispose(); } catch (e) { }
  }
}
