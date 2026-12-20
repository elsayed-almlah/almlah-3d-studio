const puppeteer = require('/tmp/hf/node_modules/puppeteer-core');
(async () => {
  const b = await puppeteer.launch({ executablePath: '/opt/google/chrome/chrome', headless: 'new', args: ['--no-sandbox','--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844 });
  p.on('console', m => console.log('CONSOLE', m.type(), m.text().slice(0,300)));
  p.on('pageerror', e => console.log('PAGEERR', e.message.slice(0,400)));
  p.on('requestfailed', r => console.log('REQFAIL', r.url().slice(0,140), r.failure() && r.failure().errorText));
  p.on('response', r => { if (r.status() >= 400) console.log('HTTP', r.status(), r.url().slice(0,140)); });
  await p.goto('http://127.0.0.1:8098/index.html', { waitUntil: 'load', timeout: 40000 });
  await new Promise(r => setTimeout(r, 12000));
  console.log('HAS', await p.evaluate(() => ({ studio: !!window.__studio, title: document.title, boot: !!window.boot })));
  await p.screenshot({ path: '/downloads/live/boot.png' });
  await b.close();
})();
