# Assumptions and sources

## Published facts

| Fact | Source |
|---|---|
| 414 MW, 69 GE turbines of 6 MW | [Squadron Energy](https://squadronenergy.com/our-projects/uungula-wind-farm/) |
| 330/33 kV substation, 11.6 km of 330 kV line, 12 turbines installed and one generating, completion due late 2027 | [Squadron Energy, 11 December 2026](https://squadronenergy.com/news/first-power-flows-from-uungula-wind-farm-into-grid/) |
| Three transformers | [Transformers Magazine](https://transformer-magazine.com/news/uungula-wind-farm-exports-first-power/) |
| Two collector feeders energised | [Squadron Energy newsletter, 2 December 2026](https://squadronenergy.com/news/uungula-wind-farm-community-newsletter-december-2026/) |
| First turbine installed in August 2026 | Squadron Energy news listing |
| Connects to the existing Wellington to Wollar 330 kV line | [Power Technology](https://www.power-technology.com/projects/uungula-onshore-wind-farm-new-south-wales-australia/) |
| Hold points at 100, 200, 400 and 450 MW and a checkpoint at 300 MW, for a 450 MW wind farm | [AEMO Commissioning Guideline v1, 28 January 2026](https://www.aemo.com.au/-/media/files/electricity/nem/network_connections/transmission-and-distribution/completion/commissioning-guideline.pdf), section 4.2 |
| About one week to prepare and one week to review a hold point report | Same guideline, section 3.3.3 |
| Checkpoint results within 24 hours, same-day turnaround if possible | Same guideline, section 3.2.3 |
| Swings that take 5 seconds or more to halve are a concern | Same guideline, footnote 28 |
| Murra Warra II moving to a 150 MW hold point in July 2022 | [RenewEconomy](https://reneweconomy.com.au/res-switches-on-spinning-machine-to-support-big-victorian-wind-farm/amp/) |

## My assumptions

**Hold points.** AEMO's example scaled by 414/450 and rounded to whole turbines: 90, 186, 276 (checkpoint), 366 and 414 MW. The real Uungula levels are not public.

**Finish date is an input.** The crane pace (7.5 working days per turbine, two cranes, 22% of days lost to wind) was set so the plan ends in late 2027. The model does not predict that date. It predicts how the date moves.

**Construction.** Durations for roads, foundations, deliveries, cabling and commissioning are my estimates. Foundations cure for 28 days. Blades arrive 21 days before each lift. Cranes restart on 11 January 2027. A third crane, if used, starts on 11 March 2027.

**Electrical.** 12 circuits of 5 or 6 turbines, four per transformer. Each is tested 14 days before its first turbine needs it.

**Hold point tests.** 4 ordinary days plus 3 windy days. 54.5% of days count as windy enough, which is the share of days when Murra Warra I had a half hour at 85% output or more (August 2021 to January 2022).

**Energy.** 30.6% capacity factor, also measured at Murra Warra I. Wind at Uungula will differ. Curtailment, prices and losses are left out.

**Layout.** Turbine positions, circuit routes and the bends in the new line are invented. Its length and end point follow the published facts.

**Records.** Documents, punch list items and overdue actions are simulated.

**Grid simulator.** The power curve is a generic 6 MW, 164 m rotor curve, not GE data. The voltage response is a second-order teaching model where damping falls as output and controller gain rise. It is not a grid study. The 85% output needed for a test is my rule.

## Real data check: what it can and cannot show

- Data: AEMO table `DISPATCH_UNIT_SCADA`, units `MUWAWF1` and `MUWAWF2`, no missing days between 15 February and 31 December 2022.
- Output is averaged over half hours. "Reached" means the highest half hour so far.
- For Murra Warra II the model starts with 7 turbines standing, the same share as Uungula. The real number is unknown.
- The real farm climbed in clear steps to about 26, 71, 135 and 180 MW. I read these as hold points. Only the 150 MW one is confirmed in the press.
- One farm is a small test. A good or bad match here does not prove much about the next farm.
