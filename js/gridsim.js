/* Module 2: grid testing simulator. */
(function () {
  'use strict';
  const E = Engine, F = E.UUNGULA, $ = App.$, LV = E.levelsFor(F), CAP = 414;
  /* default tests for wind farms, AEMO guideline Appendix A tables 2 and 3 */
  const TESTS = [
    { id: 'v1', n: 'Voltage step, clear of limits', w: 'Is the voltage control stable?', cp: true, trace: 1 },
    { id: 'v2', n: 'Voltage step into a limiter', w: 'Is it still stable at its reactive power limit?', cp: true, trace: 1.15 },
    { id: 'p1', n: 'Active power step', w: 'Is the active power control stable?', cp: true },
    { id: 'd1', n: 'Active power dispatch', w: 'Does it follow AEMO dispatch targets? (NER S5.2.5.14)' },
    { id: 'c1', n: 'Communications failure', w: 'Does it fail safe if the plant controller loses contact? (NER S5.2.5.10)' },
    { id: 'r1', n: 'External reactive plant switching', w: 'Does it ride through a grid disturbance? (NER S5.2.5.4)' }
  ];
  /* generic 6 MW, 164 m rotor curve: 0.5 x 1.15 kg/m3 x 21,124 m2 x Cp 0.42. Not GE data. */
  const power = v => v < 3 ? 0 : Math.min(6, 0.5 * 1.15 * 21124 * 0.42 * v ** 3 / 1e6);
  let S, auto = null;
  const reset = () => { S = { i: 0, units: 1, gain: 1, day: 0, phase: 'test', pass: {}, log: [], failed: false }; say('One turbine is running. Connect more to reach the first limit.'); };
  const lvl = () => LV[S.i], out = () => S.units * power(+$('wind').value);
  const need = () => TESTS.filter(t => lvl().kind === 'HP' || t.cp);
  const add = t => { S.log.unshift(`Day ${Math.round(S.day)}: ${t}`); };
  let msg = ''; const say = t => { msg = t; };

  /* teaching model: damping falls as output and gain rise, because the grid looks weaker to the farm */
  function response(gain, mw, k) {
    const x = mw / CAP, z = Math.max(0.01, 0.6 - 0.63 * gain * x * (k || 1) ** 0.3), w = 2 * Math.sqrt(gain);
    return { z, w, half: Math.log(2) / (z * w), rise: 1.8 / w };
  }
  const judge = r => r.half >= 5 ? 'osc' : r.rise > 1.9 ? 'slow' : 'ok';

  function plot(r, title) {
    const t = [], v = [], tgt = [];
    for (let i = 0; i <= 300; i++) {
      const s = i / 10 - 2; t.push(s); tgt.push(s < 0 ? 0 : 3);
      const wd = r.w * Math.sqrt(1 - r.z ** 2);
      v.push(s < 0 ? 0 : 3 * (1 - Math.exp(-r.z * r.w * s) * (Math.cos(wd * s) + r.z * r.w / wd * Math.sin(wd * s))));
    }
    const ax = { color: '#c9d7da', gridcolor: '#2d4f57', zeroline: false, tickfont: { size: 13 } };
    Plotly.react('trace', [{ x: t, y: tgt, name: 'Target', line: { color: '#9fb4b9', width: 2, dash: 'dot' }, hoverinfo: 'skip' }, { x: t, y: v, name: 'Farm voltage', line: { color: '#e8743b', width: 2.5 }, hovertemplate: '%{x:.1f} s: %{y:.2f}%<extra></extra>' }],
      { margin: { l: 42, r: 8, t: 8, b: 40 }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { family: 'Barlow, Segoe UI, sans-serif', color: '#fff', size: 14 }, xaxis: Object.assign({ title: { text: 'Seconds after the step' } }, ax), yaxis: Object.assign({ title: { text: 'Voltage change, %' }, range: [-0.6, 6.4] }, ax), legend: { orientation: 'h', x: 0.35, y: 1.02 } }, { displayModeBar: false, responsive: true });
    $('traceNote').textContent = title;
  }

  function run(t) {
    const l = lvl(), o = out(), k = t.trace || 1.05;
    if (S.units < l.units) { say(`Connect all ${l.units} turbines first. ${l.units - S.units} to go.`); return render(); }
    if (o < 0.85 * l.mw) { say(`Not enough wind. Output is ${o.toFixed(0)} MW and this model asks for at least ${(0.85 * l.mw).toFixed(0)} MW. Wait for wind, or raise the wind speed.`); return render(); }
    const r = response(S.gain, l.mw, t.trace || 1), j = t.cp ? judge(r) : 'ok';
    S.day += t.cp ? 1 : 1.5;
    if (t.trace) plot(r, j === 'osc' ? `The swing takes ${r.half.toFixed(1)} s to halve. AEMO is concerned at 5 s or more.` : j === 'slow' ? 'It is stable but too slow to reach the target.' : `The swing halves in ${r.half.toFixed(1)} s, inside AEMO's 5 s concern level.`);
    if (j === 'ok') { S.pass[t.id] = true; add(`${l.name} ${t.n.toLowerCase()} passed`); say(need().every(x => S.pass[x.id]) ? 'All tests passed. Now the paperwork.' : `${t.n} passed.`); }
    else {
      const back = S.i ? LV[S.i - 1] : { units: 1, mw: 6, name: 'single turbine' };
      S.pass = {}; S.failed = true; S.units = back.units;
      add(`${l.name} ${t.n.toLowerCase()} failed`);
      say(j === 'osc' ? `Poor damping. Output is cut back to the last stable level, ${back.mw} MW. Lower the controller gain, get the change approved, then repeat the tests.` : 'Response too slow. Raise the controller gain, get the change approved, then repeat the tests.');
    }
    render();
  }
  function next() {
    const l = lvl();
    if (S.phase === 'end') return;
    if (S.failed) { S.gain = +$('gain').value; S.failed = false; S.day += 5; add(`Setting change to gain ${S.gain.toFixed(2)} approved in writing`); say('New setting approved by the network provider and AEMO. Reconnect turbines and test again.'); }
    else if (S.phase === 'test' && need().every(t => S.pass[t.id])) {
      if (l.kind === 'CP') { S.day += 1; add(`${l.name} results sent and accepted`); up(); }
      else { S.day += 7; S.phase = 'review'; add(`${l.name} report submitted`); say('Report written and sent. About one week is indicative. The farm keeps running up to this limit while it is reviewed.'); }
    } else if (S.phase === 'review') { S.day += 7; S.phase = 'test'; add(`${l.name} signed off by NSP and AEMO`); up(); }
    render();
  }
  function up() {
    S.pass = {};
    if (S.i === LV.length - 1) { S.phase = 'end'; say(`Full release at 414 MW after ${Math.round(S.day)} days of testing and review. This leaves out the time spent waiting for turbines and wind.`); return; }
    S.i++; say(`Limit raised to ${lvl().mw} MW. ${lvl().units - S.units} more turbines can be connected.`);
  }
  const canNext = () => S.phase !== 'end' && (S.failed || S.phase === 'review' || need().every(t => S.pass[t.id]));

  function render() {
    const l = lvl(), o = Math.min(out(), l.mw), pct = v => v / CAP * 100, end = S.phase === 'end';
    $('tower').innerHTML = `<div class="col"><div class="cap" style="height:${end ? 0 : 100 - pct(l.mw)}%"></div><div class="out" style="height:${pct(o)}%"></div></div><div class="val" style="bottom:${Math.min(92, pct(o))}%">${o.toFixed(0)} MW</div>` +
      LV.map((x, i) => `<div class="lv ${i === S.i ? 'on' : ''}" style="top:${100 - pct(x.mw)}%"><span class="${i === LV.length - 1 ? 'above' : ''}">${x.name} ${x.mw} MW<br>${i < S.i || end ? 'signed off' : i === S.i ? 'limit now' : x.units + ' turbines'}</span></div>`).join('');
    $('simHead').innerHTML = end ? '<h3>Released to full output</h3><p>All five levels are complete.</p>' : `<h3>${l.kind === 'HP' ? 'Hold point' : 'Checkpoint'} ${l.name}: ${l.mw} MW</h3><p>${l.kind === 'HP' ? 'Tests, then a report, then review by the network provider and AEMO.' : 'A quick stability check. Results go in within 24 hours.'} Day ${Math.round(S.day)}.</p>`;
    $('simUnits').textContent = `${S.units} of ${l.units} allowed`;
    $('windOut').textContent = (+$('wind').value).toFixed(1) + ' m/s';
    $('gainOut').textContent = (+$('gain').value).toFixed(2) + (S.failed ? ' (change needed)' : +$('gain').value !== S.gain ? ' (approved: ' + S.gain.toFixed(2) + ')' : '');
    $('gain').disabled = !S.failed;
    $('add1').disabled = $('addAll').disabled = end || S.failed || S.units >= l.units;
    $('tests').innerHTML = end ? '' : need().map(t => `<li><span>${t.n}<small>${t.w}</small></span>${S.pass[t.id] || S.phase === 'review' ? '<span class="pass">✓ passed</span>' : `<button class="btn" data-t="${t.id}" ${S.failed ? 'disabled' : ''}>Run test</button>`}</li>`).join('');
    $('next').textContent = end ? 'Complete' : S.failed ? 'Get setting change approved' : S.phase === 'review' ? 'Get NSP and AEMO sign-off' : l.kind === 'CP' ? 'Send checkpoint results' : 'Write and send the report';
    $('next').disabled = !canNext() || (S.failed && +$('gain').value === S.gain);
    $('simMsg').textContent = msg;
    $('log').innerHTML = S.log.map(x => `<li>${x}</li>`).join('') || '<li>Nothing yet.</li>';
    $('auto').textContent = auto ? 'Pause' : 'Run it for me';
  }
  function step() {
    if (S.phase === 'end') return stopAuto();
    if (S.failed) { if (+$('gain').value === S.gain) { $('gain').value = 0.7; return render(); } return next(); }
    if (S.units < lvl().units) { S.units = lvl().units; say(`${S.units} turbines connected.`); return render(); }
    if (out() < 0.85 * lvl().mw) { $('wind').value = 11.5; S.day += 3; add('Waited 3 days for wind'); return render(); }
    const t = need().find(t => !S.pass[t.id]); if (S.phase === 'test' && t) return run(t);
    next();
  }
  function stopAuto() { clearInterval(auto); auto = null; render(); }
  function startAuto(ms) { if (auto) return stopAuto(); if (S.phase === 'end') reset(); auto = setInterval(step, ms || 700); render(); }
  App.sim = { start: startAuto, stop: stopAuto, step, reset: () => { stopAuto(); reset(); $('gain').value = 1; $('wind').value = 8; idle(); render(); }, get state() { return S; }, response, judge };

  $('add1').onclick = () => { S.units++; say(S.units === lvl().units ? `Limit reached: ${lvl().mw} MW. Pass the tests to go further.` : 'Turbine connected.'); render(); };
  $('addAll').onclick = () => { S.units = lvl().units; say(`Limit reached: ${lvl().mw} MW. Pass the tests to go further.`); render(); };
  $('wind').oninput = render; $('gain').oninput = render;
  $('tests').onclick = e => { const b = e.target.closest('[data-t]'); if (b) run(TESTS.find(t => t.id === b.dataset.t)); };
  $('next').onclick = next; $('auto').onclick = () => startAuto(); $('simReset').onclick = () => App.sim.reset();
  const idle = () => plot(response(1, 90), 'Example at 90 MW. Run a voltage test to see the farm at its current level.');
  reset(); idle(); render();
})();
