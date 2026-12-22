// نقطة تشغيل اللعبة المصدرة (ملف HTML مستقل).
import { GameRuntime } from './runtime.js';

const LOAD_CSS = `
.g-load{position:absolute;inset:0;z-index:40;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;
 background:radial-gradient(circle at 50% 38%,#1b2230,#05060a 72%);font-family:Tahoma,system-ui,sans-serif;transition:opacity .45s ease}
.g-load.done{opacity:0;pointer-events:none}
.g-load .lg{font-size:32px;font-weight:700;color:#f3d97a;letter-spacing:1px}
.g-load .sub{font-size:13px;color:#9fb0c4;margin-top:-8px}
.g-load .bar{width:196px;height:5px;border-radius:4px;background:#1e2632;overflow:hidden}
.g-load .bar i{display:block;height:100%;width:0%;background:linear-gradient(90deg,#f3d97a,#e8b64b);transition:width .25s ease}
.g-load .pct{font-size:12px;color:#c9d3df;min-height:16px}
`;

export async function startGame(host, cfg) {
  const boot = () => {
    host.innerHTML = '';
    if (!document.getElementById('g-load-css')) {
      const st = document.createElement('style');
      st.id = 'g-load-css';
      st.textContent = LOAD_CSS;
      document.head.appendChild(st);
    }
    const stage = document.createElement('div');
    stage.className = 'game-stage';
    host.appendChild(stage);
    // شاشة تحميل: تقفل بس لما الريندر يرسم كادرات حقيقية (مش سواد)
    const load = document.createElement('div');
    load.className = 'g-load';
    load.innerHTML = '<div class="lg">الملاح</div><div class="sub">' + (cfg.name || 'لعبة') + '</div>'
      + '<div class="bar"><i></i></div><div class="pct">جاري التحميل… 0%</div>';
    stage.appendChild(load);
    const bar = load.querySelector('.bar i'), pct = load.querySelector('.pct');
    let p = 0, done = false;
    const t0 = performance.now();
    const setP = v => { p = Math.max(p, Math.min(96, v)); bar.style.width = p + '%'; pct.textContent = 'جاري التحميل… ' + Math.round(p) + '%'; };
    const iv = setInterval(() => setP(p + 4 + Math.random() * 6), 240);
    const finish = () => {
      if (done) return;
      done = true;
      clearInterval(iv);
      bar.style.width = '100%';
      pct.textContent = 'جاهز';
      setTimeout(() => {
        load.classList.add('done');
        setTimeout(() => { try { load.remove(); } catch (e) { } }, 520);
      }, 150);
    };
    const rt = new GameRuntime(stage, cfg, {
      onRestart: () => { try { rt.dispose(); } catch (e) { } boot(); },
      onExit: () => { try { rt.dispose(); } catch (e) { } boot(); }
    });
    if (/[?&]debug=1/.test(location.search)) window.__rt = rt;
    rt.load().then(() => {
      rt.start();
      let n = 0;
      const tick = () => {
        n++;
        const el = performance.now() - t0;
        const f = (rt.renderer && rt.renderer.info && rt.renderer.info.render.frame) || 0;
        if (el > 1100) setP(Math.min(96, 35 + n * 1.5));
        // لو الـmain thread واقف (تجميع شيدرز) الـrAF مش بيتنفذ، فالشاشة بتفضل ظاهرة
        if ((el > 1200 && n > 18 && f > 18) || el > 22000) finish();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }).catch(e => {
      clearInterval(iv);
      try { load.remove(); } catch (e2) { }
      host.innerHTML = '<div style="color:#f3d97a;padding:24px;font-family:Tahoma">تعذر تشغيل اللعبة: ' + (e.message || e) + '</div>';
    });
    return rt;
  };
  return boot();
}
