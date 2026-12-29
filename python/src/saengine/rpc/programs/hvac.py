# SAEngine: Structural Analysis Engine
# Copyright (C) 2026 SAEngine contributors
# SPDX-License-Identifier: AGPL-3.0-only
"""HVAC's JSON-RPC methods (registered by :mod:`saengine.rpc.host`).

- ``mep/hvacReport`` ``{projectRoot, mepText?}`` -> the cooling loads (the cached EnergyPlus run
  of this input, else the estimate; EnergyPlus is not started) and the air side under ``air``
- ``mep/hvacLoads`` ``{projectRoot, mepText?}`` -> the same after running EnergyPlus version
  26.2.0 (a separate process, in a worker thread so the other methods keep answering)
- ``mep/hvacCancelLoads`` ``{}`` -> ``{cancelled}`` stops the EnergyPlus runs in progress
- ``mep/hvacProposePlant`` ``{projectRoot, mepText?}`` -> ``{plant, notes}`` proposed plant
- ``mep/hvacDuctOpenings`` ``{projectRoot, mepText?}`` -> ``{openings, conflicts, stale, notes}``
- ``mep/hvacTables`` ``{}`` -> ``{cities, uses}`` the default pack's Tables 8.2.2 (2 %) and 8.2.3
- ``mep/hvacConstructions`` ``{}`` -> ``{wall, roof, glazing}`` with their U-values
- ``office/sun`` ``{projectRoot, day?}``, ``office/daylight`` ``{projectRoot}``,
  ``office/noise`` ``{projectRoot}`` (:mod:`saengine.environment.service`; worker)
"""

from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from typing import Any

from saengine.jsonable import finite
from saengine.project.saving import like_file, read_part, save_part
from saengine.rpc.common import (
    _load_mep_and_context,
    _load_settings,
    _pack_guard,
    _panel_json,
    register_components,
    register_mep_systems,
)
from saengine.rpc.shared import _first_line


def hvac_report(
    project_root: str, mep_text: str | None = None, calculate: bool = False
) -> dict[str, Any]:
    """The HVAC report of 7 MEP: the cooling loads (``saengine.hvac.report.hvac_loads``) at the
    top level and the air side, plant, shafts and duct openings (``saengine.hvac.air.hvac_air``)
    under ``air``. ``calculate`` False (the editor after each edit, Run All): EnergyPlus is not
    started; its cached run is used when it matches the input, else the estimate, with
    ``calculated`` False. ``calculate`` True: EnergyPlus version 26.2.0 runs (a separate
    process, about half a minute; :func:`hvac_cancel_loads` stops it). Never raises."""
    from saengine.hvac.air import hvac_air
    from saengine.hvac.report import hvac_loads

    try:
        loads = hvac_loads(project_root, mep_text, run_energyplus=calculate)
    except Exception as error:  # noqa: BLE001 - a partly entered model must not fail the RPC
        return {"problems": [f"the cooling loads failed: {_first_line(error)}"]}
    try:
        air = hvac_air(project_root, loads=loads, mep_text=mep_text)
    except Exception as error:  # noqa: BLE001
        air = {"problems": [f"the air side failed: {_first_line(error)}"], "checks": []}
    loads.pop("stamp", None)
    return finite({**loads, "air": air})


def hvac_cancel_loads() -> dict[str, Any]:
    """Stops the EnergyPlus runs in progress: ``{cancelled: n}``."""
    from saengine.hvac.energyplus import cancel_runs

    return {"cancelled": cancel_runs()}


def _fast_loads(project_root: str, mep_text: str | None) -> dict[str, Any] | None:
    from saengine.hvac.report import hvac_loads

    try:
        return hvac_loads(project_root, mep_text, run_energyplus=False)
    except Exception:  # noqa: BLE001 - the caller works without the loads
        return None


def hvac_propose_plant(project_root: str, mep_text: str | None = None) -> dict[str, Any]:
    """The plant SAEngine proposes (07 MEP ``hvac.plant`` entries, ``sized``) for the loads last
    calculated (else the estimate): ``{plant, notes, ...}`` or ``{problems}``."""
    from saengine.hvac.plant import hvac_propose_plant as propose

    try:
        return finite(propose(project_root, _fast_loads(project_root, mep_text), mep_text))
    except Exception as error:  # noqa: BLE001
        return {"problems": [f"the plant could not be proposed: {_first_line(error)}"]}


