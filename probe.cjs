const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new', args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844 });
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,300)));
  p.on('console', m => { if (m.type()==='error') console.log('CONSOLE', m.text().slice(0,200)); });
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 40000 });
  await p.waitForFunction('!!window.__studio', { timeout: 30000 });
  await p.evaluate(() => { window.__err = null; addEventListener('unhandledrejection', e => window.__err = String(e.reason && e.reason.message || e.reason)); });
  const r = await p.evaluate(async () => { try { await window.__studio.makeFromText('صحراء طبيعية برملة وبيوت وناس'); } catch (e) { return 'THROW ' + e.message; } return 'done'; });
  console.log('call', r);
  for (let i = 0; i < 12; i++) {
    await new Promise(r => setTimeout(r, 3000));
    const s = await p.evaluate(() => ({ n: window.__studio.getItems().length, names: window.__studio.getItems().map(i => i.name).slice(0, 25), err: window.__err, msg: document.querySelector('#msg') && document.querySelector('#msg').textContent }));
    console.log(i, JSON.stringify(s).slice(0, 500));
    if (s.n > 10) break;
  }
  await b.close();
})();
