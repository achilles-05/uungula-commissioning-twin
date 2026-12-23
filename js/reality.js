/* Module 3: model against real output of Murra Warra II. */
(function () {
  'use strict';
  const $ = App.$, V = App.val = Validate(MURRA_DATA), r1 = Math.round;
  const n = V.energy;
  $('realTitle').textContent = `The model hit full output within ${Math.abs(V.finalError)} days, but got the middle wrong`;
  $('realFigs').innerHTML = [
    [`${Math.abs(V.finalError)} days`, `${V.finalError < 0 ? 'early' : 'late'} on reaching 95% of full output`],
    [`${r1(V.meanAbsDays)} days`, 'average miss across all five output marks'],
    [`${r1(V.modelDwell)} against ${r1(V.meanDwell)}`, 'days per hold point, model against real steps'],
    [`${r1(V.maePct)}%`, 'of capacity, average gap between the two curves']
  ].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  const end = V.dates.indexOf('2022-10-31') + 1, cut = a => a.slice(0, end), narrow = innerWidth < 700;
  const ax = { gridcolor: '#e3e8e9', zeroline: false, tickfont: { size: 14 } };
  Plotly.newPlot('ramp', [
    { x: cut(V.dates), y: cut(V.actual), type: 'bar', name: 'Real daily peak', marker: { color: '#b9cdf3' }, hovertemplate: '%{x|%d %b %Y}: peak %{y:.0f} MW<extra></extra>' },
    { x: cut(V.dates), y: cut(V.reached), name: 'Real highest so far', line: { color: '#1f5fd1', width: 2.5, shape: 'hv' }, hovertemplate: '%{x|%d %b %Y}: real %{y:.0f} MW<extra></extra>' },
    { x: cut(V.dates), y: cut(V.model), name: 'Model', line: { color: '#d9480f', width: 2.5, shape: 'hv' }, hovertemplate: '%{x|%d %b %Y}: model %{y:.0f} MW<extra></extra>' }
  ], {
    bargap: 0.1, margin: { l: 52, r: 10, t: 30, b: 40 }, font: { family: 'Barlow, Segoe UI, sans-serif', size: 15, color: '#14262b' }, paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)',
    xaxis: Object.assign({ tickformat: '%b %Y', nticks: narrow ? 4 : 9 }, ax), yaxis: Object.assign({ title: { text: 'MW' }, range: [0, 232] }, ax), legend: { orientation: 'h', x: 0, y: 1.1 },
    annotations: narrow ? [] : V.steps.map(s => ({ x: V.dates[s.day], y: V.reached[s.day], text: `up to ${r1(s.to)} MW`, ax: -52, ay: -22, arrowcolor: '#53666c', font: { size: 14 } }))
  }, { displayModeBar: false, responsive: true });
  $('marks').innerHTML = `<table><tr><th>Output reached</th><th class="n">Real</th><th class="n">Model</th><th class="n">Miss</th></tr>${V.marks.map(m => `<tr><td>${r1(m.frac * 100)}% (${r1(m.mw)} MW)</td><td class="n">day ${m.actual}</td><td class="n">day ${m.model}</td><td class="n">${Math.abs(m.error)} days ${m.error < 0 ? 'early' : 'late'}</td></tr>`).join('')}</table><p class="note">Day 0 is 15 February 2022, the first day with output in AEMO's data. Real output is the best half hour of each day.</p>`;
  $('lessons').innerHTML = `<ul>
    <li><b>The good end date is partly luck.</b> The real farm ran one turbine for about ${r1(V.steps[0].day / 7)} weeks, then climbed to full output in ${V.marks[4].actual - V.steps[0].day} days. My model starts climbing at once and climbs slowly. The two errors cancel.</li>
    <li><b>Why the shape differs.</b> The model waits for cranes. The speed of the real climb suggests most turbines were already standing and grid approval was the limit. AEMO data cannot prove that.</li>
    <li><b>Hold points take longer than the guideline suggests.</b> The real steps came ${V.dwell.join(', ')} days apart. I use that slower pace as an option in the delay simulator below.</li>
    <li><b>Energy.</b> The level reached times the wind at Murra Warra I next door gives ${n.levelGWh.toFixed(0)} GWh to 30 September, against ${n.actualGWh.toFixed(0)} GWh measured (${n.levelErr.toFixed(0)}%, daily correlation ${n.r.toFixed(2)}). With the model's own ramp it gives ${n.modelGWh.toFixed(0)} GWh, ${n.modelErr.toFixed(0)}% too high.</li>
    <li><b>Hold point levels are read from the output.</b> Only the 150 MW one is confirmed in the press.</li></ul>`;
})();