def hvac_duct_openings(project_root: str, mep_text: str | None = None) -> dict[str, Any]:
    """The openings the ducts need through beams and slabs (07 MEP openings, each passing its
    checks; ``replaces`` an accepted one when a duct moved), the conflicts with their options
    and the ``stale`` openings: ``{openings, conflicts, stale, notes}`` or ``{problems}``."""
    from saengine.hvac.openings import hvac_duct_openings as openings

    try:
        return finite(openings(project_root, _fast_loads(project_root, mep_text), mep_text))
    except Exception as error:  # noqa: BLE001
        return {"problems": [f"the duct openings could not be found: {_first_line(error)}"]}


def hvac_tables() -> dict[str, Any]:
    """The default pack's Part 8 Table 8.2.2's stations (2 % cooling design conditions, Sec 2.12.2.1)
    and Table 8.2.3's occupancies: ``{cities: [{key, label, db, wb, range}], uses: [{key,
    label, perPerson, perArea, density, source}]}``."""
    from saengine.codes import context as code_context
    from saengine.services import hvac_tables as T

    cities = [
        {
            "key": s.key,
            "label": s.name,
            "db": s.cooling[T.DESIGN_LEVEL][0],
            "wb": s.cooling[T.DESIGN_LEVEL][1],
            "range": s.range,
        }
        for s in T.STATIONS.values()
    ]
    uses = [
        {
            "key": v.key,
            "label": v.label,
            "perPerson": v.perPerson,
            "perArea": v.perArea,
            "density": v.density,
            "source": code_context.source_ref("hvac", "ventilation"),
        }
        for v in T.VENTILATION.values()
    ]
    return {"cities": cities, "uses": uses}


def hvac_constructions() -> dict[str, Any]:
    """The envelope constructions SAEngine knows (typical Bangladeshi walls and roofs, glazing
    from EnergyPlus version 26.2.0's data sets) with their U-values: ``{wall, roof, glazing}``
    lists of ``{key, label, u, shgc?}``."""
    from saengine.services import constructions as C

    return {
        "wall": [
            {"key": k, "label": c.label, "u": round(C.u_value(c), 3)} for k, c in C.WALLS.items()
        ],
        "roof": [
            {"key": k, "label": c.label, "u": round(C.u_value(c, roof=True), 3)}
            for k, c in C.ROOFS.items()
        ],
        "glazing": [
            {"key": k, "label": g.label, "u": g.u, "shgc": g.shgc} for k, g in C.GLAZINGS.items()
        ],
    }


def hvac_loads_detailed(
    project_root: str,
    *,
    zoning: str | None = None,
    use_energyplus: bool = False,
    annual: bool = False,
    epw: str | None = None,
) -> dict[str, Any]:
    """Cooling/heating loads (room or story zoning), envelope compliance, and optional annual simulation."""
    from saengine.hvac.report import hvac_loads

    try:
        res = hvac_loads(
            project_root,
            use_energyplus=bool(use_energyplus or annual),
            run_energyplus=bool(use_energyplus or annual),
            zoning=zoning or "room",
            annual=bool(annual),
            epw=epw or None,
        )
        res.pop("stamp", None)
        return finite(res)
    except Exception as error:  # noqa: BLE001
        return {
            "engine": None,
            "zones": [],
            "stories": [],
            "notes": [],
            "problems": [_first_line(error)],
        }


