// نقطة تشغيل اللعبة المصدرة (ملف HTML مستقل).
import { GameRuntime } from './runtime.js';

export async function startGame(host, cfg) {
  const boot = () => {
    host.innerHTML = '';
    const stage = document.createElement('div');
    stage.className = 'game-stage';
    host.appendChild(stage);
    const rt = new GameRuntime(stage, cfg, {
      onRestart: () => { try { rt.dispose(); } catch (e) { } boot(); },
      onExit: () => { try { rt.dispose(); } catch (e) { } boot(); }
    });
    if (/[?&]debug=1/.test(location.search)) window.__rt = rt;
    rt.load().then(() => rt.start()).catch(e => {
      host.innerHTML = '<div style="color:#f3d97a;padding:24px;font-family:Tahoma">تعذر تشغيل اللعبة: ' + (e.message || e) + '</div>';
    });
    return rt;
  };
  return boot();
}
