/* Compares the engine with real Murra Warra II output. Shared by the website and tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./engine.js'));
  else root.Validate = factory(root.Engine);
})(typeof self !== 'undefined' ? self : this, function (E) {
  'use strict';
  return function validate(data) {
    const farm = E.MURRA2, cap = farm.units * farm.unitMW, rows = data.rows;
    const s = E.schedule(farm);
    const dates = rows.map(r => r[0]), actual = rows.map(r => r[1]), mean = rows.map(r => r[2]), cf = rows.map(r => r[3]);
    const model = rows.map((_, i) => E.online(s, i + 0.5) * farm.unitMW);
    let m = 0; const reached = actual.map(v => (m = Math.max(m, v)));

    const marks = [0.10, 0.25, 0.50, 0.70, 0.95].map(f => {
      const a = reached.findIndex(v => v >= f * cap), p = model.findIndex(v => v >= f * cap);
      return { frac: f, mw: f * cap, actual: a, model: p, error: p - a };
    });
    const n = marks[marks.length - 1].actual + 1;               // window: first power to 95% output
    const mae = f => { let t = 0; for (let i = 0; i < n; i++) t += Math.abs(f[i] - reached[i]); return t / n; };

    /* a step up is a day whose peak beats the previous record by three turbines or more */
    const steps = []; let best = actual[0];
    actual.forEach((v, i) => { if (v > best + 3 * farm.unitMW) steps.push({ day: i, from: best, to: v }); best = Math.max(best, v); });
    const dwell = steps.slice(1).map((x, i) => x.day - steps[i].day);
    const l1 = s.levels[0], modelDwell = l1.cleared - l1.start;

    /* energy check: is daily output close to (highest level reached so far) x (wind next door)? */
    const end = dates.indexOf('2022-09-30') + 1;
    let ea = 0, ep = 0, em = 0; const x = [], y = [];
    for (let i = 0; i < end; i++) {
      const p = reached[i] * cf[i]; ea += mean[i] * 24; ep += p * 24; em += model[i] * cf[i] * 24;
      x.push(mean[i]); y.push(p);
    }
    const av = a => a.reduce((p, c) => p + c, 0) / a.length, ax = av(x), ay = av(y);
    let sxy = 0, sx = 0, sy = 0; x.forEach((v, i) => { sxy += (v - ax) * (y[i] - ay); sx += (v - ax) ** 2; sy += (y[i] - ay) ** 2; });
    return {
      cap, dates, actual, reached, model, marks, steps, dwell, modelDwell, window: n,
      meanDwell: av(dwell), maeMW: mae(model), maePct: 100 * mae(model) / cap,
      meanAbsDays: av(marks.map(k => Math.abs(k.error))), finalError: marks[marks.length - 1].error,
      energy: { actualGWh: ea / 1000, levelGWh: ep / 1000, modelGWh: em / 1000, levelErr: 100 * (ep / ea - 1), modelErr: 100 * (em / ea - 1), r: sxy / Math.sqrt(sx * sy) },
      observedReviewWeeks: 2 + (av(dwell) - modelDwell) / 7
    };
  };
});
