const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
(async () => {
  const browser = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader','--window-size=390,844'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  const errs = [];
  page.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0,200)));
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0,200)); });
  await page.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction('!!window.__studio', { timeout: 40000 });
  console.log('booted');
  const built = await page.evaluate(async () => {
    try { await window.__studio.makeFromText('صحراء طبيعية برملة وبيوت وناس'); return 'ok'; }
    catch (e) { return 'ERR ' + e.message; }
  });
  console.log('build', built);
  const t0 = Date.now();
  let info = null;
  while (Date.now() - t0 < 90000) {
    info = await page.evaluate(() => {
      const items = window.__studio.getItems();
      const ppl = items.filter(i => i.obj && i.obj.userData && i.obj.userData.isPerson);
      return { total: items.length, people: ppl.length, modes: ppl.map(i => i.obj.userData.animMode), ys: ppl.map(i => +i.obj.position.y.toFixed(3)),
        blink: ppl.map(i => !!i.obj.userData.canBlink), walk: ppl.map(i => i.walk ? +i.walk.speed.toFixed(2) : 0),
        clips: ppl.map(i => i.anim && i.anim.acts ? Object.keys(i.anim.acts).slice(0,8) : []) };
    });
    if (info.people >= 6) break;
    await new Promise(r => setTimeout(r, 2000));
  }
  console.log('INFO', JSON.stringify(info));
  await page.evaluate(() => window.__studio.frame());
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: '/downloads/live/scene.png' });
  await page.evaluate(() => {
    const S = window.__studio;
    const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
    const p = it.obj.getWorldPosition(new (it.obj.position.constructor)());
    const b = it.obj.userData.box || { h: 1.75 };
    const headY = p.y + (b.h || 1.75) * 0.93;
    it.walk = null; if (it.anim && it.anim.play) it.anim.play('idle');
    S.cam.position.set(p.x + 0.35, headY + 0.02, p.z + 0.95);
    S.ctl.target.set(p.x, headY - 0.06, p.z);
    S.ctl.update();
  });
  await new Promise(r => setTimeout(r, 800));
  await page.screenshot({ path: '/downloads/live/face_open.png' });
  const log = [];
  for (let i = 0; i < 40; i++) {
    const v = await page.evaluate(() => {
      const S = window.__studio;
      const it = S.getItems().find(i => i.obj.userData && i.obj.userData.isPerson);
      let v = null;
      it.obj.traverse(o => { if (v === null && o.isMesh && o.morphTargetDictionary && o.morphTargetDictionary.eyeBlinkLeft !== undefined) v = o.morphTargetInfluences[o.morphTargetDictionary.eyeBlinkLeft]; });
      return v;
    });
    log.push(+Number(v || 0).toFixed(2));
    await page.screenshot({ path: '/downloads/live/b' + String(i).padStart(2, '0') + '.png' });
    await new Promise(r => setTimeout(r, 90));
  }
  console.log('BLINKLOG', JSON.stringify(log));
  console.log('ERRS', JSON.stringify(errs.slice(0, 6)));
  await browser.close();
})();
