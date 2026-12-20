const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new',
    args: ['--no-sandbox','--disable-dev-shm-usage','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push('PAGEERR ' + e.message.slice(0,140)));
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 40000 });
  await p.waitForFunction('!!window.__studio', { timeout: 30000 });
  await p.evaluate(async () => { try { await window.__studio.makeFromText('صحراء طبيعية برملة وبيوت'); } catch (e) {} });
  for (let i = 0; i < 14; i++) { await new Promise(r => setTimeout(r, 2500)); const n = await p.evaluate(() => window.__studio.getItems().filter(i => i.obj.userData && i.obj.userData.isPerson).length); if (n >= 6) break; }
  const d = await p.evaluate(() => {
    const S = window.__studio;
    const ppl = S.getItems().filter(i => i.obj.userData && i.obj.userData.isPerson);
    return ppl.map(it => {
      const acts = it.anim.acts || {};
      const running = Object.entries(acts).filter(([k, a]) => a.isRunning()).map(([k, a]) => k + ':' + a.getEffectiveWeight().toFixed(2));
      let armQ = null, boneName = null;
      it.obj.traverse(o => { if (o.isBone && /LeftArm$/.test(o.name) && !boneName) { boneName = o.name; armQ = [o.rotation.x, o.rotation.y, o.rotation.z].map(v => +v.toFixed(2)); } });
      return { name: it.name, walk: it.walk ? +it.walk.speed.toFixed(1) : 0, running, arm: armQ, bone: boneName, y: +it.obj.position.y.toFixed(2) };
    });
  });
  console.log('DIAG', JSON.stringify(d, null, 0));
  console.log('ERRS', JSON.stringify(errs.slice(0, 4)));
  await b.close();
})();
