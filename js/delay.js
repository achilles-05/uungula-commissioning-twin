/* Module 4: delay simulator. */
(function () {
  'use strict';
  const E = Engine, F = E.UUNGULA, $ = App.$, fmt = App.fmt;
  const wk = w => w === 0 ? 'none' : w + (w === 1 ? ' week' : ' weeks');
  $('rCirc').innerHTML = '<option value="0">None</option>' + F.circuits.map((_, i) => i < 2 ? '' : `<option value="${i + 1}">Circuit ${i + 1}</option>`).join('');
  const lab = (id, t) => { document.querySelector(`label[for=${id}] b`).textContent = t; };
  function labels() {
    lab('rWind', $('rWind').value + '%'); lab('rBlade', wk(+$('rBlade').value)); lab('rCable', wk(+$('rCable').value)); lab('rHpw', wk(+$('rHpw').value)); lab('rRev', (+$('rRev').value).toFixed(1) + ' weeks');
  }
  function read() {
    labels();
    App.set({ windLoss: $('rWind').value / 100, bladeWeeks: +$('rBlade').value, cableCircuit: +$('rCirc').value, cableWeeks: +$('rCable').value, hpName: $('rHp').value, hpWeeks: +$('rHpw').value, reviewWeeks: +$('rRev').value, cranes: $('rCrane').checked ? 3 : 2 });
  }
  function write(sc) {
    const s = Object.assign({}, E.BASE, sc);
    $('rWind').value = Math.round(s.windLoss * 100); $('rBlade').value = s.bladeWeeks; $('rCirc').value = s.cableCircuit; $('rCable').value = s.cableWeeks; $('rHp').value = s.hpName; $('rHpw').value = s.hpWeeks; $('rRev').value = s.reviewWeeks; $('rCrane').checked = s.cranes === 3; read();
  }
  App.writeScenario = write;
  $('risk').addEventListener('input', e => {
    /* choosing a circuit or report with no time set would do nothing, so start at 4 weeks, and the reverse */
    const id = e.target.id;
    if (id === 'rCirc' && +$('rCirc').value && !+$('rCable').value) $('rCable').value = 4;
    if (id === 'rCable' && +$('rCable').value && !+$('rCirc').value) $('rCirc').value = 12;
    if (id === 'rHp' && $('rHp').value && !+$('rHpw').value) $('rHpw').value = 4;
    if (id === 'rHpw' && +$('rHpw').value && !$('rHp').value) $('rHp').value = 'HP2';
    read();
  });
  $('riskReset').onclick = () => write({});
  const realPace = Math.round(App.val.observedReviewWeeks * 10) / 10;
  $('riskReal').onclick = () => write({ reviewWeeks: realPace });

  const CASES = [
    ['Windier: 35% of crane days lost', { windLoss: 0.35 }], ['Blades 3 weeks late', { bladeWeeks: 3 }], ['Blades 8 weeks late', { bladeWeeks: 8 }],
    ['Circuit 12 cable fails, 4 week repair', { cableCircuit: 12, cableWeeks: 4 }], ['Circuit 12 cable fails, 12 week repair', { cableCircuit: 12, cableWeeks: 12 }],
    ['HP1 report rejected, 4 weeks', { hpName: 'HP1', hpWeeks: 4 }], ['HP4 report rejected, 4 weeks', { hpName: 'HP4', hpWeeks: 4 }],
    [`Hold points at Murra Warra II pace (${realPace} weeks)`, { reviewWeeks: realPace }]
  ].map(([n, sc]) => ({ n, sc, r: E.compare(F, sc) }));
  const days = x => { const d = Math.round(x); return d === 0 ? 'no slip' : `${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'} ${d > 0 ? 'late' : 'early'}`; };
  const gwh = m => (Math.abs(m) / 1000).toFixed(1) + ' GWh';
  const top = Math.max(...CASES.map(c => c.r.slip));
  $('tornado').innerHTML = CASES.map((c, i) => `<button type="button" class="tor" data-i="${i}"><span>${c.n}</span><i><u style="width:${Math.max(0, c.r.slip / top * 100)}%"></u></i><span>${days(c.r.slip)}, ${gwh(c.r.lostMWh)}</span></button>`).join('');
  $('tornado').onclick = e => { const b = e.target.closest('.tor'); if (b) write(CASES[b.dataset.i].sc); };
  $('riskNote').textContent = `Bars show finish date slip. Energy is what the farm would have made in the plan but does not, using a ${(E.ASSUME.capacityFactor * 100).toFixed(1)}% capacity factor measured at Murra Warra I. Site wind at Uungula will differ. Blades are planned to arrive 3 weeks before they are lifted, so short delays cost nothing.`;

  function draw() {
    const c = App.cmp, s = c.s;
    $('riskFigs').innerHTML = [[fmt(s.finish), 'full release at 414 MW'], [days(c.slip), 'against the plan, ' + fmt(c.base.finish)], [gwh(c.lostMWh), c.lostMWh < -50 ? 'gained' : 'of energy lost']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
    $('path').innerHTML = E.pathGroups(s).map(g => `<div>${g.label}<small>${fmt(g.from)} to ${fmt(g.to)}</small></div>`).join('');
    const x = [], a = [], b = [];
    for (let d = 0; d <= c.end + 5; d += 3) { x.push(E.toDate(F, d).toISOString().slice(0, 10)); a.push(E.online(c.base, d) * 6); b.push(E.online(s, d) * 6); }
    const ax = { gridcolor: '#d9c67c', zeroline: false, tickfont: { size: 14 } };
    Plotly.react('scurve', [
      { x, y: a, name: 'Plan', line: { color: '#5d5a3a', width: 2, dash: 'dot', shape: 'hv' }, hovertemplate: '%{x|%d %b %Y}: plan %{y} MW<extra></extra>' },
      { x, y: b, name: 'With these delays', line: { color: '#b53605', width: 2.5, shape: 'hv' }, hovertemplate: '%{x|%d %b %Y}: %{y} MW<extra></extra>' }
    ], { margin: { l: 52, r: 8, t: 26, b: 36 }, font: { family: 'Barlow, Segoe UI, sans-serif', size: 15, color: '#14262b' }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', xaxis: Object.assign({ tickformat: '%b %Y', nticks: 7 }, ax), yaxis: Object.assign({ title: { text: 'MW able to generate' }, range: [0, 430] }, ax), legend: { orientation: 'h', x: 0, y: 1.16 } }, { displayModeBar: false, responsive: true });
  }
  App.subs.push(draw); labels(); draw();

  const A = E.ASSUME, rows = [
    ['Road and hardstand', `${A.roadDur} days each, one started every ${A.roadStep} days from September 2025`, 'Assumed'],
    ['Foundation', `${A.foundDur} days each, one started every ${A.foundStep} days, then ${A.cureLag} days to cure`, 'Assumed'],
    ['Erection', `${A.liftWorkDays} crane working days per turbine, two cranes, 22% of days lost to wind`, 'Set so the plan ends in late 2027'],
    ['Crane restart after Christmas', '11 January 2027', 'Assumed'],
    ['Deliveries', `Planned ${A.deliveryBuffer} days before each lift`, 'Assumed'],
    ['33 kV circuits', '12 circuits of 5 or 6 turbines, 4 per transformer', 'Assumed. Two live feeders by 2 December 2026 is published'],
    ['Circuit cable test', `${A.cableTestDur} days, planned ${A.cableBuffer} days before first need`, 'Assumed'],
    ['Turbine cabling, energise, commission', `${A.terminate}, ${A.energise} and ${A.commission} days, ${A.commTeams} commissioning teams`, 'Assumed'],
    ['Hold point levels', E.levelsFor(F).map(l => `${l.name} ${l.mw} MW`).join(', '), 'AEMO 450 MW example, scaled'],
    ['Hold point tests', `${A.hpOtherDays} days plus ${A.hpWindyDays} windy days. ${(A.windyDayShare * 100).toFixed(1)}% of days are windy enough`, 'Days assumed. Wind share from AEMO data, Murra Warra I'],
    ['Report and review', '1 week and 1 week', 'AEMO guideline, section 3.3.3, indicative'],
    ['Capacity factor', (A.capacityFactor * 100).toFixed(1) + '%', 'AEMO data, Murra Warra I, 15 Aug 2021 to 15 Jan 2022']
  ];
  $('assume').innerHTML = '<tr><th>Item</th><th>Value</th><th>Basis</th></tr>' + rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('');
})();
