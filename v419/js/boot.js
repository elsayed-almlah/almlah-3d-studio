// تشغيل الاستوديو: تبويبين + ربط الورشة بمكتبة الألعاب ومصنع الألعاب.
window.__errs = [];
addEventListener('error', e => window.__errs.push(String(e.message || e)));
addEventListener('unhandledrejection', e => window.__errs.push(String((e.reason && e.reason.message) || e.reason)));

const body = document.body;
body.dataset.tab = 'game';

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

// فتح لعبة منشورة من لينك (?g=...)
async function readGameParam() {
  const m = location.search.match(/[?&]g=([^&]+)/);
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    let json;
    if (bytes[0] === 0x1f && bytes[1] === 0x8b && window.DecompressionStream) {
      const ds = new DecompressionStream('gzip');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      json = await new Response(stream).text();
    } else {
      json = decodeURIComponent(escape(bin));
    }
    return JSON.parse(json);
  } catch (e) { return null; }
}

// شاشة تحميل فورية للعبة المفتوحة من لينك — اللاعب يشوف اسم اللعبة وهو مستني
if (/[?&]g=/.test(location.search)) {
  const bl = document.createElement('div');
  bl.id = 'gBootLoad';
  bl.className = 'game-loading';
  bl.innerHTML = '<div class="gl-in"><div class="gl-title">بنجهّز اللعبة…</div><div class="gl-sub">لحظة واحدة</div>' +
    '<div class="gl-bar"><i style="width:35%"></i></div></div>';
  (document.body || document.documentElement).appendChild(bl);
}

readGameParam().then(cfg => {
  if (!cfg) { const bl = document.getElementById('gBootLoad'); if (bl) bl.remove(); return; }
  document.body.classList.add('game-only');
  const bl = document.getElementById('gBootLoad');
  if (bl) {
    const nm = String(cfg.name || '').trim();
    bl.querySelector('.gl-title').textContent = (nm && nm !== 'لعبة جديدة') ? nm : 'لعبة';
  }
  window.__openGameTab(cfg).then(() => {
    const ed = window.__gameEditor;
    if (ed && !ed.playing) ed.play();
  });
});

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
// الافتراضي: مصنع الألعاب (سيد بيفتح يعمل لعبة) — الورشة تبقى باختياره
const wantStudio = /[?&]studio=1/.test(location.search);
if (onlyGame || !wantStudio) setTab('game');
else import('./main.js').catch(e => console.error('workshop', e));