def hvac_duct_pressure(
    project_root: str,
    *,
    friction_rate: float = 1.0,
    method: str = "equalFriction",
    material: str | None = None,
    supply_delta_t: float | None = None,
) -> dict[str, Any]:
    """Duct network friction/fitting/critical-path pressure loss and velocity check."""
    from saengine.codes.report_clauses import in_force
    from saengine.hvac.air import SUPPLY_DT, duct_network_pressure, hvac_air, size_duct_network

    try:
        with in_force(project_root) as pack_problems:
            air = hvac_air(
                project_root,
                dt=float(supply_delta_t) if supply_delta_t is not None else SUPPLY_DT,
                rate=float(friction_rate),
                with_plant=False,
                with_openings=False,
            )
            ducts = list(air.get("ducts") or [])
            pressure = air.get("pressure")
            if ducts and (method != "equalFriction" or material):
                from saengine.hvac.air import load_project

                proj = load_project(project_root)
                raw_by_id = {
                    d["id"]: d
                    for d in proj.hvac.get("ducts", [])
                    if isinstance(d, dict) and d.get("id")
                }
                segments = [
                    {
                        **raw_by_id.get(d["id"], {}),
                        **d,
                        "size": d["size"],
                        **({"material": material} if material else {}),
                    }
                    for d in ducts
                    if d.get("flow") and d.get("size")
                ]
                if segments:
                    resized = size_duct_network(
                        segments,
                        method=method,
                        rate=float(friction_rate),
                        material=material,
                    )
                    pressure = resized["pressure"]
                elif segments := [d for d in ducts if d.get("flow")]:
                    pressure = duct_network_pressure(segments)
            problems = [*pack_problems, *(air.get("problems") or [])]
            return finite(
                {
                    "ducts": ducts,
                    "pressure": pressure,
                    "zones": air.get("zones") or [],
                    "checks": air.get("checks") or [],
                    "notes": list(air.get("notes") or []),
                    "problems": problems,
                }
            )
    except Exception as error:  # noqa: BLE001
        return {
            "ducts": [],
            "pressure": None,
            "zones": [],
            "checks": [],
            "notes": [],
            "problems": [_first_line(error)],
        }


def hvac_route_ducts(
    project_root: str,
    *,
    story: str | None = None,
    system: str = "supply",
    shape: str = "rect",
    method: str = "equalFriction",
    friction_rate: float = 1.0,
    beam_penalty: float = 5000.0,
    material: str | None = None,
    apply_to_mep: bool = False,
) -> dict[str, Any]:
    """Auto-route HVAC ducts from AHU/shaft to each room diffuser on ``story``."""
    from saengine.codes.report_clauses import in_force
    from saengine.hvac.report import hvac_loads
    from saengine.hvac.routing import auto_route_ducts
    from saengine.library.mep import MEP_FILE

    try:
        with in_force(project_root) as pack_problems:
            ctx = _load_mep_and_context(project_root)
            loads = hvac_loads(project_root, zoning="room", run_energyplus=False)
            rooms = ctx["rooms"]
            building = ctx["building"]
            available_stories = (
                list(rooms.stories)
                if rooms is not None and rooms.stories
                else (
                    building.ordered()[:-1]
                    if building.known and len(building.ordered()) > 1
                    else building.ordered()
                )
            )
            target_story = story or (available_stories[0] if available_stories else None)
            if not target_story:
                return {
                    "story": None,
                    "availableStories": available_stories,
                    "ducts": [],
                    "pressure": None,
                    "notes": [],
                    "problems": [
                        *pack_problems,
                        "No storeys or architectural rooms found to route ducts.",
                    ],
                }
            mep = ctx["mep"]
            start_pt: tuple[float, float] | None = None
            if mep.hvac is not None:
                for p in mep.hvac.plant:
                    if p.story == target_story and p.kind in ("ahu", "freshAirUnit", "fcu"):
                        start_pt = (float(p.x), float(p.y))
                        break
            if start_pt is None and mep.shafts:
                pts = mep.shafts[0].outline
                start_pt = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
            if (
                start_pt is None
                and rooms is not None
                and rooms.story(target_story)
                and rooms.story(target_story).rooms
            ):
                rm0 = rooms.story(target_story).rooms[0].net.representative_point()
                start_pt = (float(rm0.x), float(rm0.y))
            if start_pt is None:
                poly = building.roof(target_story) if building.known else None
                if poly is not None and not poly.is_empty:
                    c = poly.representative_point()
                    start_pt = (float(c.x), float(c.y))
                else:
                    start_pt = (0.0, 0.0)

            routed = auto_route_ducts(
                target_story,
                start_pt,
                loads.get("zones") or [],
                rooms,
                bim=ctx["bim"],
                arch=ctx["arch"],
                objects=ctx["objects"],
                system=system,
                shape=shape,
                method=method,
                rate=float(friction_rate),
                beam_penalty=float(beam_penalty),
                material=material or None,
            )
            applied = False
            if apply_to_mep and routed.get("ducts"):
                mep_path = Path(project_root) / MEP_FILE
                mep_now, base = read_part(mep_path)
                raw = json.loads(mep_now) if mep_now is not None else {}
                hvac_sec = raw.setdefault("hvac", {})
                existing = [
                    d
                    for d in (hvac_sec.get("ducts") or [])
                    if not (
                        isinstance(d, dict)
                        and d.get("story") == target_story
                        and d.get("system", "supply") == system
                    )
                ]
                hvac_sec["ducts"] = [*existing, *routed["ducts"]]
                text = json.dumps(raw, indent="\t", ensure_ascii=False) + "\n"
                save_part(mep_path, like_file(mep_path, text), base)
                applied = True

            return finite(
                {
                    "story": target_story,
                    "availableStories": available_stories,
                    "startPoint": [round(start_pt[0], 1), round(start_pt[1], 1)],
                    "applied": applied,
                    **routed,
                    "problems": [*pack_problems, *ctx["problems"]],
                }
            )
    except Exception as error:  # noqa: BLE001
        return {
            "story": story,
            "availableStories": [],
            "ducts": [],
            "pressure": None,
            "notes": [],
            "problems": [_first_line(error)],
        }


