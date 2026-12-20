const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0,160)));
  p.on('console', m => { if (m.type()==='error' && !/favicon/.test(m.text())) errs.push('CONSOLE ' + m.text().slice(0,160)); });
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 40000 });
  await p.waitForFunction('!!window.__studio', { timeout: 30000 });
  await p.evaluate(async () => { try { await window.__studio.makeFromText('صحراء طبيعية برملة وبيوت'); } catch (e) {} });
  let info = null;
  for (let i = 0; i < 14; i++) {
    await new Promise(r => setTimeout(r, 2500));
    info = await p.evaluate(() => {
      const it = window.__studio.getItems();
      const ppl = it.filter(i => i.obj && i.obj.userData && i.obj.userData.isPerson);
      return { n: it.length, people: ppl.length, modes: ppl.map(i => i.obj.userData.animMode), ys: ppl.map(i => +i.obj.position.y.toFixed(2)),
        blink: ppl.filter(i => i.obj.userData.canBlink).length, walk: ppl.map(i => i.walk ? +i.walk.speed.toFixed(1) : 0) };
    });
    if (info.people >= 6) break;
  }
  console.log('INFO', JSON.stringify(info));
  await p.evaluate(() => window.__studio.frame());
  await new Promise(r => setTimeout(r, 1500));
  await p.screenshot({ path: '/downloads/live/scene.png' });
  await p.evaluate(() => {
    const S = window.__studio;
    const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
    const pos = it.obj.getWorldPosition(new (S.cam.position.constructor)());
    const h = (it.obj.userData.box && it.obj.userData.box.h) || 1.75;
    const hy = pos.y + h * 0.92;
    it.walk = null; if (it.anim && it.anim.play) it.anim.play('idle');
    S.cam.position.set(pos.x + 0.28, hy + 0.03, pos.z + 0.85);
    S.ctl.target.set(pos.x, hy - 0.05, pos.z); S.ctl.update();
  });
  await new Promise(r => setTimeout(r, 900));
  await p.screenshot({ path: '/downloads/live/face_open.png' });
  const log = [];
  for (let i = 0; i < 45; i++) {
    const v = await p.evaluate(() => {
      const S = window.__studio;
      const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
      let v = null;
      it.obj.traverse(o => { if (v === null && o.isMesh && o.morphTargetDictionary && o.morphTargetDictionary.eyeBlinkLeft !== undefined) v = o.morphTargetInfluences[o.morphTargetDictionary.eyeBlinkLeft]; });
      return v;
    });
    log.push(+Number(v || 0).toFixed(2));
    await p.screenshot({ path: '/downloads/live/b' + String(i).padStart(2, '0') + '.png' });
    await new Promise(r => setTimeout(r, 70));
  }
  console.log('BLINK', JSON.stringify(log));
  console.log('ERRS', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
