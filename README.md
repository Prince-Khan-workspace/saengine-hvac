# SAEngine HVAC

An engineer sets the design conditions, envelope and room or storey uses, and gets cooling and heating loads, airflows, duct sizes and a proposed plant list. The program also finds where ducts cross beams and proposes the openings they need. Loads are simulated with EnergyPlus when it is installed; otherwise a hand estimate is used and labelled as an estimate.

> **Status: first export, 0.1.0.** This repository holds the code of SAEngine HVAC: its Python modules, its screens, its tests and its program definition; the history of its files comes from [saengine](https://github.com/Prince-Khan-workspace/saengine), at commit `21c7c1d25128`. Exported files are edited there and arrive here with the next export; this repository's own files are described in [AGENTS.md](AGENTS.md).

## Tabs

| Tab | What is on it |
| --- | --- |
| **Zones** | Storey uses, design conditions, envelope and glazing, with the ribbon's zone, internal gain and thermostat tools. |
| **Ducts** | The storey plan with duct drawing and riser ducts, duct sizes, automatic routing, terminals, and the proposed beam openings. |
| **Equipment** | The plant table and plan footprints, the plant proposal, and the ribbon's equipment, pipe, insulation and controls tools. |
| **Loads** | The load run and its cancel command, sensible and latent loads per zone, heating loads, annual energy when requested, and the envelope checks. |

## What the code already does

These exist in the single app today and move here.

- Computes design loads for each thermal zone of the building model, by room when architectural rooms are drawn or by storey. ([report.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/report.py))
- Writes the EnergyPlus input, runs EnergyPlus as a separate process and reads the design-day results, or a full year when a weather file is given. ([energyplus.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/energyplus.py))
- Estimates cooling and heating loads by a steady-state method when EnergyPlus is not available. ([fallback.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/fallback.py))
- Works out supply, outdoor and exhaust airflows, sizes ducts, and reports pressure drop and velocity limits. ([air.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/air.py))
- Routes ducts from an air handling or fan coil unit to rooms through the corridors, with a penalty for each beam crossed. ([routing.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/routing.py))
- Proposes chillers, cooling towers, air handling units, pumps and other plant with typical sizes and weights. ([plant.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/plant.py))
- Finds beam crossings of the ducts, proposes web openings and, where an opening fails its checks, lists other ways past the beam. ([openings.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/openings.py))
- Checks wall, roof and glazing U-values, window-to-wall ratio and solar heat gain against the code pack's limits. ([compliance.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/hvac/compliance.py))
- Computes shadows, direct sun hours, an average daylight factor per room and an indicative road-noise level at the facades. ([service.py](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/environment/service.py))

## Project files

**Edits or publishes**

- The hvac section of 07 MEP/mep.json, which is one file shared by all five MEP programs today
- 07 MEP/hvac.results/loads.json, the cached EnergyPlus results
- 06 BIM/environment.json, the settings of the environmental studies, opened from the Office Tools window today
- Schedules and lists from some ribbon tools, written to 11 Exports on request
- To publish: loads and airflows for Drawings, and duct and plant quantities for BOQ
- To publish: plant weights and footprints for FEM, plant electrical load for Electrical, and requested duct openings for Coordination

**Reads, never edits**

| What | From |
| --- | --- |
| Storeys, slabs and beams (06 BIM/bim.json) | [SAEngine 3D BIM](https://github.com/Prince-Khan-workspace/saengine-bim) |
| Rooms, ceilings and windows (05 Floor Plan/architecture.json) | [SAEngine Floor Plan](https://github.com/Prince-Khan-workspace/saengine-floorplan) |
| Beam depths and slab thicknesses (04 Objects/objects.json) and materials (03 Materials/materials.json) | [SAEngine Libraries](https://github.com/Prince-Khan-workspace/saengine-libraries) |
| Site location, ground level and code pack (02 Project Settings/project-settings.json) | [SAEngine Codes](https://github.com/Prince-Khan-workspace/saengine-codes) |
| Site latitude, longitude and grid rotation for the environmental studies (01 Soil Report/soil-report.json) | [SAEngine Soil](https://github.com/Prince-Khan-workspace/saengine-soil) |
| Storey uses, shafts and openings (sections of 07 MEP/mep.json) | [SAEngine Coordination](https://github.com/Prince-Khan-workspace/saengine-coordination) |
| Population and fixture counts, used for occupants and toilet and kitchen exhaust (plumbing section of 07 MEP/mep.json) | [SAEngine Plumbing](https://github.com/Prince-Khan-workspace/saengine-plumbing) |
| Lighting power per storey, used as a heat gain | [SAEngine Electrical](https://github.com/Prince-Khan-workspace/saengine-electrical) |

## The work, in order

1. Move the shared helpers listed under the import repairs into [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core). The opening checks need the concrete design rules there first.
2. Move the HVAC names that saengine.library imports (hvac.tables, hvac.constructions, hvac.plant) into the core, so that the core imports no program.
3. Give the hvac section and 06 BIM/environment.json a single owner in the project store. Two request handlers (daylight and noise) still look for environment.json under 05 Floor Plan; use one path.
4. Publish loads, airflows, plant and requested openings with schemas, and change Drawings, Electrical and Coordination to read them.
5. Break the loop between lighting gains and cooling-plant load: each program reads the other's last published value and shows when it is out of date.
6. Decide which program shows the environmental studies: Floor Plan and FEM ribbon tools import them today.
7. Move the HVAC views and calculation windows out of the shared MEP editor into the four tabs, with optional EnergyPlus detection, the tests and the installer. Correct the Load Report and Zone Summary tools, which read hvac.zones where the data model has hvac.stories.

## Done when

- [ ] The program installs and calculates loads alone, both with EnergyPlus and with the labelled estimate.
- [ ] The import check reports no import from hvac or environment into another program.
- [ ] The sample project gives the same loads, duct sizes and proposed plant as the single app.
- [ ] If Electrical is not installed, a load run still completes and states which lighting values it used.

## What has to be untangled first

23 imports in this program's code reach into another program today.

| With | Imports | Repair |
| --- | ---: | --- |
| [SAEngine Coordination](https://github.com/Prince-Khan-workspace/saengine-coordination) | 10 | Move mep.rooms, mep.routing, mep.geometry, mep.code_pack, the opening-matching helpers of mep.clash and the opening checks called through mep.report into [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core). |
| [SAEngine Plumbing](https://github.com/Prince-Khan-workspace/saengine-plumbing) | 10 | Move plumbing.building (the storey and slab reader), the pipe and sleeve sizes and the population rule into [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core). |
| [SAEngine Electrical](https://github.com/Prince-Khan-workspace/saengine-electrical) | 2 | Read lighting power from Electrical's published results, and move Frame, the reader of beam depths and slab thicknesses in electrical.risers, into [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core). |
| [SAEngine Soil](https://github.com/Prince-Khan-workspace/saengine-soil) | 1 | Read the site point through the project format in [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core) instead of parsing the soil report with Soil's code. |

<details>
<summary>Code that moves in</summary>

| Path in the single app | What |
| --- | --- |
| [`python/src/saengine/hvac`](https://github.com/Prince-Khan-workspace/saengine/tree/beta/python/src/saengine/hvac) | Loads, EnergyPlus runner, air side, routing, plant and envelope checks |
| [`python/src/saengine/environment`](https://github.com/Prince-Khan-workspace/saengine/tree/beta/python/src/saengine/environment) | Sun, daylight and road-noise studies; the calculations that Floor Plan also uses go to [SAEngine Core](https://github.com/Prince-Khan-workspace/saengine-core) first |
| [`python/src/saengine/features/studies_environment.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/studies_environment.py) | Ribbon tools for solar, daylight, noise, comfort and energy studies; the import check counts this file under FEM today |
| [`python/src/saengine/features/mep_hvac.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac.py) | Ribbon tools for zones, air systems and terminals |
| [`python/src/saengine/features/mep_hvac_analysis.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_analysis.py) | Ribbon tools for loads and reports |
| [`python/src/saengine/features/mep_hvac_analysis_more.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_analysis_more.py) | Ribbon tools for system checks and energy |
| [`python/src/saengine/features/mep_hvac_controls_extra.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_controls_extra.py) | Ribbon tools for controls |
| [`python/src/saengine/features/mep_hvac_more.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_more.py) | Ribbon tools for zone control and equipment selection |
| [`python/src/saengine/features/mep_hvac_pipes.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_pipes.py) | Ribbon tools for hydronic pipes and insulation |
| [`python/src/saengine/features/mep_hvac_terminals_extra.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_hvac_terminals_extra.py) | Ribbon tools for terminals |
| [`python/src/saengine/features/mep_ducts.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_ducts.py) | Ribbon tools for ducts |
| [`python/src/saengine/features/mep_equipment.py`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/python/src/saengine/features/mep_equipment.py) | Mechanical plant tools; the import check counts this file under Coordination today |
| [`workbench/src/vs/workbench/contrib/saengineMep/browser/hvacDocument.ts`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/workbench/src/vs/workbench/contrib/saengineMep/browser/hvacDocument.ts) | Reads and writes the HVAC section |
| [`workbench/src/vs/workbench/contrib/saengineMep/browser/hvacPlan.ts`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/workbench/src/vs/workbench/contrib/saengineMep/browser/hvacPlan.ts) | Plant and ducts drawn over the storey plan |
| [`workbench/src/vs/workbench/contrib/saengineMep/browser/hvacResults.ts`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/workbench/src/vs/workbench/contrib/saengineMep/browser/hvacResults.ts) | HVAC results page |
| [`workbench/src/vs/workbench/contrib/saengineMep/browser/hvacView.ts`](https://github.com/Prince-Khan-workspace/saengine/blob/beta/workbench/src/vs/workbench/contrib/saengineMep/browser/hvacView.ts) | HVAC data tables and properties |
| [`workbench/src/vs/workbench/contrib/saengineOffice`](https://github.com/Prince-Khan-workspace/saengine/tree/beta/workbench/src/vs/workbench/contrib/saengineOffice) | Only the environmental studies of the Site and Environment tab |

</details>

## Not here

- Smoke control and fire damper tools: in [SAEngine Fire](https://github.com/Prince-Khan-workspace/saengine-fire)
- Hot water for taps: in [SAEngine Plumbing](https://github.com/Prince-Khan-workspace/saengine-plumbing)
- Lighting design: in [SAEngine Electrical](https://github.com/Prince-Khan-workspace/saengine-electrical)
- Network balancing, system zoning and commissioning tools: in [SAEngine Coordination](https://github.com/Prince-Khan-workspace/saengine-coordination)
- HVAC drawing sheets: in [SAEngine Drawings](https://github.com/Prince-Khan-workspace/saengine-drawings)

## The suite

| | |
| --- | --- |
| Shared | [Core](https://github.com/Prince-Khan-workspace/saengine-core) · [Shell](https://github.com/Prince-Khan-workspace/saengine-shell) |
| Hub | [Hub](https://github.com/Prince-Khan-workspace/saengine-hub) |
| Setup | [Soil](https://github.com/Prince-Khan-workspace/saengine-soil) · [Codes](https://github.com/Prince-Khan-workspace/saengine-codes) · [Libraries](https://github.com/Prince-Khan-workspace/saengine-libraries) |
| Modeling | [Floor Plan](https://github.com/Prince-Khan-workspace/saengine-floorplan) · [3D BIM](https://github.com/Prince-Khan-workspace/saengine-bim) |
| MEP | [Plumbing](https://github.com/Prince-Khan-workspace/saengine-plumbing) · **HVAC** · [Electrical](https://github.com/Prince-Khan-workspace/saengine-electrical) · [Fire](https://github.com/Prince-Khan-workspace/saengine-fire) · [Coordination](https://github.com/Prince-Khan-workspace/saengine-coordination) |
| Analysis | [FEM](https://github.com/Prince-Khan-workspace/saengine-fem) · [Substructure](https://github.com/Prince-Khan-workspace/saengine-substructure) |
| Deliverables | [BOQ](https://github.com/Prince-Khan-workspace/saengine-boq) · [Drawings](https://github.com/Prince-Khan-workspace/saengine-drawings) |

The programs install and run separately. They work on the same project folder.

## Licence

AGPL-3.0. See [LICENSE](LICENSE).
