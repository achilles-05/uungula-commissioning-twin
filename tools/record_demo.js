/* Records the 90 second demo from the live page, in three parts that can run side by side.
   Needs: npm i puppeteer-core, Chrome, ffmpeg, and "node tools/serve.js 8766" running.
   Usage: node tools/record_demo.js <chrome path> <output.webm> <part 1, 2 or 3>, then join the parts with ffmpeg. */
const pp = require('puppeteer-core'), T0 = Date.now(), log = (...a) => console.log(((Date.now() - T0) / 1000).toFixed(1), ...a);
setTimeout(() => { log('gave up'); process.exit(1); }, 58000);
(async () => {
  const b = await pp.launch({ executablePath: process.argv[2], headless: true, defaultViewport: { width: 1280, height: 720 } });
  const g = (await b.pages())[0]; g.on('pageerror', e => log('page error', e.message));
  await g.goto('http://127.0.0.1:8766/', { waitUntil: 'load' });
  await g.evaluate(() => {
    const c = document.createElement('div'); c.id = 'cap';
    c.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:3000;background:#0e252b;color:#fff;font:600 25px/1.25 Barlow,sans-serif;padding:15px 40px;text-align:center';
    document.body.append(c); window.cap = t => (c.textContent = t); App.setDay(-460);
    window.go = (s, dy) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY - (dy || 70), behavior: 'smooth' });
    window.drag = (id, v, ms) => { const e = document.getElementById(id), a = +e.value, t = performance.now(); const f = n => { const k = Math.min(1, (n - t) / ms); e.value = a + (v - a) * k; e.dispatchEvent(new Event('input', { bubbles: true })); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };
    cap('Uungula wind farm, NSW: 414 MW from 69 GE Vernova turbines'); go('.mapwrap', 62);
  });
  await new Promise(r => setTimeout(r, 1800));
  const part = +process.argv[4], [from, to] = [[0, 32], [32, 61], [61, 90]][part - 1];
  if (part === 2) await g.evaluate(() => { App.sim.reset(); go('.gridlab', 100); cap('Grid testing: the farm is capped until each hold point is signed off'); });
  if (part === 3) await g.evaluate(() => { go('#ramp', 90); cap('Checked against real AEMO data from Murra Warra II, another GE wind farm'); });
  if (part > 1) await new Promise(r => setTimeout(r, 1500));
  const rec = await g.screencast({ path: process.argv[3] }), t0 = Date.now() - from * 1000;
  const at = async (s, f, ...a) => { if (s < from || s >= to) return; await new Promise(r => setTimeout(r, Math.max(0, s * 1000 - (Date.now() - t0)))); await g.evaluate(f, ...a); log('step', s); };
  await at(5, () => { cap('Press play. Roads, foundations, turbines, cables and grid approval in one schedule'); App.play(5); });
  await at(16, () => { App.stop(); App.setDay(0); App.select(12); cap('11 December 2026, first power: 12 turbines standing, 1 generating'); });
  await at(21, () => { App.setDay(88); App.select(16); cap('Click any turbine to see its stage, its documents and what is holding it up'); });
  await at(27, () => { App.openSummary(); cap('One button makes a one-page progress summary'); });
  await at(36, () => { document.getElementById('addAll').click(); cap('Connect turbines up to the limit, then run the tests'); });
  await at(38, () => { const t = setInterval(() => { App.sim.step(); if (App.sim.state.failed) clearInterval(t); }, 310); });
  await at(47.5, () => cap('At 366 MW the voltage swings for too long. Test failed, output cut back'));
  await at(53, () => { cap('Lower the controller gain, get the change approved, and test again'); drag('gain', 0.7, 1500); });
  await at(55.5, () => App.sim.start(300));
  await at(61, () => { 0; });
  await at(67, () => cap('Full output was predicted within 6 days, but the middle of the ramp was about two months early'));
  await at(73, () => { go('.delaylab', 90); cap('Now add delays. Blades arrive 8 weeks late'); });
  await at(75, () => drag('rBlade', 8, 1800));
  await at(79, () => { cap('The finish date, critical path and lost energy are recalculated'); });
  await at(83, () => { App.writeScenario({}); App.setDay(356); go('.mapwrap', 62); cap('Independent student project using public data. Turbine stages are simulated'); });
  await new Promise(r => setTimeout(r, Math.max(0, to * 1000 - (Date.now() - t0))));
  await rec.stop(); log('saved'); b.process().kill(); process.exit(0);
})().catch(e => { log(e.message); process.exit(1); });
