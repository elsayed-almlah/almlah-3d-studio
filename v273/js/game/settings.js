// إعدادات الصوت — بتتحفظ في المتصفح نفسه (بدون حساب ولا سيرفر).
const KEY = 'elmallah_sfx';

export const sfxSettings = { muted: false, vol: 0.8 };

export function loadSfx() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const o = JSON.parse(raw);
      if (typeof o.muted === 'boolean') sfxSettings.muted = o.muted;
      if (typeof o.vol === 'number') sfxSettings.vol = Math.max(0, Math.min(1, o.vol));
    }
  } catch (e) { }
  return sfxSettings;
}

export function saveSfx() {
  try { localStorage.setItem(KEY, JSON.stringify({ muted: sfxSettings.muted, vol: sfxSettings.vol })); } catch (e) { }
  return sfxSettings;
}

loadSfx();
