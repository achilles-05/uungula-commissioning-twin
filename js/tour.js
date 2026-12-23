/* 30-second guided tour: six stops of five seconds. */
(function () {
  'use strict';
  const $ = App.$, go = id => document.querySelector(id).scrollIntoView({ behavior: 'smooth', block: 'start' });
  const V = App.val;
  const STOPS = [
    ['Uungula has 69 turbines. This is the site on 11 December 2026: 12 standing, 1 generating.', () => { App.writeScenario({}); App.select(12); App.setDay(0); go('#map'); }],
    ['Run the clock forward. Foundations, turbines, cables and grid approval all have to line up.', () => App.play(6)],
    ['The grid sets limits. Pass the tests and get sign-off, or stay capped.', () => { App.stop(); App.sim.reset(); go('.gridlab'); App.sim.start(230); }],
    [`Checked against a real GE wind farm: full output within ${Math.abs(V.finalError)} days, but the middle of the ramp was off.`, () => { App.sim.stop(); go('#reality'); }],
    ['Now break something. Blades arrive 8 weeks late, and the finish date moves.', () => { go('#delay'); setTimeout(() => active && App.writeScenario({ bladeWeeks: 8 }), 1200); }],
    ['Your turn. Click a turbine, fail a test, or delay a delivery.', () => { App.writeScenario({}); App.setDay(0); go('#map'); }]
  ];
  let active = false, i = 0, timer;
  function show() {
    if (i >= STOPS.length) return stop();
    $('tourText').textContent = STOPS[i][0]; STOPS[i][1]();
    const b = $('tourBar'); b.style.transition = 'none'; b.style.width = i / STOPS.length * 100 + '%';
    requestAnimationFrame(() => requestAnimationFrame(() => { b.style.transition = 'width 5s linear'; b.style.width = (i + 1) / STOPS.length * 100 + '%'; }));
    timer = setTimeout(() => { i++; show(); }, 5000);
  }
  function start() { stop(); active = true; i = 0; $('tour').hidden = false; show(); }
  function stop() { const was = active; active = false; clearTimeout(timer); $('tour').hidden = true; App.stop(); if (was) App.sim.stop(); }
  $('tourBtn').onclick = start; $('tourStop').onclick = stop; App.tour = { start, stop };
})();
