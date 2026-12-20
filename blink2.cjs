const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
const fs = require('fs');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 40000 });
  await p.waitForFunction('!!window.__studio', { timeout: 30000 });
  await p.evaluate(async () => { try { await window.__studio.makeFromText('صحراء طبيعية برملة وبيوت'); } catch (e) {} });
  for (let i = 0; i < 16; i++) {
    await new Promise(r => setTimeout(r, 2500));
    const n = await p.evaluate(() => window.__studio.getItems().filter(i => i.obj.userData && i.obj.userData.isPerson).length);
    if (n >= 6) break;
  }
  await p.evaluate(() => {
    const S = window.__studio;
    const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
    const pos = it.obj.getWorldPosition(new (S.cam.position.constructor)());
    const h = (it.obj.userData.box && it.obj.userData.box.h) || 1.75;
    const hy = pos.y + h * 0.92;
    it.walk = null; if (it.anim && it.anim.play) it.anim.play('idle');
    S.cam.position.set(pos.x + 0.22, hy + 0.02, pos.z + 0.62);
    S.ctl.target.set(pos.x, hy - 0.06, pos.z); S.ctl.update();
    S.R.render(S.scene, S.cam);
  });
  await new Promise(r => setTimeout(r, 1200));
  const frames = await p.evaluate(async () => {
    const S = window.__studio, out = [];
    for (let i = 0; i < 90; i++) {
      S.R.render(S.scene, S.cam);
      const url = S.R.domElement.toDataURL('image/png');
      let v = null;
      const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
      it.obj.traverse(o => { if (v === null && o.isMesh && o.morphTargetDictionary && o.morphTargetDictionary.eyeBlinkLeft !== undefined) v = o.morphTargetInfluences[o.morphTargetDictionary.eyeBlinkLeft]; });
      out.push({ v: +Number(v || 0).toFixed(2), url });
      await new Promise(r => setTimeout(r, 80));
    }
    return out;
  });
  const vals = frames.map(f => f.v);
  console.log('VALS', JSON.stringify(vals));
  const idx = vals.map((v, i) => [v, i]).filter(([v]) => v > 0.3).map(([, i]) => i);
  console.log('CLOSED_IDX', JSON.stringify(idx));
  for (const i of idx.slice(0, 3)) fs.writeFileSync('/downloads/live/closed_' + i + '.png', Buffer.from(frames[i].url.split(',')[1], 'base64'));
  const openIdx = vals.findIndex(v => v === 0);
  fs.writeFileSync('/downloads/live/open.png', Buffer.from(frames[openIdx < 0 ? 0 : openIdx].url.split(',')[1], 'base64'));
  await p.evaluate(() => { window.__studio.frame(); window.__studio.R.render(window.__studio.scene, window.__studio.cam); });
  await new Promise(r => setTimeout(r, 600));
  await p.screenshot({ path: '/downloads/live/scene.png' });
  await b.close();
})();
