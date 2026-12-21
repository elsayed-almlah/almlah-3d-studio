// تصدير لعبة HTML مستقلة — مستخدم من الورشة ومصنع الألعاب.
export async function exportGameHTML(cfg) {
  const json = JSON.stringify(cfg).replace(/</g, '\\u003c');
  // مسار ثابت (stable) عشان اللعبة المصدَّرة تفضل شغالة حتى بعد حذف النسخ القديمة
  let playUrl = new URL('./play.js', import.meta.url).href;
  let css = '';
  try {
    const stable = new URL('../../../stable/js/game/play.js', import.meta.url);
    const r = await fetch(stable, { method: 'GET' });
    if (r.ok) playUrl = stable.href;
  } catch (e) { }
  try {
    const cssUrl = playUrl.includes('/stable/')
      ? new URL('../../../stable/css/game.css', import.meta.url)
      : new URL('../../css/game.css', import.meta.url);
    css = await fetch(cssUrl).then(r => r.text());
  } catch (e) { }
  const name = (cfg.name || 'لعبة').replace(/[<>&"]/g, '');
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${name}</title>
<style>html,body{margin:0;height:100%;background:#050505;overflow:hidden;font-family:Tahoma,Arial,sans-serif}
#game{position:fixed;inset:0}.boot{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#d4af37;font-size:1.1rem}
${css}</style>
<script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js","three/addons/":"https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/"}}<\/script>
</head><body><div id="game"><div class="boot">بيتحمّل…</div></div>
<script type="module">
import { startGame } from '${playUrl}';
startGame(document.getElementById('game'), ${json});
<\/script></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  const safe = (cfg.name || 'game').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'game';
  a.href = URL.createObjectURL(blob);
  a.download = safe + '.html';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  return safe + '.html';
}
