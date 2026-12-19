// Renders film.html frame by frame (deterministic render(t)) → frames/*.jpg
// Needs the site running on :4173 (npm run build && node server.mjs) to copy the live sleigh SVG.
// Then: ffmpeg -framerate 30 -i frames/%04d.jpg -c:v libx264 -pix_fmt yuv420p -crf 24 -preset slow -movflags +faststart out.mp4
const { chromium } = require('playwright');
(async () => {
  const dir = __dirname, fps = 30;
  const b = await chromium.launch();
  const site = await b.newPage();
  await site.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
  const svg = await site.evaluate(() => document.querySelector('.xm-sleigh').innerHTML);
  await site.close();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto('file://' + dir + '/film.html', { waitUntil: 'networkidle' });
  await p.evaluate((s) => { document.getElementById('sleigh').innerHTML = s; }, svg);
  await p.evaluate(() => document.fonts.ready);
  const only = process.argv[2];
  if (only) {
    for (const s of only.split(',')) { await p.evaluate(t => render(t), +s); await p.screenshot({ path: `${dir}/prev-${s}.jpg`, type: 'jpeg', quality: 80 }); }
  } else {
    const n = Math.round((await p.evaluate(() => DUR)) * fps);
    require('fs').mkdirSync(dir + '/frames', { recursive: true });
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => render(t), i / fps);
      await p.screenshot({ path: `${dir}/frames/${String(i).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 90 });
    }
    console.log('frames', n);
  }
  await b.close();
})();
