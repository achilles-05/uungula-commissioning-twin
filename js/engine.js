/* Commissioning schedule engine. No dependencies. Runs in the browser and in Node.
   Days are whole or fractional days counted from first power (day 0). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DAY = 86400000;
  const STAGES = ['Road and hardstand', 'Foundation', 'Delivery', 'Erection', 'Cabling', 'Energised', 'Commissioned'];
  const STAGE_KEYS = ['RH', 'FD', 'DL', 'ER', 'TC', 'EN', 'CM'];

  /* AEMO Commissioning Guideline v1 (28 Jan 2026), section 4.2: 450 MW wind farm example,
     levels at 100, 200, 300 (checkpoint), 400 and 450 MW. Stored as fractions so they scale. */
  const AEMO_LEVELS = [
    { name: 'HP1', kind: 'HP', frac: 100 / 450 },
    { name: 'HP2', kind: 'HP', frac: 200 / 450 },
    { name: 'CP1', kind: 'CP', frac: 300 / 450 },
    { name: 'HP3', kind: 'HP', frac: 400 / 450 },
    { name: 'HP4', kind: 'HP', frac: 1 }
  ];

  /* Every number here is an assumption unless the comment names a source. */
  const ASSUME = {
    roadStart: -460, roadStep: 6, roadDur: 12,
    foundStart: -400, foundStep: 6.5, foundDur: 14, cureLag: 28,
    firstLift: -111,          // first turbine up late August 2026 (Squadron Energy)
    liftWorkDays: 7.5,        // crane working days per turbine, set so the baseline ends in late 2027
    craneMove: 2,
    thirdCraneDay: 90,
    deliveryDur: 10, deliveryBuffer: 21,
    cableTestDur: 5, cableBuffer: 14, feedersLive: -9, // two feeders live by 2 Dec 2026 (Squadron Energy)
    terminate: 4, energise: 1, commission: 10, commTeams: 3,
    windyDayShare: 0.545,     // share of days with a half hour at or above 85% output (AEMO data, MUWAWF1, Aug 2021 to Jan 2022)
    hpWindyDays: 3, hpOtherDays: 4, cpWindyDays: 1, cpOtherDays: 2,
    reportDays: 7, reviewDays: 7, // AEMO guideline 3.3.3: indicative one week to prepare, one week to review
    cpReviewDays: 1,          // AEMO guideline 3.2.3: information in 24 hours, same-day turnaround if possible
    capacityFactor: 0.306     // MUWAWF1 mean, 15 Aug 2021 to 15 Jan 2022 (AEMO data)
  };

  const UUNGULA = {
    name: 'Uungula', units: 69, unitMW: 6, erected: 12,
    circuits: [6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 5, 5],
    firstPower: Date.UTC(2026, 11, 11), craneRestart: 31
  };
  /* Same rules, different farm. Only size, unit rating and first power date change. */
  const MURRA2 = {
    name: 'Murra Warra II', units: 38, unitMW: 5.5, erected: Math.round(38 * 12 / 69),
    circuits: [6, 6, 6, 5, 5, 5, 5],
    firstPower: Date.UTC(2022, 1, 15), craneRestart: 0
  };

  const BASE = {
    windLoss: 0.22, bladeWeeks: 0,
    cableCircuit: 0, cableWeeks: 0,      // circuit number (1-based), 0 = none
    hpName: '', hpWeeks: 0,              // which report is rejected, rework weeks
    cranes: 2, reviewWeeks: 2
  };

  function levelsFor(farm) {
    return AEMO_LEVELS.map(l => {
      const units = Math.max(1, Math.round(l.frac * farm.units));
      return { name: l.name, kind: l.kind, units, mw: +(units * farm.unitMW).toFixed(1) };
    });
  }

  function network(farm, sc, plan) {
    const A = ASSUME, tasks = new Map(), order = [];
    const add = (id, type, label, dur, preds, o) => {
      o = o || {};
      let es = o.at != null ? o.at : (o.notBefore != null ? o.notBefore : -Infinity), driver = null;
      if (o.at == null) for (const [p, lag] of preds) {
        const e = tasks.get(p).ef + (lag || 0);
        if (e > es + 1e-9 || (Math.abs(e - es) < 1e-9 && !driver)) { es = e; driver = p; }
      }
      const t = { id, type, label, dur, preds: o.at != null ? [] : preds, es, ef: es + dur, driver, unit: o.unit, circuit: o.circuit, res: o.res, level: o.level };
      tasks.set(id, t); order.push(t); return t;
    };

    const unitCircuit = [], circuitUnits = [];
    farm.circuits.forEach((n, c) => {
      circuitUnits.push([]);
      for (let i = 0; i < n; i++) { circuitUnits[c].push(unitCircuit.length); unitCircuit.push(c); }
    });
    const N = farm.units, E = farm.erected;
    const lift = A.liftWorkDays / (1 - sc.windLoss);

    for (let u = 0; u < N; u++) {
      add('RH' + u, 'RH', 'Road and hardstand', A.roadDur, [], { at: A.roadStart + u * A.roadStep, unit: u });
      add('FD' + u, 'FD', 'Foundation', A.foundDur, [['RH' + u, 0]], { notBefore: A.foundStart + u * A.foundStep, unit: u });
    }
    /* erection: circuits are dealt to whichever crane is free first */
    const cranes = [];
    for (let k = 0; k < sc.cranes; k++) cranes.push({ name: 'Crane ' + 'ABC'[k], free: k < 2 ? farm.craneRestart : Math.max(A.thirdCraneDay, farm.craneRestart), last: null });
    const pastSpan = (-3 - A.firstLift) / E;
    for (let u = 0; u < E; u++) {
      const st = A.firstLift + u * pastSpan, d = Math.min(pastSpan, 9);
      add('DL' + u, 'DL', 'Component delivery', A.deliveryDur, [], { at: st - A.deliveryDur - 8, unit: u });
      add('ER' + u, 'ER', 'Turbine erection', d, [], { at: st, unit: u, circuit: unitCircuit[u], res: 'Crane ' + 'AB'[unitCircuit[u] % 2] });
    }
    for (let c = 0; c < circuitUnits.length; c++) {
      const todo = circuitUnits[c].filter(u => u >= E);
      if (!todo.length) continue;
      const k = cranes.reduce((a, b) => (b.free < a.free - 1e-9 ? b : a));
      todo.forEach((u, i) => {
        const at = plan ? plan.dl[u] : null;
        add('DL' + u, 'DL', 'Component delivery', A.deliveryDur, [], { at: (at != null ? at : -1000) + (plan ? sc.bladeWeeks * 7 : 0), unit: u });
        const preds = [['FD' + u, A.cureLag], ['DL' + u, 0]];
        if (k.last) preds.push([k.last, i === 0 ? A.craneMove : 0]);
        const t = add('ER' + u, 'ER', 'Turbine erection', lift, preds, { notBefore: k.last ? undefined : k.free, unit: u, circuit: c, res: k.name });
        k.last = t.id; k.free = t.ef + A.craneMove;
      });
    }
    /* 33 kV circuits: laid, then high voltage tested */
    farm.circuits.forEach((_, c) => {
      const past = circuitUnits[c][0] < E;
      const fail = sc.cableCircuit === c + 1 ? sc.cableWeeks * 7 : 0;
      const at = past ? A.feedersLive - A.cableTestDur : (plan ? plan.ct[c] : -1000);
      const t = add('CT' + c, 'CT', 'Circuit ' + (c + 1) + ' cable test', A.cableTestDur, [], { at, circuit: c });
      if (fail && !past) add('CR' + c, 'CR', 'Circuit ' + (c + 1) + ' cable repair and retest', fail, [[t.id, 0]], { circuit: c });
    });
    const live = c => tasks.has('CR' + c) ? 'CR' + c : 'CT' + c;
    for (let u = 0; u < N; u++) {
      if (u === 0) {
        add('TC0', 'TC', 'Turbine cabling', 4, [], { at: -13, unit: 0 });
        add('EN0', 'EN', 'Energise turbine', 1, [], { at: -9, unit: 0 });
        add('CM0', 'CM', 'Turbine commissioning', 8, [], { at: -8, unit: 0, res: 'Team 1' });
        continue;
      }
      add('TC' + u, 'TC', 'Turbine cabling', A.terminate, [['ER' + u, 0]], { notBefore: u < E ? 0 : undefined, unit: u, circuit: unitCircuit[u] });
      add('EN' + u, 'EN', 'Energise turbine', A.energise, [['TC' + u, 0], [live(unitCircuit[u]), 0]], { unit: u, circuit: unitCircuit[u] });
    }
    const teams = Array.from({ length: A.commTeams }, (_, i) => ({ name: 'Team ' + (i + 1), last: i ? null : 'CM0', free: 0 }));
    const queue = []; for (let u = 1; u < N; u++) queue.push(u);
    queue.sort((a, b) => tasks.get('EN' + a).ef - tasks.get('EN' + b).ef || a - b);
    for (const u of queue) {
      const k = teams.reduce((a, b) => (b.free < a.free - 1e-9 ? b : a));
      const preds = [['EN' + u, 0]]; if (k.last) preds.push([k.last, 0]);
      const t = add('CM' + u, 'CM', 'Turbine commissioning', A.commission, preds, { unit: u, res: k.name });
      k.last = t.id; k.free = t.ef;
    }
    /* grid testing */
    const done = order.filter(t => t.type === 'CM').sort((a, b) => a.ef - b.ef || a.unit - b.unit);
    const levels = levelsFor(farm); let prev = null;
    levels.forEach(l => {
      const hp = l.kind === 'HP';
      const preds = done.slice(0, l.units).map(t => [t.id, 0]); if (prev) preds.unshift([prev, 0]);
      const td = hp ? A.hpOtherDays + A.hpWindyDays / A.windyDayShare : A.cpOtherDays + A.cpWindyDays / A.windyDayShare;
      const o = { level: l.name };
      const ts = add('TS' + l.name, 'TS', l.name + ' tests at ' + l.mw + ' MW', td, preds, o);
      let last = ts.id;
      if (hp) {
        last = add('RP' + l.name, 'RP', l.name + ' report', sc.reviewWeeks * 3.5, [[last, 0]], o).id;
        last = add('RV' + l.name, 'RV', l.name + ' review by NSP and AEMO', sc.reviewWeeks * 3.5, [[last, 0]], o).id;
        if (sc.hpName === l.name && sc.hpWeeks > 0)
          last = add('RW' + l.name, 'RW', l.name + ' rework and second review', sc.hpWeeks * 7, [[last, 0]], o).id;
      } else last = add('RV' + l.name, 'RV', l.name + ' sign-off', A.cpReviewDays, [[last, 0]], o).id;
      l.start = ts.es; l.testEnd = ts.ef; l.cleared = tasks.get(last).ef; l.clearId = last; prev = last;
    });
    return { farm, sc, tasks, order, levels, unitCircuit, circuitUnits, done, finish: tasks.get(prev).ef, finishId: prev };
  }

  const plans = {};
  function planFor(farm) {
    if (plans[farm.name]) return plans[farm.name];
    const n = network(farm, BASE, null), p = { dl: [], ct: [] };
    for (let u = farm.erected; u < farm.units; u++)
      p.dl[u] = n.tasks.get('ER' + u).es - ASSUME.deliveryBuffer - ASSUME.deliveryDur;
    n.circuitUnits.forEach((us, c) => {
      const need = Math.min(...us.map(u => n.tasks.get('TC' + u).ef));
      p.ct[c] = need - ASSUME.cableBuffer - ASSUME.cableTestDur;
    });
    return (plans[farm.name] = p);
  }

  function schedule(farm, scenario) {
    const sc = Object.assign({}, BASE, scenario || {});
    const s = network(farm, sc, planFor(farm));
    /* backward pass: total float against project finish */
    for (const t of s.order) t.lf = s.finish;
    for (let i = s.order.length - 1; i >= 0; i--) {
      const t = s.order[i], ls = t.lf - t.dur;
      for (const [p, lag] of t.preds) { const q = s.tasks.get(p); q.lf = Math.min(q.lf, ls - (lag || 0)); }
    }
    for (const t of s.order) { t.float = t.lf - t.ef; t.critical = false; }
    const path = [];
    for (let id = s.finishId; id; id = s.tasks.get(id).driver) { const t = s.tasks.get(id); t.critical = true; path.unshift(t); }
    s.path = path;
    s.cmTimes = s.done.map(t => t.ef);
    return s;
  }

  /* turbines allowed to generate on day d, by grid approval */
  function allowed(s, d) {
    for (const l of s.levels) if (d < l.cleared) return l.units;
    return s.farm.units;
  }
  function commissioned(s, d) { let n = 0; while (n < s.cmTimes.length && s.cmTimes[n] <= d) n++; return n; }
  function online(s, d) { return Math.min(commissioned(s, d), allowed(s, d)); }
  function energyMWh(s, from, to) {
    let sum = 0;
    for (let d = from; d < to; d++) sum += online(s, d + 0.5);
    return sum * s.farm.unitMW * 24 * ASSUME.capacityFactor;
  }
  function compare(farm, scenario) {
    const base = schedule(farm, BASE), s = schedule(farm, scenario);
    const end = Math.ceil(Math.max(base.finish, s.finish)) + 1;
    return { base, s, slip: s.finish - base.finish, lostMWh: energyMWh(base, 0, end) - energyMWh(s, 0, end), end };
  }

  /* group consecutive same-type, same-resource steps of the critical path */
  function pathGroups(s) {
    const out = [];
    for (const t of s.path) {
      const g = out[out.length - 1], key = t.type + (t.res || t.level || '');
      if (g && g.key === key) { g.tasks.push(t); g.to = t.ef; } else out.push({ key, type: t.type, res: t.res, tasks: [t], from: t.es, to: t.ef });
    }
    for (const g of out) {
      const a = g.tasks[0], n = g.tasks.length;
      g.label = g.type === 'ER' ? `${g.res} lifts ${n} turbine${n > 1 ? 's' : ''}`
        : g.type === 'CM' ? `Commission ${n > 1 ? n + ' turbines' : 'turbine T' + pad(a.unit + 1)} (${(g.res || '').toLowerCase()})`
        : a.unit != null ? `${a.label} T${pad(a.unit + 1)}` : a.label;
    }
    return out;
  }
  const pad = n => String(n).padStart(2, '0');

  function unitStatus(s, u, d) {
    let done = 0;
    const ts = STAGE_KEYS.map(k => s.tasks.get(k + u));
    while (done < 7 && ts[done].ef <= d) done++;
    const next = done < 7 ? ts[done] : null;
    return { done, next, active: !!next && next.es <= d, tasks: ts };
  }

  const toDate = (farm, d) => new Date(farm.firstPower + Math.round(d) * DAY);

  return { DAY, STAGES, STAGE_KEYS, AEMO_LEVELS, ASSUME, UUNGULA, MURRA2, BASE, levelsFor, schedule, compare, allowed, commissioned, online, energyMWh, pathGroups, unitStatus, toDate, pad };
});