@_pack_guard
def studies_daylight_solar(project_root: str, *, day: str = "2025-06-21") -> dict[str, Any]:
    """Run solar shadow hours and average daylight factor studies for project massing."""
    from saengine.environment import service, solar

    root = Path(project_root)
    notes: list[str] = []
    settings = _load_settings(root, notes)
    try:
        target_day = dt.date.fromisoformat(day)
    except Exception:  # noqa: BLE001
        target_day = dt.date(2025, 6, 21)

    sun_res: dict[str, Any] = {}
    daylight_res: dict[str, Any] = {}
    env_file = root / "05 Floor Plan/environment.json"
    if env_file.is_file():
        try:
            sun_res = service.sun_study(str(root), day=target_day.isoformat())
            daylight_res = service.daylight_study(str(root))
        except Exception as exc:  # noqa: BLE001
            notes.append(f"Environment study warning: {_first_line(exc)}")
    else:
        notes.append("05 Floor Plan/environment.json not configured; computing solar path only.")

    lat = 23.81
    lon = 90.41
    loc = getattr(settings.site, "location", None)
    path = solar.sun_path(lat, lon, target_day, 6.0)
    return _panel_json(
        {
            "summary": {
                "day": target_day.isoformat(),
                "location": str(loc or "dhaka"),
                "sunPathPoints": len(path),
                "envConfigured": env_file.is_file(),
            },
            "sunStudy": sun_res,
            "daylightStudy": daylight_res,
            "notes": notes,
        }
    )


@_pack_guard
def studies_noise_study(project_root: str) -> dict[str, Any]:
    """Run road-traffic facade acoustic noise evaluation for project site roads."""
    from saengine.environment import service

    root = Path(project_root)
    notes: list[str] = []
    env_file = root / "05 Floor Plan/environment.json"
    res: dict[str, Any] = {}
    if env_file.is_file():
        try:
            res = service.noise_study(str(root))
        except Exception as exc:  # noqa: BLE001
            notes.append(f"Noise study warning: {_first_line(exc)}")
    else:
        notes.append(
            "05 Floor Plan/environment.json not found; add road segments to run noise study."
        )

    return _panel_json(
        {
            "summary": {
                "envConfigured": env_file.is_file(),
                "facadesEvaluated": len(res.get("facades", [])) if isinstance(res, dict) else 0,
            },
            "noise": res,
            "notes": notes,
        }
    )


def sun(args: dict[str, Any]) -> dict[str, Any]:
    from saengine.environment.service import sun_study

    return sun_study(args["projectRoot"], args.get("day"))


