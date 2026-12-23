/* Run with: node --test tests */
const { test } = require('node:test'), A = require('node:assert');
const E = require('../js/engine.js'), V = require('../js/validate.js'), data = require('../data/murra_warra.json');
const F = E.UUNGULA, near = (a, b, t = 1e-6) => A.ok(Math.abs(a - b) <= t, `${a} is not ${b}`);
const iso = (f, d) => E.toDate(f, d).toISOString().slice(0, 10);
const SC = [{}, { windLoss: .4 }, { bladeWeeks: 8 }, { cableCircuit: 12, cableWeeks: 12 }, { hpName: 'HP2', hpWeeks: 9 }, { cranes: 3 }, { reviewWeeks: 8 }, { windLoss: .05 }, { windLoss: .5, bladeWeeks: 16, cableCircuit: 5, cableWeeks: 16, hpName: 'HP4', hpWeeks: 16, reviewWeeks: 8 }];

test('farm facts add up', () => {
  A.equal(F.units * F.unitMW, 414); A.equal(F.circuits.reduce((a, b) => a + b), 69); A.equal(F.circuits.length, 12);
  A.equal(E.MURRA2.units * E.MURRA2.unitMW, 209); A.equal(E.MURRA2.circuits.reduce((a, b) => a + b), 38);
});
test('hold points scale from the AEMO example', () => {
  A.deepEqual(E.levelsFor(F).map(l => l.mw), [90, 186, 276, 366, 414]);
  A.deepEqual(E.levelsFor({ units: 90, unitMW: 5 }).map(l => l.mw), [100, 200, 300, 400, 450]);
});
test('published milestones are reproduced', () => {
  const s = E.schedule(F), n = (k, d) => s.order.filter(t => t.type === k && t.ef <= d).length;
  A.equal(n('ER', 0), 12); A.equal(n('CM', 0), 1); A.equal(E.online(s, 0), 1);
  A.equal(n('CT', -9), 2); A.equal(iso(F, 0), '2026-12-11');
  A.equal(iso(F, s.tasks.get('ER0').ef).slice(0, 7), '2026-08');
  A.ok(['2027-11', '2027-12'].includes(iso(F, s.finish).slice(0, 7)));
});
test('every scenario respects logic, resources and grid limits', () => {
  for (const sc of SC) {
    const s = E.schedule(F, sc);
    for (const t of s.order) {
      for (const [p, lag] of t.preds) A.ok(t.es >= s.tasks.get(p).ef + (lag || 0) - 1e-6, `${t.id} starts before ${p}`);
      A.ok(t.float >= -1e-6, `${t.id} float ${t.float}`);
    }
    for (const k of ['ER', 'CM']) { const by = {}; s.order.filter(t => t.type === k && t.unit >= F.erected).forEach(t => (by[t.res] ??= []).push(t)); for (const r in by) { by[r].sort((a, b) => a.es - b.es); for (let i = 1; i < by[r].length; i++) A.ok(by[r][i].es >= by[r][i - 1].ef - 1e-6, `${r} double booked`); } }
    for (let d = 0; d < s.finish; d += 1) A.ok(E.online(s, d) <= E.allowed(s, d));
    A.equal(E.online(s, s.finish + 1), 69);
    for (let u = 0; u < 69; u++) { const e = E.STAGE_KEYS.map(k => s.tasks.get(k + u).ef); for (let i = 1; i < 7; i++) A.ok(e[i] >= e[i - 1], `T${u + 1} stage ${i} out of order`); }
  }
});
test('critical path is continuous and has no float', () => {
  for (const sc of SC) {
    const s = E.schedule(F, sc); near(s.path.at(-1).ef, s.finish);
    for (let i = 1; i < s.path.length; i++) near(s.path[i].es, s.path[i - 1].ef + (s.path[i].preds.find(p => p[0] === s.path[i - 1].id)[1] || 0));
    s.path.forEach(t => near(t.float, 0, 1e-6));
  }
});
test('delays move the result the right way', () => {
  const slip = sc => E.compare(F, sc).slip, base = E.compare(F, {}); near(base.slip, 0); near(base.lostMWh, 0);
  near(slip({ hpName: 'HP4', hpWeeks: 4 }), 28); near(slip({ hpName: 'HP1', hpWeeks: 4 }), 0);
  A.ok(E.compare(F, { hpName: 'HP1', hpWeeks: 4 }).lostMWh > 0);
  near(slip({ bladeWeeks: 3 }), 0); A.ok(slip({ bladeWeeks: 5 }) > 0); A.ok(slip({ cranes: 3 }) < 0);
  let last = -Infinity; for (let w = 5; w <= 50; w += 5) { const x = slip({ windLoss: w / 100 }); A.ok(x >= last - 1e-6, 'wind ' + w); last = x; }
  last = -1; for (let w = 0; w <= 16; w++) { const x = slip({ cableCircuit: 12, cableWeeks: w }); A.ok(x >= last - 1e-6); last = x; }
});
test('real data is complete and the comparison is stable', () => {
  A.equal(data.rows.length, 320); A.equal(data.missing_days, 0); A.ok(data.rows.every(r => r.slice(1).every(Number.isFinite)));
  const v = V(data); A.equal(v.steps.length, 4); A.ok(Math.max(...v.actual) <= 209);
  A.equal(v.finalError, -6); A.equal(Math.round(v.meanAbsDays), 53);
  near(E.ASSUME.capacityFactor, data.reference.mean_cf, 0.001); near(E.ASSUME.windyDayShare, data.reference.share_days_over_85pct, 0.001);
});
