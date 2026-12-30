// تصدير لعبة HTML مستقلة — مستخدم من الورشة ومصنع الألعاب.
const CDN = 'https://cdn.jsdelivr.net/npm/three@0.160.0/';
const CDN_MAP = {
  'three': CDN + 'build/three.module.min.js',
  'three/addons/': CDN + 'examples/jsm/',
};

async function textOf(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('fetch ' + url);
  return r.text();
}

async function b64Of(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('fetch ' + url);
  const b = new Uint8Array(await r.arrayBuffer());
  let bin = '';
  const CH = 0x8000;
  for (let i = 0; i < b.length; i += CH) bin += String.fromCharCode.apply(null, b.subarray(i, i + CH));
  return 'data:model/gltf-binary;base64,' + btoa(bin);
}

// يجمع كود اللعبة كله (three + الموديولات + المجسم) في ملف HTML واحد يشتغل من غير نت
export async function exportGameOfflineHTML(cfg) {
  const siteRoot = new URL('../../', import.meta.url);
  const SPEC = /(?:from\s*|import\s*)(['"])([^'"]+)\1/g;
  const MODS = {}, EDGES = {};
  const seen = new Set();
  const resolve = (fromId, spec) => {
    if (spec === 'three') return 'three';
    if (spec.startsWith('three/addons/')) return 'three/addons/' + spec.slice(13);
    if (spec.startsWith('.')) {
      const u = new URL(spec, new URL(fromId, siteRoot));
      return u.href.slice(siteRoot.href.length);
    }
    return null;
  };
  const load = async (id) => {
    if (seen.has(id)) return;
    seen.add(id);
    const src = id === 'three' ? await textOf(CDN_MAP.three)
      : id.startsWith('three/addons/') ? await textOf(CDN_MAP['three/addons/'] + id.slice(13))
        : await textOf(new URL(id, siteRoot).href);
    MODS[id] = src;
    EDGES[id] = {};
    const deps = [];
    for (const m of src.matchAll(SPEC)) {
      const spec = m[2];
      const rid = resolve(id, spec);
      if (!rid) continue;
      EDGES[id][spec] = rid;
      deps.push(rid);
    }
    for (const d of deps) await load(d);
  };
  await load('js/game/play.js');

  // ترتيب توبولوجي: كل موديول بعد اللي بيستورده
  const order = [], state = {};
  const visit = (id) => {
    if (state[id] === 2) return;
    if (state[id] === 1) return;
    state[id] = 1;
    for (const rid of Object.values(EDGES[id] || {})) if (rid !== id) visit(rid);
    state[id] = 2;
    order.push(id);
  };
  for (const id of Object.keys(MODS)) visit(id);

  // المجسمات كـ data URL عشان تشتغل أوفلاين
  const assets = {};
  try { assets.creature = await b64Of(new URL('../../../assets/creature.glb', import.meta.url).href); } catch (e) { }
  // الإنسان الواقعي (ريمي) مضمّن — أى لعبة لازم يبقى فيها بنى آدم حقيقي
  try { assets.human = await b64Of(new URL('../../../assets/people/remy.glb', import.meta.url).href); } catch (e) { }
  // import.meta.url جوه blob مش بيسمح بمسارات نسبية — نبدّله بمسار الموديول الأصلي
  for (const id of Object.keys(MODS)) {
    const abs = id === 'three' ? CDN_MAP.three
      : id.startsWith('three/addons/') ? CDN_MAP['three/addons/'] + id.slice(13)
        : new URL(id, siteRoot).href;
    MODS[id] = MODS[id].split('import.meta.url').join(JSON.stringify(abs));
  }
  // المجسمات المضمّنة: أي موديول بيبني مسار assets/... يتحوّل لـ data URL مضمّن
  for (const id of Object.keys(MODS)) {
    MODS[id] = MODS[id]
      .replace(/new URL\(['"][^'"]*assets\/soldier\.glb['"][^)]*\)\.href/g, '(window.__OFF&&window.__OFF.soldier)')
      .replace(/new URL\(['"][^'"]*assets\/creature\.glb['"][^)]*\)\.href/g, '(window.__OFF&&window.__OFF.creature)')
      .replace(/new URL\(['"][^'"]*assets\/people\/remy\.glb['"][^)]*\)\.href/g, '(window.__OFF&&window.__OFF.human)');
  }

  let css = '';
  try { css = await textOf(new URL('css/game.css', siteRoot).href); } catch (e) { }
  const js = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
  const name = (cfg.name || 'لعبة').replace(/[<>&"]/g, '');
  const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${name}</title>
<style>html,body{margin:0;height:100%;background:#050505;overflow:hidden;font-family:Tahoma,Arial,sans-serif}
#game{position:fixed;inset:0}.boot{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;color:#d4af37;font-size:1.1rem}
${css}</style>
</head><body><div id="game"><div class="boot">بيتحمّل…</div></div>
<div style="position:fixed;bottom:2px;left:0;right:0;text-align:center;font:10px Tahoma,Arial;color:rgba(255,255,255,.45);pointer-events:none">مجسم الجندي: Mixamo عبر three.js — github.com/mrdoob/three.js · التعلب: Khronos glTF Samples (CC BY 4.0)</div>
<script type="application/json" id="off-mods">${js(MODS)}</script>
<script type="application/json" id="off-edges">${js(EDGES)}</script>
<script type="application/json" id="off-order">${js(order)}</script>
<script type="application/json" id="off-assets">${js(assets)}</script>
<script type="application/json" id="off-cfg">${js(cfg)}</script>
<script type="module">
const $ = id => JSON.parse(document.getElementById(id).textContent);
const boot = document.querySelector('.boot');
try {
  const MODS = $('off-mods'), EDGES = $('off-edges'), ORDER = $('off-order'), CFG = $('off-cfg');
  window.__OFF = $('off-assets');
  const urls = {};
  for (const id of ORDER) {
    let src = MODS[id] || '';
    src = src.replace(/(from\\s*|import\\s*)(['"])([^'"]+)\\2/g, (m, p, q, spec) => {
      const r = (EDGES[id] || {})[spec];
      return p + q + (r && urls[r] ? urls[r] : spec) + q;
    });
    urls[id] = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
  }
  const mod = await import(urls['js/game/play.js']);
  window.__game = await mod.startGame(document.getElementById('game'), CFG);
  if (boot) boot.remove();
} catch (e) {
  window.__offErr = String((e && e.stack) || e);
  if (boot) boot.textContent = 'مشكلة في التحميل: ' + String((e && e.message) || e);
}
<\/script></body></html>`;
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const a = document.createElement('a');
  const safe = (cfg.name || 'game').replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'game';
  a.href = URL.createObjectURL(blob);
  a.download = safe + '-offline.html';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 120000);
  return safe + '-offline.html';
}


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
<div style="position:fixed;bottom:2px;left:0;right:0;text-align:center;font:10px Tahoma,Arial;color:rgba(255,255,255,.45);pointer-events:none">مجسم الجندي: Mixamo عبر three.js — github.com/mrdoob/three.js · التعلب: Khronos glTF Samples (CC BY 4.0)</div>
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