def daylight(args: dict[str, Any]) -> dict[str, Any]:
    from saengine.environment.service import daylight_study

    return daylight_study(args["projectRoot"])


def noise(args: dict[str, Any]) -> dict[str, Any]:
    from saengine.environment.service import noise_study

    return noise_study(args["projectRoot"])


def warm() -> None:
    """Imports ahead of the editor's first report."""
    import contextlib

    # Only a head start: when it fails, the report says what is missing.
    with contextlib.suppress(Exception):
        import saengine.hvac.air
        import saengine.hvac.report  # noqa: F401


def register(server: Any) -> None:
    """Adds HVAC's methods."""
    from saengine.rpc.host import _in_worker, _plain

    register_mep_systems(server)
    register_components(server)

    @server.feature("mep/hvacReport")
    def _hvac_report(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_report(args["projectRoot"], args.get("mepText"))

    # EnergyPlus takes up to half a minute: in a worker thread, so the editor's other requests
    # (and mep/hvacCancelLoads) are answered meanwhile.
    @server.feature("mep/hvacLoads")
    @_in_worker
    def _hvac_loads(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_report(args["projectRoot"], args.get("mepText"), calculate=True)

    @server.feature("mep/hvacCancelLoads")
    def _hvac_cancel_loads(params: Any) -> dict[str, Any]:
        return hvac_cancel_loads()

    @server.feature("mep/hvacProposePlant")
    def _hvac_propose_plant(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_propose_plant(args["projectRoot"], args.get("mepText"))

    @server.feature("mep/hvacDuctOpenings")
    def _hvac_duct_openings(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_duct_openings(args["projectRoot"], args.get("mepText"))

    @server.feature("mep/hvacTables")
    def _hvac_tables(params: Any) -> dict[str, Any]:
        return hvac_tables()

    @server.feature("mep/hvacConstructions")
    def _hvac_constructions(params: Any) -> dict[str, Any]:
        return hvac_constructions()

    @server.feature("mep/hvacLoadsDetailed")
    @_in_worker
    def _mep_hvac_loads_detailed(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_loads_detailed(
            args["projectRoot"],
            zoning=args.get("zoning"),
            use_energyplus=bool(args.get("useEnergyPlus")),
            annual=bool(args.get("annual")),
            epw=args.get("epw"),
        )

    @server.feature("mep/hvacDuctPressure")
    @_in_worker
    def _mep_hvac_duct_pressure(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_duct_pressure(
            args["projectRoot"],
            friction_rate=float(args.get("frictionRate") or 1.0),
            method=str(args.get("method") or "equalFriction"),
            material=args.get("material"),
            supply_delta_t=args.get("supplyDeltaT"),
        )

    @server.feature("mep/hvacRouteDucts")
    @_in_worker
    def _mep_hvac_route_ducts(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return hvac_route_ducts(
            args["projectRoot"],
            story=args.get("story"),
            system=str(args.get("system") or "supply"),
            shape=str(args.get("shape") or "rect"),
            method=str(args.get("method") or "equalFriction"),
            friction_rate=float(args.get("frictionRate") or 1.0),
            beam_penalty=float(args.get("beamPenalty") or 5000.0),
            material=args.get("material"),
            apply_to_mep=bool(args.get("applyToMep")),
        )

    @server.feature("studies/daylightSolar")
    @_in_worker
    def _studies_daylight_solar(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return studies_daylight_solar(
            args["projectRoot"],
            day=str(args.get("day") or "2025-06-21"),
        )

    @server.feature("studies/noiseStudy")
    @_in_worker
    def _studies_noise_study(params: Any) -> dict[str, Any]:
        args = _plain(params)
        return studies_noise_study(args["projectRoot"])

    @server.feature("office/sun")
    @_in_worker
    def _office_sun(params: Any) -> dict[str, Any]:
        return sun(_plain(params))

    @server.feature("office/daylight")
    @_in_worker
    def _office_daylight(params: Any) -> dict[str, Any]:
        return daylight(_plain(params))

    @server.feature("office/noise")
    @_in_worker
    def _office_noise(params: Any) -> dict[str, Any]:
        return noise(_plain(params))
