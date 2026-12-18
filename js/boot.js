// تشغيل الاستوديو: تبويبين + ربط الورشة بمكتبة الألعاب.
import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { assets, newId } from './game/store.js';


window.__errs=[];
addEventListener('error',e=>window.__errs.push(String(e.message||e)));
addEventListener('unhandledrejection',e=>window.__errs.push(String((e.reason&&e.reason.message)||e.reason)));

const body = document.body;
body.dataset.tab = 'studio';

const views = { studio: document.getElementById('vStudio'), game: document.getElementById('vGame') };
let editor = null;
let editorReady = null;

function setTab(name) {
  if (!views[name]) return;
  body.dataset.tab = name;
  for (const [k, v] of Object.entries(views)) v.hidden = k !== name;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  document.getElementById('tgl').style.display = name === 'studio' ? '' : 'none';
  if (name === 'game') {
    if (!editorReady) {
      editorReady = import('./game/editor.js').then(async m => {
        editor = new m.GameEditor();
        await editor.init();
        window.__gameEditor = editor;
        return editor;
      }).catch(e => {
        const el = document.getElementById('gmsg');
        if (el) { el.textContent = 'تعذر تحميل مصنع الألعاب: ' + (e.message || e); el.className = 'show bad'; }
        console.error(e);
      });
    } else if (editor) {
      editor.refreshLib();
      editor.loadList();
    }
  }
}

document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => setTab(b.dataset.tab));

// إرسال المجسم الحالي من الورشة لمكتبة الألعاب
const sendBtn = document.getElementById('sendGame');
if (sendBtn) {
  sendBtn.onclick = async () => {
    const info = document.getElementById('gameLibInfo');
    const model = window.__studio && window.__studio.getModel ? window.__studio.getModel() : null;
    if (!model) { if (info) info.textContent = 'اعمل أو استورد مجسم الأول.'; return; }
    sendBtn.disabled = true;
    sendBtn.textContent = '⏳ جاري التحويل…';
    try {
      const glb = await new Promise((res, rej) => new GLTFExporter().parse(model, res, rej, { binary: true }));
      const name = (model.name || 'مجسم') + ' — ' + new Date().toLocaleTimeString('ar-EG');
      await assets.put({ id: newId(), name, glb, t: Date.now() });
      if (info) info.textContent = `تمت إضافة «${model.name || 'مجسم'}» لمكتبة الألعاب. هتلاقيه في تبويب مصنع الألعاب.`;
      if (editor) editor.refreshLib();
    } catch (e) {
      if (info) info.textContent = 'تعذر التحويل: ' + (e.message || e);
    } finally {
      sendBtn.disabled = false;
      sendBtn.textContent = '🎮 أرسل المجسم الحالي لمكتبة الألعاب';
    }
  };
}

// تهيئة الورشة (main.js بيشتغل لوحده عند الاستيراد)
const onlyGame = /[?&]only=game/.test(location.search);
if (onlyGame) setTab('game');
if (/[?&]play=1/.test(location.search)) {
  setTimeout(() => { const e = window.__gameEditor; if (e) { document.querySelector('.tpl[data-tpl=action]')?.click(); setTimeout(() => document.getElementById('gPlay').click(), 900); } }, 2500);
}
else import('./main.js').catch(e => console.error('workshop', e));
