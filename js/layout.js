/* Indicative farm layout. The real turbine positions are not used.
   Public facts kept to: 69 turbines, one 330/33 kV substation, an 11.6 km 330 kV line to the
   existing Wellington to Wollar line (route of that line from OpenStreetMap). */
(function (root) {
  'use strict';
  const SUB = [-32.5370, 149.2140], KM = 111.2, kx = KM * Math.cos(SUB[0] * Math.PI / 180);
  const at = (x, y) => [SUB[0] + y / KM, SUB[1] + x / kx];
  const xy = p => [(p[1] - SUB[1]) * kx, (p[0] - SUB[0]) * KM];
  const existing = [[-32.3881, 149.3356], [-32.3959, 149.3163], [-32.4035, 149.2979], [-32.4125, 149.2758], [-32.4203, 149.2565], [-32.4263, 149.2394], [-32.4275, 149.2237], [-32.4333, 149.2033], [-32.4384, 149.1853], [-32.4431, 149.1687], [-32.4476, 149.1528], [-32.4529, 149.1339], [-32.4579, 149.1166], [-32.4675, 149.1040], [-32.4715, 149.0906]];
  const tap = [-32.4333, 149.2033];
  const len = ps => { let t = 0; for (let i = 1; i < ps.length; i++) { const a = xy(ps[i - 1]), b = xy(ps[i]); t += Math.hypot(a[0] - b[0], a[1] - b[1]); } return t; };
  /* bend the new line until it is 11.6 km long */
  const route = b => { const t = xy(tap); return [SUB, at(b, 3.4), at(b * 0.7 + t[0] * 0.35, 7.6), tap]; };
  let lo = 0, hi = 4; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (len(route(m)) < 11.6) lo = m; else hi = m; }
  const line = route(lo);

  /* four ridges, three circuits on each */
  const ridges = [{ x: -5.6, p: 0.4 }, { x: -2.1, p: 2.1 }, { x: 2.7, p: 1.0 }, { x: 6.0, p: 3.0 }];
  const rx = (r, y) => ridges[r].x + 0.65 * Math.sin(y * 0.62 + ridges[r].p) + 0.25 * Math.sin(y * 1.7 + r);
  const slots = [[1, 0], [2, 0], [1, 1], [2, 1], [1, -1], [2, -1], [0, 0], [3, 0], [0, 1], [3, 1], [0, -1], [3, -1]]; // circuit -> ridge, segment
  const turbines = [], circuits = [];
  Engine.UUNGULA.circuits.forEach((n, c) => {
    const [r, seg] = slots[c], pts = [];
    for (let i = 0; i < n; i++) {
      const y = seg === 0 ? -1.75 + i * 0.64 : seg === 1 ? 2.2 + i * 0.64 : -2.5 - i * 0.64;
      pts.push(at(rx(r, y), y - 0.6));
    }
    const y0 = xy(pts[0])[1];
    const side = r < 2 ? -0.35 : 0.35;
    const lane = side * (1 + (c % 4) * 0.35);
    const feed = seg === 0 ? [SUB, at(lane, -0.25 - 0.12 * c), pts[0]] : [SUB, at(lane, y0 * 0.55), at(xy(pts[0])[0] * 0.55, y0 * 0.85), pts[0]];
    circuits.push({ id: c + 1, transformer: Math.floor(c / 4) + 1, path: feed.concat(pts.slice(1)), units: n });
    pts.forEach(p => turbines.push({ u: turbines.length, circuit: c, pos: p }));
  });
  root.Layout = { SUB, existing, tap, line, lineKm: len(line), turbines, circuits };
})(window);
