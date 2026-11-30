// Usage: node harness.js <html> <outPrefix> [--metric] [--shots=full,heart] [--hook]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
// Optional local copies of the HRA GLBs (falls back to the network if absent)
const ASSETS = process.env.VH_ASSETS || path.join(__dirname, '.assets');
const [htmlPath, outPrefix, ...flags] = process.argv.slice(2);
const opt = k => flags.find(f => f.startsWith('--' + k));
(async () => {
  let html = fs.readFileSync(htmlPath, 'utf8');
  if (opt('hook')) html = html.replace(/\n    animate\(\);\n  \}\)\(\);/, "\n    animate();\n    window.__cv={THREE,scene,camera,rootGroup,realBodyGroup,fallbackBodyGroup,interactiveMeshes,structureMeshes,flowTracks,camState,CAMERA_PRESETS,flyToPreset,get loaded(){return loadedRealCount;}};\n  })();");
  const tw = fs.readFileSync(path.join(__dirname, '..', 'css', 'tailwind.css'), 'utf8');
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const logs = [];
  page.on('console', m => logs.push(m.type() + ': ' + m.text()));
  page.on('pageerror', e => logs.push('PAGEERROR: ' + e.message));
  await page.route('**/*', async route => {
    const u = route.request().url();
    if (u.endsWith('.glb') && opt('log-glb')) console.log('GLB request:', u.replace(/^.*\/(models|VH_Male)/, '$1'));
    if (u.startsWith('http://app.local/index.html')) return route.fulfill({ body: html, contentType: 'text/html' });
    if (u.startsWith('http://app.local/')) { // other repo files (e.g. models/*.glb) served relative to the page
      const f = path.join(path.dirname(path.resolve(htmlPath)), decodeURIComponent(new URL(u).pathname));
      if (opt('no-local') || (u.endsWith('.glb') && opt('offline')) || !fs.existsSync(f)) return route.fulfill({ status: 404, body: '' });
      return route.fulfill({ path: f, contentType: f.endsWith('.glb') ? 'model/gltf-binary' : undefined });
    }
    const npm = u.match(/^https:\/\/cdn\.jsdelivr\.net\/npm\/((?:@[^/]+\/)?[^@/]+)@[^/]+\/(.*)$/); // pinned CDN -> local node_modules
    if (npm) { const f = path.join(__dirname, 'node_modules', npm[1], npm[2]); if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: 'application/javascript' }); }
    if (u.includes('meshopt_decoder.js')) return route.fulfill({ path: path.join(__dirname, 'node_modules/three/examples/js/libs/meshopt_decoder.js'), contentType: 'application/javascript' });
    if (u.includes('cdn.tailwindcss.com')) return route.fulfill({ contentType: 'application/javascript', body: 'window.tailwind={};document.head.insertAdjacentHTML("beforeend",' + JSON.stringify('<style>' + tw + '</style>') + ');' });
    if (u.includes('three.min.js') || /three@[\d.]+\/build\/three\.min\.js/.test(u)) return route.fulfill({ path: path.join(__dirname, 'node_modules/three/build/three.min.js'), contentType: 'application/javascript' });
    if (u.includes('GLTFLoader.js')) return route.fulfill({ path: path.join(__dirname, 'node_modules/three/examples/js/loaders/GLTFLoader.js'), contentType: 'application/javascript' });
    if (u.endsWith('.glb') && opt('offline')) return route.abort();
    if (u.endsWith('.glb')) { const f = path.join(ASSETS, decodeURIComponent(u.split('/').pop())); if (fs.existsSync(f)) return route.fulfill({ path: f, contentType: 'model/gltf-binary', headers: { 'access-control-allow-origin': '*' } }); }
    if (u.includes('fonts.g')) return route.abort();
    return route.continue();
  });
  const results = {};
  await page.goto('http://app.local/index.html' + (opt('query') ? '?' + opt('query').slice(8) : (opt('hook') ? '' : '?debug')));
  if (opt('wait-models')) { // wait until every GLB has loaded (or fallen back), then let frames settle
    await page.waitForFunction(() => window.__cv && window.__cv.loaded >= window.__cv.total, null, { timeout: 120000 });
    await page.waitForTimeout(2000);
  } else await page.waitForTimeout(+(opt('wait') || '--wait=9000').split('=')[1]);
  const shots = (opt('shots') || '--shots=full').replace('--shots=', '').split(',');
  for (const s of shots) {
    if (s.startsWith('key=')) { // keyboard on the focused 3D canvas, e.g. key=n or key=3
      await page.focus('#three-canvas'); await page.keyboard.press(s.slice(4)); await page.waitForTimeout(600);
      await page.evaluate(() => { const c = window.__cv.camState; c.theta = c.goalTheta; c.phi = c.goalPhi; c.radius = c.goalRadius; c.target.copy(c.goalTarget); });
      await page.waitForTimeout(1000); await page.screenshot({ path: `${outPrefix}-${s.replace(/[^a-z0-9]+/gi, '_')}.png` }); continue;
    }
    if (s.startsWith('click=')) { // click a UI control (CSS selector), e.g. click=[data-dom="left"]
      await page.click(s.slice(6)); await page.waitForTimeout(800);
      await page.evaluate(() => { const c = window.__cv.camState; c.theta = c.goalTheta; c.phi = c.goalPhi; c.radius = c.goalRadius; c.target.copy(c.goalTarget); });
      await page.waitForTimeout(1200); await page.screenshot({ path: `${outPrefix}-${s.replace(/[^a-z0-9]+/gi, '_')}.png` }); continue;
    }
    if (s.startsWith('path=')) { await page.evaluate(k => document.querySelector(`.path-btn[data-path="${k.split('+')[0]}"]`).click(), s.slice(5)); await page.waitForTimeout(800);
      const cam = s.split('+')[1]; if (cam) await page.evaluate(k => { document.querySelector(`.cam-btn[data-cam="${k}"]`).click(); const c = window.__cv.camState; c.theta = c.goalTheta; c.phi = c.goalPhi; c.radius = c.goalRadius; c.target.copy(c.goalTarget); }, cam); await page.waitForTimeout(1500); }
    else if (s !== 'page') {
      await page.evaluate(k => { const [key, th] = k.split('@'); const b = document.querySelector(`.cam-btn[data-cam="${key}"]`); if (b) b.click();
        const c = window.__cv && window.__cv.camState; if (c) { if (th) c.goalTheta = +th; c.theta = c.goalTheta; c.phi = c.goalPhi; c.radius = c.goalRadius; c.target.copy(c.goalTarget); } }, s);
      await page.waitForTimeout(+(opt('settle') || '--settle=1500').split('=')[1]);
    }
    await page.screenshot({ path: `${outPrefix}-${s.replace('@','_').replace(/[=+]/g,'_')}.png` });
  }
  if (opt('metric')) {
    const r = await page.evaluate(() => {
      const { THREE, realBodyGroup, fallbackBodyGroup, interactiveMeshes } = window.__cv;
      const bodyMeshes = [];
      const src = realBodyGroup.children.length ? realBodyGroup : fallbackBodyGroup;
      src.updateMatrixWorld(true);
      src.traverse(o => { if (o.isMesh) bodyMeshes.push(o); });
      const rc = new THREE.Raycaster(); // slightly tilted, non-axis-aligned rays: a ray lying exactly in a loft ring's plane would hit shared edges twice
      const dirs = [new THREE.Vector3(1, 0.013, 0.007).normalize(), new THREE.Vector3(0.011, -0.017, 1).normalize(), new THREE.Vector3(-0.6, 0.019, -0.8).normalize()];
      const insideOne = (p, mesh) => { let votes = 0; for (const d of dirs) { rc.set(p, d); if (rc.intersectObject(mesh, false).length % 2 === 1) votes++; } return votes >= 2; };
      const inside = p => bodyMeshes.some(mesh => insideOne(p, mesh)); // union of (possibly overlapping) closed shells
      const per = {}; const outPts = []; const v = new THREE.Vector3(); let tot = 0, out = 0;
      const t0 = performance.now();
      const skip = new Set(['pericardium']);
      interactiveMeshes.forEach(m => {
        const sid = m.userData.structureId; if (skip.has(sid)) return;
        let vis = true; m.traverseAncestors(a => { if (!a.visible) vis = false; }); if (!m.visible || !vis) return;
        m.updateMatrixWorld(true);
        const pos = m.geometry.attributes.position; const stride = Math.max(1, Math.floor(pos.count / 40));
        for (let i = 0; i < pos.count; i += stride) {
          v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          const ok = inside(v); tot++; per[sid] = per[sid] || [0, 0]; per[sid][0]++;
          if (!ok) { out++; per[sid][1]++; if (outPts.length < 40) outPts.push([sid, (m.userData.label||''), +(v.x/9.56).toFixed(3), +(v.y/9.56).toFixed(3), +(v.z/9.56).toFixed(3)]); }
        }
      });
      return { outPts, body: src === realBodyGroup ? 'real' : 'fallback', tot, out, pct: (100 * out / tot).toFixed(1), per, ms: Math.round(performance.now() - t0) };
    });
    console.log(JSON.stringify(r, null, 1));
    results.metric = r;
  }
  if (opt('a11y')) {
    results.a11y = await page.evaluate(() => ({
      canvasFocusable: document.getElementById('three-canvas').tabIndex === 0,
      live: (document.getElementById('sr-live') || {}).textContent || '',
      pressedButtons: document.querySelectorAll('[aria-pressed]').length,
      unlabeledButtons: [...document.querySelectorAll('button')].filter(b => !(b.textContent.trim() || b.getAttribute('aria-label'))).length
    }));
    console.log('A11Y ' + JSON.stringify(results.a11y));
  }
  if (opt('pick')) {
    // Picking check: fire a ray from the camera at each labelled real mesh (e.g. coronaries) and
    // confirm the ray actually hits real geometry (catches quantized-attribute raycast bugs).
    const r = await page.evaluate(re => {
      const { THREE, camera, interactiveMeshes } = window.__cv; const rx = new RegExp(re, 'i');
      camera.updateMatrixWorld(true); const rc = new THREE.Raycaster(); const res = { tested: 0, hit: 0, misses: [] };
      interactiveMeshes.filter(m => m.userData.label && rx.test(m.userData.label)).forEach(m => {
        m.updateMatrixWorld(true);
        const g = m.geometry, idx = g.index, pos = g.attributes.position, t = Math.floor((idx ? idx.count : pos.count) / 6) * 3;
        const vi = k => (idx ? idx.getX(t + k) : t + k), v = k => new THREE.Vector3().fromBufferAttribute(pos, vi(k));
        const c = v(0).add(v(1)).add(v(2)).multiplyScalar(1 / 3).applyMatrix4(m.matrixWorld); // a point ON the mesh
        rc.set(camera.position, c.clone().sub(camera.position).normalize());
        res.tested++; if (rc.intersectObject(m, false).length) res.hit++; else res.misses.push(m.userData.label);
      });
      return res;
    }, opt('pick').split('=')[1]);
    console.log('PICK ' + JSON.stringify(r));
    results.pick = r;
  }
  console.log(logs.filter(l => !l.includes('tailwind')).slice(0, 30).join('\n'));
  await browser.close();
  if (opt('assert')) {
    // CI gate: no vessel point outside the body, every picked mesh hit, and no page errors.
    const fails = [];
    if (results.metric && results.metric.out > 0) fails.push(`${results.metric.out} vessel points outside the body (${results.metric.pct}%)`);
    if (results.metric && results.metric.tot < 3000) fails.push(`only ${results.metric.tot} vessel points sampled (scene incomplete?)`);
    if (opt('expect-body') && results.metric && results.metric.body !== opt('expect-body').split('=')[1]) fails.push(`body shell was '${results.metric.body}'`);
    if (results.pick && (results.pick.tested === 0 || results.pick.hit < results.pick.tested)) fails.push(`picking missed: ${JSON.stringify(results.pick)}`);
    if (results.a11y && (!results.a11y.canvasFocusable || !results.a11y.live || results.a11y.pressedButtons < 10 || results.a11y.unlabeledButtons)) fails.push('accessibility: ' + JSON.stringify(results.a11y));
    const pageErrors = logs.filter(l => l.startsWith('PAGEERROR'));
    if (pageErrors.length) fails.push('page errors: ' + pageErrors.join(' | '));
    if (fails.length) { console.error('FAIL:\n  ' + fails.join('\n  ')); process.exit(1); }
    console.log('PASS');
  }
})();
