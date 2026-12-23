/* Module 1: farm map, turbine tracker, actions and the one-page summary. */
(function () {
  'use strict';
  const E = Engine, F = E.UUNGULA, $ = id => document.getElementById(id), T = u => 'T' + E.pad(u + 1);
  const embed = window.self !== window.top; if (embed) document.documentElement.classList.add('embed');
  const fmt = (d, y) => E.toDate(F, d).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: y === false ? undefined : 'numeric', timeZone: 'UTC' });
  const App = window.App = { sc: Object.assign({}, E.BASE), day: 0, sel: 12, subs: [], fmt, T, $ };
  App.set = part => { Object.assign(App.sc, part); App.cmp = E.compare(F, App.sc); App.s = App.cmp.s; App.subs.forEach(f => f()); draw(); };
  App.cmp = E.compare(F, App.sc); App.s = App.cmp.s;

  const late1 = x => { const n = Math.ceil(x); return n + (n === 1 ? ' day late' : ' days late'); };

  /* simulated records: a repeatable pseudo random number per turbine and item */
  const rnd = (u, k) => { const x = Math.sin(u * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  const PUNCH = [['FD', 'Upload cube test results', 'Civil'], ['FD', 'Touch up grout at tower base', 'Civil'], ['ER', 'Sign bolt tension records', 'Mechanical'], ['ER', 'Repair blade edge mark', 'Mechanical'], ['TC', 'Redline cable schedule to as-built', 'Electrical'], ['TC', 'Fix gland label in tower base', 'Electrical'], ['CM', 'Attach 33 kV protection settings sheet', 'Electrical']];
  const DOCS = [['Road and hardstand', 'RH', 'Compaction test record'], ['Foundation', 'FD', 'Foundation drawing, issued for construction'], ['Foundation', 'FD', 'Concrete pour and cure record'], ['Delivery', 'DL', 'Delivery inspection record'], ['Erection', 'ER', 'Bolt tension record'], ['Cabling', 'TC', 'Cable insulation test record'], ['Energised', 'EN', 'Energisation permit'], ['Commissioned', 'CM', 'Turbine commissioning certificate']];
  function punch(u) {
    return PUNCH.map(([k, text, team], i) => {
      if (rnd(u, i) > 0.42) return null;
      const raised = App.s.tasks.get(k + u).ef + 2, due = raised + 14;
      return { u, text, team, raised, due, closed: raised + 4 + Math.round(rnd(u, i + 50) * 22) };
    }).filter(Boolean);
  }
  function actions(d) {
    const out = [];
    for (let u = 0; u < F.units; u++) for (const p of punch(u)) if (p.raised <= d && p.closed > d) out.push(p);
    return out.sort((a, b) => a.due - b.due);
  }
  function blocker(u, d) {
    const st = E.unitStatus(App.s, u, d), n = st.next;
    if (!n) {
      const l = App.s.levels.find(l => d < l.cleared), rank = App.s.done.findIndex(t => t.unit === u) + 1;
      if (l && rank > l.units) return `Ready, but held by the grid limit. ${l.name} allows ${l.units} turbines (${l.mw} MW). Sign-off is planned for ${fmt(l.cleared)}.`;
      return l ? `Nothing. It is generating under the ${l.name} limit of ${l.mw} MW.` : 'Nothing. It is released to full output.';
    }
    if (st.active) return `${n.label} is under way. Due to finish ${fmt(n.ef)}.`;
    const why = n.driver ? App.s.tasks.get(n.driver) : null;
    let w = 'its planned start date';
    if (why) {
      if (why.type === 'ER' && why.unit !== u) w = `${why.res} to finish ${T(why.unit)}`;
      else if (why.type === 'CM') w = `commissioning ${(why.res || 'team').toLowerCase()} to finish ${T(why.unit)}`;
      else if (why.type === 'FD') w = 'the concrete to cure for 28 days';
      else w = (why.unit === u ? '' : why.unit != null ? T(why.unit) + ' ' : '') + why.label.toLowerCase();
    }
    return `${n.label} is waiting for ${w}. Planned start ${fmt(n.es)}.`;
  }
  App.blocker = blocker; App.actions = actions;

  /* map */
  const L0 = Layout, map = L.map('leaflet', { scrollWheelZoom: false, zoomSnap: 0.25, attributionControl: true });
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  if (!embed) L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
  else map.attributionControl.addAttribution('Line route © OpenStreetMap contributors');
  L.polyline(L0.existing, { color: '#4b2e83', weight: 3, dashArray: '10 5' }).addTo(map);
  L.polyline(L0.line, { color: '#4b2e83', weight: 4 }).addTo(map).bindTooltip('New 330 kV line, 11.6 km');
  const cables = L0.circuits.map((c, i) => L.polyline(c.path, { weight: 3 }).addTo(map).on('mouseover', function () { this.setTooltipContent(circuitTip(i)); }).bindTooltip(''));
  const live = c => { const t = App.s.tasks.get('CR' + c) || App.s.tasks.get('CT' + c); return t.ef; };
  const circuitTip = i => `33 kV circuit ${i + 1}, transformer ${L0.circuits[i].transformer}, ${L0.circuits[i].units} turbines. Live ${fmt(live(i))}`;
  L.marker(L0.SUB, { icon: L.divIcon({ className: '', iconSize: [22, 22], html: '<svg width="22" height="22"><rect x="1" y="1" width="20" height="20" fill="#4b2e83" stroke="#fff" stroke-width="2"/><path d="M12 4 7 12h4l-1 6 5-8h-4z" fill="#fff"/></svg>' }), keyboard: false }).addTo(map)
    .bindTooltip('330/33 kV substation', { permanent: true, direction: 'right', offset: [12, 0], className: 'maplabel' });
  L.marker(L0.tap, { icon: L.divIcon({ className: '', iconSize: [14, 14], html: '<svg width="14" height="14"><rect x="1" y="1" width="12" height="12" fill="#fff" stroke="#4b2e83" stroke-width="3"/></svg>' }), keyboard: false }).addTo(map)
    .bindTooltip('Existing 330 kV line', { permanent: true, direction: 'left', offset: [-10, 0], className: 'maplabel' });

  /* the picture itself shows the stage: pad, tower, rotor, turning rotor */
  function glyph(done, active, gen) {
    const pad = done >= 2 ? '#5b6b70' : done >= 1 ? '#b7a765' : 'none', edge = done >= 1 ? '#14262b' : '#8d8255';
    let s = `<svg class="tb" viewBox="0 0 34 34"><ellipse cx="17" cy="28" rx="7" ry="3.4" fill="${pad}" stroke="${edge}" stroke-width="1.3" ${done ? '' : 'stroke-dasharray="2 2"'}/>`;
    if (done === 3) s += '<path d="M8 23h18" stroke="#14262b" stroke-width="3"/>';
    if (done >= 4) {
      const c = done >= 7 ? '#fff' : done >= 6 ? '#ffd9c4' : '#f4f4f1', o = done >= 7 ? '#c9410a' : '#14262b';
      s += `<path d="M16 28 16.5 11h1L18 28z" fill="${c}" stroke="${o}" stroke-width="1"/><g class="${gen ? 'spin' : ''}">`;
      for (const a of [0, 120, 240]) s += `<path d="M17 11 15.9 8 17 -1 18.1 8z" transform="rotate(${a} 17 11)" fill="${c}" stroke="${o}" stroke-width="1"/>`;
      s += `</g><circle cx="17" cy="11" r="1.8" fill="${o}"/>`;
    }
    if (active && done < 7) s += '<circle cx="28" cy="27" r="3.4" fill="#c9410a" stroke="#fff" stroke-width="1.4"/>';
    return s + '</svg>';
  }
  const marks = L0.turbines.map(t => L.marker(t.pos, { icon: L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 28] }), title: T(t.u), alt: 'Turbine ' + T(t.u) }).addTo(map).on('click', () => select(t.u)));
  const bounds = L.latLngBounds(L0.turbines.map(t => t.pos).concat([L0.tap]));
  const fit = () => { map.invalidateSize(); map.fitBounds(bounds, { padding: [22, 22] }); };
  fit(); new ResizeObserver(fit).observe($('leaflet'));

  const last = [];
  function select(u) { App.sel = u; $('unitSel').value = u; draw(); }
  App.select = select;
  function setDay(d) { App.day = +d; $('date').value = d; draw(); }
  App.setDay = setDay;

  function counts(d) {
    const c = Array(7).fill(0), act = Array(7).fill(0);
    for (let u = 0; u < F.units; u++) { const st = E.unitStatus(App.s, u, d); for (let i = 0; i < st.done; i++) c[i]++; if (st.active) act[st.done]++; }
    return { c, act };
  }
  App.counts = counts;

  function draw() {
    const d = App.day, s = App.s, n = E.online(s, d), lim = E.allowed(s, d), order = new Map(s.done.map((t, i) => [t.unit, i + 1]));
    $('dateOut').textContent = fmt(d);
    marks.forEach((m, u) => {
      const st = E.unitStatus(s, u, d), gen = st.done === 7 && order.get(u) <= lim, key = st.done + '' + st.active + gen + (u === App.sel);
      if (last[u] !== key) { last[u] = key; m.setIcon(L.divIcon({ className: u === App.sel ? 'sel' : '', iconSize: [34, 34], iconAnchor: [17, 28], html: glyph(st.done, st.active, gen) })); }
    });
    cables.forEach((c, i) => { const on = live(i) <= d, laid = live(i) - 45 <= d; c.setStyle({ color: on ? '#c9410a' : '#14262b', opacity: on ? 0.95 : laid ? 0.6 : 0.22, dashArray: on ? null : '4 6' }); });
    const { c, act } = counts(d), lv = s.levels.find(l => d < l.cleared);
    const k = [[c[1], 'foundations poured'], [c[3], 'turbines standing'], [c[6], 'turbines commissioned'], [d < 0 ? 0 : n * F.unitMW, 'MW able to generate'], [lv ? lv.mw : 414, lv ? `MW limit until ${lv.name} is signed off` : 'MW, all limits lifted'], [fmt(s.finish), 'planned full release']];
    $('kpis').innerHTML = k.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
    $('stages').innerHTML = E.STAGES.map((n, i) => `<div class="bar"><span>${n}</span><i><u style="width:${c[i] / F.units * 100}%"></u></i><span>${c[i]} of 69</span></div>`).join('');
    const a = actions(d), late = a.filter(x => x.due < d);
    $('actions').innerHTML = `<p><b class="${late.length ? 'late' : ''}">${late.length} overdue</b>, ${a.length - late.length} open and on time</p>` + (a.length ? '<table><tr><th>Turbine</th><th>Action</th><th>Due</th></tr>' + a.slice(0, 5).map(x => `<tr><td>${T(x.u)}</td><td>${x.text}</td><td class="${x.due < d ? 'late' : ''}">${fmt(x.due, false)}${x.due < d ? ', ' + late1(d - x.due) : ''}</td></tr>`).join('') + '</table>' : '');
    unit(d);
  }
  function unit(d) {
    const u = App.sel, st = E.unitStatus(App.s, u, d), t = L0.turbines[u], pl = punch(u).filter(p => p.raised <= d);
    $('unit').innerHTML = `<h3>Turbine ${T(u)}</h3><div>Circuit ${t.circuit + 1}, transformer ${L0.circuits[t.circuit].transformer}</div>
      <div class="block"><b>What is holding it up</b><br>${blocker(u, d)}</div>
      <ul class="steps">${st.tasks.map((x, i) => `<li class="${i === st.done ? 'now' : ''}"><span>${i < st.done ? '✓' : i === st.done && st.active ? '●' : '○'}</span><span>${E.STAGES[i]}</span><small>${i < st.done ? 'done ' : 'plan '}${fmt(x.ef)}</small></li>`).join('')}</ul>
      <b>Documents</b><ul class="docs">${DOCS.map(([, k, n], i) => { const e = App.s.tasks.get(k + u).ef, r = e <= d, f = e + 3 + rnd(u, i + 90) * 12 <= d; return `<li><span class="${f ? 'good' : ''}">${f ? '✓' : '○'}</span><span>${n}</span><small>${f ? 'filed' : r ? 'to file' : 'not due'}</small></li>`; }).join('')}</ul>
      <b>Punch list</b>${pl.length ? `<ul class="docs">${pl.map(p => `<li><span class="${p.closed <= d ? 'good' : ''}">${p.closed <= d ? '✓' : '○'}</span><span>${p.text}</span><small class="${p.closed > d && p.due < d ? 'late' : ''}">${p.closed <= d ? 'closed' : p.due < d ? 'overdue' : 'due ' + fmt(p.due, false)}</small></li>`).join('')}</ul>` : '<p><small>No items raised yet.</small></p>'}`;
  }

  /* time slider */
  const dr = $('date'); const ticks = [[-460, 'Sep 2025'], [-323, 'Jan 2026'], [-111, 'First turbine'], [0, 'First power'], [202, 'Jul 2027'], [356, 'Dec 2027']];
  const range = () => { dr.max = Math.max(380, Math.ceil(App.s.finish) + 10); $('ticks').innerHTML = ticks.map(([d, t]) => `<span style="left:${(d + 460) / (+dr.max + 460) * 100}%">${t}</span>`).join(''); };
  App.subs.push(range); range();
  dr.addEventListener('input', () => { stop(); setDay(dr.value); });
  let timer = null;
  function stop() { clearInterval(timer); timer = null; $('play').textContent = 'Play'; }
  function play(step) {
    if (timer) return stop();
    if (App.day >= +dr.max) setDay(-460);
    $('play').textContent = 'Pause';
    timer = setInterval(() => { const d = Math.min(+dr.max, App.day + (step || 4)); setDay(d); if (d >= +dr.max) stop(); }, 80);
  }
  App.play = play; App.stop = stop;
  $('play').addEventListener('click', () => play());
  $('unitSel').innerHTML = L0.turbines.map(t => `<option value="${t.u}">${T(t.u)}</option>`).join('');
  $('unitSel').addEventListener('change', e => select(+e.target.value));

  /* one-page summary */
  function summary() {
    const d = App.day, s = App.s, { c } = counts(d), a = actions(d), late = a.filter(x => x.due < d), lv = s.levels.find(l => d < l.cleared);
    const prev = counts(d - 28).c, next = [];
    const soon = s.order.filter(t => t.es > d && t.es <= d + 28 && ['ER', 'CT', 'CR', 'TS', 'RP', 'RV', 'RW'].includes(t.type)).sort((x, y) => x.es - y.es);
    const lifts = soon.filter(t => t.type === 'ER'); if (lifts.length) next.push([lifts[0].es, `Start erecting ${lifts.map(t => T(t.unit)).join(', ')}`]);
    soon.filter(t => t.type !== 'ER').forEach(t => next.push([t.es, t.label]));
    if (lv && lv.start > d + 28) next.push([lv.start, `${lv.name} tests can begin, once ${lv.units} turbines are commissioned (${Math.min(c[6], lv.units)} so far)`]);
    next.sort((a, b) => a[0] - b[0]); next.forEach(n => (n[0] = fmt(n[0])));
    const slip = Math.round(App.cmp.slip);
    return { d, c, prev, a, late, lv, next, slip, s };
  }
  function openSummary() {
    const x = summary(), y = i => `${x.c[i]} of 69`, g = i => x.c[i] - x.prev[i];
    $('sheet').innerHTML = `<h2>Uungula progress summary</h2><div>Status at ${fmt(x.d)}. Simulated data from an independent student model.</div>
      <div class="three"><div><b>${y(3)}</b>turbines standing</div><div><b>${y(6)}</b>commissioned</div><div><b>${x.lv ? x.lv.mw : 414} MW</b>${x.lv ? 'limit until ' + x.lv.name : 'no limit left'}</div><div><b>${fmt(x.s.finish)}</b>full release${x.slip ? `, ${Math.abs(x.slip)} days ${x.slip > 0 ? 'late' : 'early'}` : ', on plan'}</div></div>
      <h3>Work done</h3><table><tr><th>Stage</th><th class="n">Complete</th><th class="n">In the last 4 weeks</th></tr>${E.STAGES.map((n, i) => `<tr><td>${n}</td><td class="n">${y(i)}</td><td class="n">${g(i) ? '+' + g(i) : 'none'}</td></tr>`).join('')}</table>
      <h3>Overdue actions (${x.late.length})</h3>${x.late.length ? `<table><tr><th>Turbine</th><th>Action</th><th>Team</th><th class="n">Days late</th></tr>${x.late.slice(0, 7).map(p => `<tr><td>${T(p.u)}</td><td>${p.text}</td><td>${p.team}</td><td class="n">${Math.ceil(x.d - p.due)}</td></tr>`).join('')}</table>${x.late.length > 7 ? `<div>and ${x.late.length - 7} more</div>` : ''}` : '<div>None.</div>'}
      <h3>Next steps</h3>${x.next.length ? `<table>${x.next.slice(0, 6).map(n => `<tr><td style="white-space:nowrap">${n[0]}</td><td>${n[1]}</td></tr>`).join('')}</table>` : '<div>No major steps in the next 4 weeks.</div>'}`;
    if (!$('summary').open) $('summary').showModal();
  }
  App.openSummary = openSummary;
  function asText() {
    const x = summary();
    return [`Uungula progress summary, ${fmt(x.d)} (simulated data)`, '', 'WORK DONE', ...E.STAGES.map((n, i) => `${n}: ${x.c[i]} of 69`), '', `OVERDUE ACTIONS (${x.late.length})`, ...x.late.map(p => `${T(p.u)}: ${p.text}, ${late1(x.d - p.due)}`), '', 'NEXT STEPS', ...x.next.map(n => `${n[0]}: ${n[1]}`), '', `Planned full release: ${fmt(x.s.finish)}`].join('\n');
  }
  $('summaryBtn').addEventListener('click', openSummary);
  $('closeBtn').addEventListener('click', () => $('summary').close());
  $('copyBtn').addEventListener('click', async () => { try { await navigator.clipboard.writeText(asText()); $('copyBtn').textContent = 'Copied'; } catch (e) { $('copyBtn').textContent = 'Copy was blocked'; } setTimeout(() => ($('copyBtn').textContent = 'Copy as text'), 1800); });
  if (embed) $('printBtn').hidden = true;
  $('printBtn').addEventListener('click', () => { document.body.classList.add('printing'); window.print(); document.body.classList.remove('printing'); });
  setDay(0); $('unitSel').value = App.sel;
})();
