# Uungula Wind Farm Commissioning Twin

An interactive planning model of a real 414 MW wind farm, from bare foundation to full power. It shows what is built, what is live, what must be tested next, and what happens if something slips.

**[Open the live site](https://achilles-05.github.io/uungula-commissioning-twin/)** | [2-page summary (PDF)](docs/Uungula-twin-summary.pdf) | [90-second demo video](https://achilles-05.github.io/uungula-commissioning-twin/docs/demo.mp4)

Independent student project using public data. Not affiliated with GE Vernova, Squadron Energy, AEMO or any network provider.

## What it does

1. **Farm map and tracker.** 69 turbines, 12 collector circuits at 33 kV, the 330/33 kV substation and the 11.6 km line. Pick a date, click a turbine, and see its stage, what is holding it up, its documents and its punch list. One button makes a one-page progress summary.
2. **Grid testing simulator.** Connect turbines up to a hold point, run the tests, send the report, get sign-off, move up. A badly tuned voltage controller fails the test.
3. **Real data check.** The same model run for Murra Warra II (38 GE turbines, 209 MW) against its real five-minute output from AEMO.
4. **Delay simulator.** Wind, late blades, a failed cable test or a rejected report. Recalculates the finish date, the critical path and the energy lost.

## How accurate is it?

Tested on Murra Warra II, changing only farm size, turbine rating and first power date:

| Measure | Result |
|---|---|
| Date of reaching 95% of full output | 6 days early (day 177 against day 183) |
| Average miss across five output marks (10, 25, 50, 70, 95%) | 53 days |
| Average gap between the two ramp curves | 32% of capacity |
| Days per hold point, model against real steps | 24 against 29 |

The end date is close partly by luck. The real farm sat at one turbine for about 13 weeks and then climbed fast. The model climbs early and slowly. See [ASSUMPTIONS.md](ASSUMPTIONS.md).

## Run it

Open `index.html` in a browser. Or:

```
node tools/serve.js        # preview at http://127.0.0.1:8000
node --test                # model tests
pip install pandas
python tools/prepare_data.py   # rebuild the AEMO data file (downloads about 330 MB)
```

## Hosting

GitHub Pages serves the site straight from the `main` branch, with no build step. A change to `main` goes live in a minute or two.

## Files

| Path | What it is |
|---|---|
| `js/engine.js` | Schedule, critical path, grid limits, energy. Every assumption is at the top |
| `js/validate.js` | Comparison with real output |
| `js/map.js`, `gridsim.js`, `reality.js`, `delay.js`, `tour.js` | The page |
| `js/layout.js` | Indicative turbine layout |
| `tools/prepare_data.py` | Reads AEMO's public archive |
| `tests/` | Model tests |
| `docs/` | Two-page summary and demo video |

Libraries: [Leaflet](https://leafletjs.com) and [Plotly](https://plotly.com/javascript/), bundled in `vendor/` with their licences. Font: Barlow (SIL Open Font License). Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

The data script reads AEMO's archive directly rather than through NEMOSIS. It is the same table (`DISPATCH_UNIT_SCADA`), without storing every other power station.
