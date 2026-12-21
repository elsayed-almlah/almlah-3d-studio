// تشغيل الاستوديو: تبويبين + ربط الورشة بمكتبة الألعاب ومصنع الألعاب.
window.__errs = [];
addEventListener('error', e => window.__errs.push(String(e.message || e)));
addEventListener('unhandledrejection', e => window.__errs.push(String((e.reason && e.reason.message) || e.reason)));

const body = document.body;
body.dataset.tab = 'studio';

const views = { studio: document.getElementById('vStudio'), game: document.getElementById('vGame') };
let editor = null;
let editorReady = null;

async function setTab(name) {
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

// فتح إعداد مشهد من الورشة جوه مصنع الألعاب
window.__openGameTab = async cfg => {
  await setTab('game');
  if (!editor) { await (editorReady || Promise.resolve()); }
  if (cfg && editor) await editor.loadCfg(cfg);
  else if (editor) editor.showNewGame();
};

// إرسال المجسم/المشهد الحالي لمكتبة الألعاب
const sendBtn = document.getElementById('sendGame');
if (sendBtn) {
  sendBtn.onclick = async () => {
    if (window.__studio && window.__studio.sendToLibrary) return window.__studio.sendToLibrary();
    sendBtn.disabled = true;
    setTimeout(() => { sendBtn.disabled = false; }, 500);
  };
}

// تهيئة الورشة (main.js بيشتغل لوحده عند الاستيراد)
const onlyGame = /[?&]only=game/.test(location.search);
if (onlyGame) setTab('game');
else import('./main.js').catch(e => console.error('workshop', e));
