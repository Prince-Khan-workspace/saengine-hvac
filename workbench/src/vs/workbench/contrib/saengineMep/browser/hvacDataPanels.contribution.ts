/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Codicon } from '../../../../base/common/codicons.js';
import { localize } from '../../../../nls.js';
import { openEngineDataPanel } from '../../saengineProject/browser/engineDataPanelInput.js';
import { DataPanelRow } from '../../saengineProject/browser/engineDataPanelRegistry.js';
import { asArray, asBag, asStrings, formatOpeningSize, formatScalar, num, openMepSectionAction, registerMepPanel, str } from './mepDataPanels.js';

registerMepPanel({
	id: 'saengine.mep.hvac.roomLoads',
	title: localize('u3.mep.roomLoads.title', "HVAC Room Cooling Loads"),
	part: 'mep',
	icon: Codicon.dashboard,
	help: localize('u3.mep.roomLoads.help', "Computes room-by-room or story-by-story sensible/latent cooling loads, ventilation airflow, and peak timing using EnergyPlus or SAEngine block estimates."),
	fields: [
		{
			key: 'zoning',
			label: localize('u3.mep.roomLoads.zoning', "Zoning"),
			type: 'select',
			defaultValue: 'room',
			options: [
				{ value: 'room', label: localize('u3.mep.roomLoads.zRoom', "Per Room") },
				{ value: 'story', label: localize('u3.mep.roomLoads.zStory', "Per Story") },
			],
		},
		{ key: 'useEnergyPlus', label: localize('u3.mep.roomLoads.useEp', "Run EnergyPlus (if installed)"), type: 'checkbox', defaultValue: false },
	],
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.roomLoads.openSec', "Open MEP HVAC")),
	run: async (ctx, values) => {
		const raw = asBag(await ctx.engineRequest('mep/hvacLoadsDetailed', {
			projectRoot: ctx.project!.root.fsPath,
			zoning: String(values.zoning || 'room'),
			useEnergyPlus: Boolean(values.useEnergyPlus),
			annual: false,
		}));
		const zones = asArray(raw.zones).map(asBag);
		const stories = asArray(raw.stories).map(asBag);

		const zoneRows: DataPanelRow[] = zones.map(z => ({
			story: str(z.story),
			zone: str(z.roomLabel || z.room || z.zone),
			use: str(z.use),
			area: num(z.area) ?? 0,
			sensible: num(z.sensible) ?? 0,
			latent: num(z.latent) ?? 0,
			total: num(z.total) ?? 0,
			density: num(z.density) ?? 0,
			airflow: num(z.airflow) ?? 0,
			outdoorAir: num(z.outdoorAir) ?? 0,
			peak: [str(z.peakMonth), str(z.peakHour)].filter(Boolean).join(' ') || '–',
		}));

		const storyRows: DataPanelRow[] = stories.map(s => ({
			story: str(s.story),
			area: num(s.area) ?? 0,
			sensible: num(s.sensible) ?? 0,
			latent: num(s.latent) ?? 0,
			total: num(s.total) ?? 0,
			heating: num(s.heating) ?? 0,
			airflow: num(s.airflow) ?? 0,
			outdoorAir: num(s.outdoorAir) ?? 0,
		}));

		const totalKw = num(raw.total) ?? 0;
		const tons = num(raw.tons) ?? 0;
		const airflow = num(raw.airflow) ?? 0;
		return {
			metrics: [
				{ label: localize('u3.mep.roomLoads.mEngine', "Engine"), value: str(raw.engineLabel || raw.engine, '–') },
				{ label: localize('u3.mep.roomLoads.mTotal', "Total Cooling"), value: `${totalKw.toFixed(1)} kW (${tons.toFixed(1)} TR)`, tone: totalKw > 0 ? 'ok' : 'warn' },
				{ label: localize('u3.mep.roomLoads.mZones', "Zones"), value: String(zoneRows.length) },
				{ label: localize('u3.mep.roomLoads.mSupply', "Supply Air"), value: `${airflow.toFixed(2)} m³/s` },
			],
			tables: [
				{
					id: 'zones',
					title: localize('u3.mep.roomLoads.zonesTab', "Zone / Room Cooling Loads"),
					columns: [
						{ key: 'story', title: localize('u3.mep.roomLoads.colStory', "Story") },
						{ key: 'zone', title: localize('u3.mep.roomLoads.colZone', "Room / Zone") },
						{ key: 'use', title: localize('u3.mep.roomLoads.colUse', "Use") },
						{ key: 'area', title: localize('u3.mep.roomLoads.colArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'sensible', title: localize('u3.mep.roomLoads.colSens', "Sensible [kW]"), type: 'number', align: 'right' },
						{ key: 'latent', title: localize('u3.mep.roomLoads.colLat', "Latent [kW]"), type: 'number', align: 'right' },
						{ key: 'total', title: localize('u3.mep.roomLoads.colTot', "Total [kW]"), type: 'number', align: 'right' },
						{ key: 'density', title: localize('u3.mep.roomLoads.colDens', "W/m²"), type: 'number', align: 'right' },
						{ key: 'airflow', title: localize('u3.mep.roomLoads.colAir', "Supply [m³/s]"), type: 'number', align: 'right' },
						{ key: 'outdoorAir', title: localize('u3.mep.roomLoads.colOa', "OA [m³/s]"), type: 'number', align: 'right' },
						{ key: 'peak', title: localize('u3.mep.roomLoads.colPeak', "Peak") },
					],
					rows: zoneRows,
				},
				{
					id: 'stories',
					title: localize('u3.mep.roomLoads.storiesTab', "Story Totals"),
					columns: [
						{ key: 'story', title: localize('u3.mep.roomLoads.colSStory', "Story") },
						{ key: 'area', title: localize('u3.mep.roomLoads.colSArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'sensible', title: localize('u3.mep.roomLoads.colSSens', "Sensible [kW]"), type: 'number', align: 'right' },
						{ key: 'latent', title: localize('u3.mep.roomLoads.colSLat', "Latent [kW]"), type: 'number', align: 'right' },
						{ key: 'total', title: localize('u3.mep.roomLoads.colSTot', "Cooling [kW]"), type: 'number', align: 'right' },
						{ key: 'heating', title: localize('u3.mep.roomLoads.colSHeat', "Heating [kW]"), type: 'number', align: 'right' },
						{ key: 'airflow', title: localize('u3.mep.roomLoads.colSAir', "Supply [m³/s]"), type: 'number', align: 'right' },
						{ key: 'outdoorAir', title: localize('u3.mep.roomLoads.colSOa', "OA [m³/s]"), type: 'number', align: 'right' },
					],
					rows: storyRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.heatingLoads',
	title: localize('u3.mep.heatLoads.title', "HVAC Heating Loads"),
	part: 'mep',
	icon: Codicon.flame,
	help: localize('u3.mep.heatLoads.help', "Computes steady-state design heating loads (fabric, glazing, infiltration/ventilation) and heating supply airflows per room or story."),
	fields: [
		{
			key: 'zoning',
			label: localize('u3.mep.heatLoads.zoning', "Zoning"),
			type: 'select',
			defaultValue: 'room',
			options: [
				{ value: 'room', label: localize('u3.mep.heatLoads.zRoom', "Per Room") },
				{ value: 'story', label: localize('u3.mep.heatLoads.zStory', "Per Story") },
			],
		},
	],
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.heatLoads.openSec', "Open MEP HVAC")),
	run: async (ctx, values) => {
		const raw = asBag(await ctx.engineRequest('mep/hvacLoadsDetailed', {
			projectRoot: ctx.project!.root.fsPath,
			zoning: String(values.zoning || 'room'),
			useEnergyPlus: false,
			annual: false,
		}));
		const design = asBag(raw.design);
		const zones = asArray(raw.zones).map(asBag);
		const stories = asArray(raw.stories).map(asBag);

		const zoneRows: DataPanelRow[] = zones.map(z => {
			const hb = asBag(z.heatingBreakdown);
			const summary = Object.entries(hb).map(([k, v]) => `${k}: ${formatScalar(v)} kW`).join(', ');
			return {
				story: str(z.story),
				zone: str(z.roomLabel || z.room || z.zone),
				area: num(z.area) ?? 0,
				heatingIndoorDB: num(z.heatingIndoorDB) ?? '–',
				heating: num(z.heating) ?? 0,
				heatingAirflow: num(z.heatingAirflow) ?? 0,
				breakdown: summary || '–',
			};
		});

		const storyRows: DataPanelRow[] = stories.map(s => ({
			story: str(s.story),
			area: num(s.area) ?? 0,
			heating: num(s.heating) ?? 0,
			cooling: num(s.total) ?? 0,
		}));

		const heatingTotal = num(raw.heatingTotal) ?? 0;
		const outdoorHeatDb = num(design.heatingOutdoorDB);
		return {
			metrics: [
				{ label: localize('u3.mep.heatLoads.mTotal', "Total Heating"), value: `${heatingTotal.toFixed(1)} kW`, tone: heatingTotal > 0 ? 'ok' : 'neutral' },
				{ label: localize('u3.mep.heatLoads.mOutdoor', "Outdoor Heating DB"), value: outdoorHeatDb !== undefined ? `${outdoorHeatDb} °C` : '–' },
				{ label: localize('u3.mep.heatLoads.mZones', "Zones"), value: String(zoneRows.length) },
			],
			tables: [
				{
					id: 'zones',
					title: localize('u3.mep.heatLoads.zonesTab', "Zone Heating Loads"),
					columns: [
						{ key: 'story', title: localize('u3.mep.heatLoads.colStory', "Story") },
						{ key: 'zone', title: localize('u3.mep.heatLoads.colZone', "Room / Zone") },
						{ key: 'area', title: localize('u3.mep.heatLoads.colArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'heatingIndoorDB', title: localize('u3.mep.heatLoads.colIndoor', "Indoor [°C]"), type: 'number', align: 'right' },
						{ key: 'heating', title: localize('u3.mep.heatLoads.colHeat', "Heating [kW]"), type: 'number', align: 'right' },
						{ key: 'heatingAirflow', title: localize('u3.mep.heatLoads.colAir', "Airflow [m³/s]"), type: 'number', align: 'right' },
						{ key: 'breakdown', title: localize('u3.mep.heatLoads.colBreakdown', "Loss Breakdown") },
					],
					rows: zoneRows,
				},
				{
					id: 'stories',
					title: localize('u3.mep.heatLoads.storiesTab', "Story Summary"),
					columns: [
						{ key: 'story', title: localize('u3.mep.heatLoads.colSStory', "Story") },
						{ key: 'area', title: localize('u3.mep.heatLoads.colSArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'heating', title: localize('u3.mep.heatLoads.colSHeat', "Heating [kW]"), type: 'number', align: 'right' },
						{ key: 'cooling', title: localize('u3.mep.heatLoads.colSCool', "Cooling [kW]"), type: 'number', align: 'right' },
					],
					rows: storyRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.ductPressure',
	title: localize('u3.mep.ductP.title', "Duct Pressure Loss & Critical Path"),
	part: 'mep',
	icon: Codicon.compass,
	help: localize('u3.mep.ductP.help', "Computes Darcy-Weisbach friction loss, fitting dynamic losses, critical path total pressure and fan static pressure across the duct network."),
	fields: [
		{
			key: 'method',
			label: localize('u3.mep.ductP.method', "Sizing Method"),
			type: 'select',
			defaultValue: 'equalFriction',
			options: [
				{ value: 'equalFriction', label: localize('u3.mep.ductP.mEq', "Equal Friction") },
				{ value: 'staticRegain', label: localize('u3.mep.ductP.mSr', "Static Regain") },
				{ value: 'velocityReduction', label: localize('u3.mep.ductP.mVr', "Velocity Reduction") },
			],
		},
		{ key: 'frictionRate', label: localize('u3.mep.ductP.rate', "Friction Rate [Pa/m]"), type: 'number', defaultValue: 1.0, min: 0.2, step: '0.1' },
		{
			key: 'material',
			label: localize('u3.mep.ductP.mat', "Material"),
			type: 'select',
			defaultValue: '',
			options: [
				{ value: '', label: localize('u3.mep.ductP.matDefault', "Default (from duct / pack)") },
				{ value: 'galvanizedSteel', label: localize('u3.mep.ductP.matSteel', "Galvanized Steel") },
				{ value: 'aluminum', label: localize('u3.mep.ductP.matAl', "Aluminum") },
				{ value: 'flexible', label: localize('u3.mep.ductP.matFlex', "Flexible Duct") },
			],
		},
	],
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.ductP.openSec', "Open MEP HVAC")),
	run: async (ctx, values) => {
		const raw = asBag(await ctx.engineRequest('mep/hvacDuctPressure', {
			projectRoot: ctx.project!.root.fsPath,
			method: String(values.method || 'equalFriction'),
			frictionRate: Number(values.frictionRate) || 1.0,
			material: String(values.material || '') || undefined,
		}));
		const ducts = asArray(raw.ducts);
		const pressure = asBag(raw.pressure);
		const segments = asArray(pressure.segments).map(asBag);
		const paths = asArray(pressure.paths).map(asBag);
		const critPath = asStrings(pressure.criticalPath);

		const segRows: DataPanelRow[] = segments.map(s => ({
			id: str(s.id),
			flow: num(s.flow) ?? 0,
			length: num(s.length) ?? 0,
			velocity: num(s.velocity) ?? 0,
			frictionGradient: num(s.frictionGradient) ?? 0,
			frictionLoss: num(s.frictionLoss) ?? 0,
			fittingLoss: num(s.fittingLoss) ?? 0,
			totalLoss: num(s.totalLoss) ?? 0,
		}));

		const pathRows: DataPanelRow[] = paths.map(p => ({
			leaf: str(p.leaf),
			path: asStrings(p.path).join(' -> '),
			frictionLoss: num(p.frictionLoss) ?? 0,
			fittingLoss: num(p.fittingLoss) ?? 0,
			totalPressure: num(p.totalPressure) ?? 0,
			balancingExcess: num(p.balancingExcess) ?? 0,
		}));

		const emptyState = !ducts.length ? {
			title: localize('u3.mep.ductP.emptyTitle', "No ducts in 07 MEP yet"),
			text: localize('u3.mep.ductP.emptyText', "Auto-route ducts or add duct segments in 07 MEP to evaluate friction, fitting losses and fan static pressure."),
			action: {
				id: 'routeDucts',
				label: localize('u3.mep.ductP.goRoute', "Open Auto-Route Ducts"),
				icon: Codicon.wand,
				run: () => void openEngineDataPanel(ctx.editorService, 'saengine.mep.hvac.routeDucts'),
			},
		} : undefined;

		return {
			metrics: [
				{ label: localize('u3.mep.ductP.mFan', "Fan Static Pressure"), value: `${(num(pressure.fanStaticPressure) ?? 0).toFixed(1)} Pa`, tone: segments.length ? 'ok' : 'neutral' },
				{ label: localize('u3.mep.ductP.mCrit', "Critical Total"), value: `${(num(pressure.criticalTotalPressure) ?? 0).toFixed(1)} Pa` },
				{ label: localize('u3.mep.ductP.mSegs', "Segments"), value: String(segRows.length) },
				{ label: localize('u3.mep.ductP.mPath', "Critical Path"), value: critPath.join(' -> ') || '–' },
			],
			tables: [
				{
					id: 'segments',
					title: localize('u3.mep.ductP.segsTab', "Duct Segments"),
					columns: [
						{ key: 'id', title: localize('u3.mep.ductP.colId', "Segment") },
						{ key: 'flow', title: localize('u3.mep.ductP.colFlow', "Flow [m³/s]"), type: 'number', align: 'right' },
						{ key: 'length', title: localize('u3.mep.ductP.colLen', "Length [m]"), type: 'number', align: 'right' },
						{ key: 'velocity', title: localize('u3.mep.ductP.colVel', "Velocity [m/s]"), type: 'number', align: 'right' },
						{ key: 'frictionGradient', title: localize('u3.mep.ductP.colGrad', "dP/L [Pa/m]"), type: 'number', align: 'right' },
						{ key: 'frictionLoss', title: localize('u3.mep.ductP.colFric', "Friction [Pa]"), type: 'number', align: 'right' },
						{ key: 'fittingLoss', title: localize('u3.mep.ductP.colFit', "Fittings [Pa]"), type: 'number', align: 'right' },
						{ key: 'totalLoss', title: localize('u3.mep.ductP.colTot', "Total [Pa]"), type: 'number', align: 'right' },
					],
					rows: segRows,
				},
				{
					id: 'paths',
					title: localize('u3.mep.ductP.pathsTab', "Index & Branch Paths"),
					columns: [
						{ key: 'leaf', title: localize('u3.mep.ductP.colLeaf', "Terminal") },
						{ key: 'path', title: localize('u3.mep.ductP.colChain', "Duct Path") },
						{ key: 'frictionLoss', title: localize('u3.mep.ductP.colPFric', "Friction [Pa]"), type: 'number', align: 'right' },
						{ key: 'fittingLoss', title: localize('u3.mep.ductP.colPFit', "Fittings [Pa]"), type: 'number', align: 'right' },
						{ key: 'totalPressure', title: localize('u3.mep.ductP.colPTot', "Total [Pa]"), type: 'number', align: 'right' },
						{ key: 'balancingExcess', title: localize('u3.mep.ductP.colBal', "Damper Drop [Pa]"), type: 'number', align: 'right' },
					],
					rows: pathRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
			emptyState,
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.routeDucts',
	title: localize('u3.mep.route.title', "Auto-Route HVAC Ducts"),
	part: 'mep',
	icon: Codicon.wand,
	autoRun: false,
	runLabel: localize('u3.mep.route.run', "Route Ducts"),
	help: localize('u3.mep.route.help', "Routes supply/return/exhaust duct trees from AHU/shaft to room diffusers through corridors while penalising structural beam crossings and checking ceiling void depth."),
	fields: [
		{ key: 'story', label: localize('u3.mep.route.story', "Story (blank = first)"), type: 'text', defaultValue: '', placeholder: localize('u3.mep.route.storyPh', "Optional story id") },
		{
			key: 'system',
			label: localize('u3.mep.route.system', "System"),
			type: 'select',
			defaultValue: 'supply',
			options: [
				{ value: 'supply', label: localize('u3.mep.route.sysSupply', "Supply") },
				{ value: 'return', label: localize('u3.mep.route.sysReturn', "Return") },
				{ value: 'exhaust', label: localize('u3.mep.route.sysExhaust', "Exhaust") },
			],
		},
		{
			key: 'shape',
			label: localize('u3.mep.route.shape', "Duct Shape"),
			type: 'select',
			defaultValue: 'rect',
			options: [
				{ value: 'rect', label: localize('u3.mep.route.shapeRect', "Rectangular") },
				{ value: 'round', label: localize('u3.mep.route.shapeRound', "Round") },
			],
		},
		{
			key: 'method',
			label: localize('u3.mep.route.method', "Sizing Method"),
			type: 'select',
			defaultValue: 'equalFriction',
			options: [
				{ value: 'equalFriction', label: localize('u3.mep.route.mEq', "Equal Friction") },
				{ value: 'staticRegain', label: localize('u3.mep.route.mSr', "Static Regain") },
				{ value: 'velocityReduction', label: localize('u3.mep.route.mVr', "Velocity Reduction") },
			],
		},
		{ key: 'frictionRate', label: localize('u3.mep.route.rate', "Friction Rate [Pa/m]"), type: 'number', defaultValue: 1.0, min: 0.2, step: '0.1' },
		{ key: 'beamPenalty', label: localize('u3.mep.route.penalty', "Beam Crossing Penalty [mm]"), type: 'number', defaultValue: 5000, min: 0, step: '500' },
		{ key: 'applyToMep', label: localize('u3.mep.route.apply', "Write routed ducts into 07 MEP/mep.json"), type: 'checkbox', defaultValue: false },
	],
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.route.openSec', "Open MEP HVAC")),
	run: async (ctx, values) => {
		const raw = asBag(await ctx.engineRequest('mep/hvacRouteDucts', {
			projectRoot: ctx.project!.root.fsPath,
			story: String(values.story || '').trim() || undefined,
			system: String(values.system || 'supply'),
			shape: String(values.shape || 'rect'),
			method: String(values.method || 'equalFriction'),
			frictionRate: Number(values.frictionRate) || 1.0,
			beamPenalty: Number(values.beamPenalty) ?? 5000,
			applyToMep: Boolean(values.applyToMep),
		}));
		const ducts = asArray(raw.ducts).map(asBag);
		const pressure = asBag(raw.pressure);
		const beamsCrossed = asStrings(raw.beamsCrossed);
		const rows: DataPanelRow[] = ducts.map(d => {
			const sizeStr = d.diameter ? `Ø${str(d.diameter)} mm` : `${str(d.width)}×${str(d.height)} mm`;
			return {
				id: str(d.id),
				parent: str(d.parent, '–'),
				role: str(d.role),
				room: str(d.room, '–'),
				size: sizeStr,
				flow: num(d.flow) ?? 0,
				fittings: asStrings(d.fittings).join(', ') || '–',
			};
		});
		const applied = Boolean(raw.applied);
		return {
			metrics: [
				{ label: localize('u3.mep.route.mStory', "Story"), value: str(raw.story, '–') },
				{ label: localize('u3.mep.route.mSegs', "Segments"), value: String(rows.length), tone: rows.length ? 'ok' : 'warn' },
				{ label: localize('u3.mep.route.mLen', "Total Length"), value: `${num(raw.totalLength) ?? 0} m` },
				{ label: localize('u3.mep.route.mFan', "Fan Static"), value: `${(num(pressure.fanStaticPressure) ?? 0).toFixed(1)} Pa` },
				{ label: localize('u3.mep.route.mBeams', "Beams Crossed"), value: String(beamsCrossed.length), tone: beamsCrossed.length ? 'warn' : 'ok' },
				{ label: localize('u3.mep.route.mMode', "Mode"), value: applied ? localize('u3.mep.route.saved', "Saved to 07 MEP") : localize('u3.mep.route.preview', "Preview"), tone: applied ? 'ok' : 'neutral' },
			],
			tables: [{
				id: 'ducts',
				title: localize('u3.mep.route.ductsTab', "Routed Duct Segments"),
				columns: [
					{ key: 'id', title: localize('u3.mep.route.colId', "Duct") },
					{ key: 'parent', title: localize('u3.mep.route.colParent', "Parent") },
					{ key: 'role', title: localize('u3.mep.route.colRole', "Role") },
					{ key: 'room', title: localize('u3.mep.route.colRoom', "Room") },
					{ key: 'size', title: localize('u3.mep.route.colSize', "Size") },
					{ key: 'flow', title: localize('u3.mep.route.colFlow', "Flow [m³/s]"), type: 'number', align: 'right' },
					{ key: 'fittings', title: localize('u3.mep.route.colFittings', "Fittings") },
				],
				rows,
			}],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.summary',
	title: localize('u3.mep.hvacSum.title', "HVAC Cooling Loads & Air Summary"),
	part: 'mep',
	icon: Codicon.output,
	help: localize('u3.mep.hvacSum.help', "Summarizes cached EnergyPlus or block cooling loads by story along with duct air-side checks and shafts."),
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.hvacSum.openSec', "Open MEP HVAC")),
	run: async ctx => {
		const raw = asBag(await ctx.engineRequest('mep/hvacReport', {
			projectRoot: ctx.project!.root.fsPath,
		}));
		const air = asBag(raw.air);
		const stories = asArray(raw.stories).map(asBag);
		const ducts = asArray(air.ducts);
		const checks = asArray(air.checks).map(asBag);

		const storyRows: DataPanelRow[] = stories.map(s => ({
			story: str(s.story),
			area: num(s.area) ?? 0,
			sensible: num(s.sensible) ?? 0,
			latent: num(s.latent) ?? 0,
			total: num(s.total) ?? 0,
			airflow: num(s.airflow) ?? 0,
			outdoorAir: num(s.outdoorAir) ?? 0,
		}));

		const checkRows: DataPanelRow[] = checks.map(c => ({
			name: str(c.name),
			demand: num(c.demand) ?? '–',
			capacity: num(c.capacity) ?? '–',
			unit: str(c.unit, '-'),
			status: c.ok === false ? 'Fail' : 'Pass',
			note: str(c.note, '–'),
		}));

		const totalKw = num(raw.total) ?? 0;
		const tons = num(raw.tons) ?? 0;
		const failing = checkRows.filter(r => r.status === 'Fail').length;
		return {
			metrics: [
				{ label: localize('u3.mep.hvacSum.mEngine', "Engine"), value: str(raw.engineLabel || raw.engine, '–') },
				{ label: localize('u3.mep.hvacSum.mTotal', "Total Cooling"), value: `${totalKw.toFixed(1)} kW (${tons.toFixed(1)} TR)`, tone: totalKw > 0 ? 'ok' : 'neutral' },
				{ label: localize('u3.mep.hvacSum.mDucts', "Duct Segments"), value: String(ducts.length) },
				{ label: localize('u3.mep.hvacSum.mFail', "Air-Side Fails"), value: String(failing), tone: failing ? 'fail' : 'ok' },
			],
			tables: [
				{
					id: 'stories',
					title: localize('u3.mep.hvacSum.storiesTab', "Story Cooling Loads & Airflows"),
					columns: [
						{ key: 'story', title: localize('u3.mep.hvacSum.colStory', "Story") },
						{ key: 'area', title: localize('u3.mep.hvacSum.colArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'sensible', title: localize('u3.mep.hvacSum.colSens', "Sensible [kW]"), type: 'number', align: 'right' },
						{ key: 'latent', title: localize('u3.mep.hvacSum.colLat', "Latent [kW]"), type: 'number', align: 'right' },
						{ key: 'total', title: localize('u3.mep.hvacSum.colTot', "Total [kW]"), type: 'number', align: 'right' },
						{ key: 'airflow', title: localize('u3.mep.hvacSum.colAir', "Supply [m³/s]"), type: 'number', align: 'right' },
						{ key: 'outdoorAir', title: localize('u3.mep.hvacSum.colOa', "OA [m³/s]"), type: 'number', align: 'right' },
					],
					rows: storyRows,
				},
				{
					id: 'checks',
					title: localize('u3.mep.hvacSum.checksTab', "Air-Side Checks"),
					columns: [
						{ key: 'name', title: localize('u3.mep.hvacSum.colCName', "Check") },
						{ key: 'demand', title: localize('u3.mep.hvacSum.colCDem', "Demand"), type: 'number', align: 'right' },
						{ key: 'capacity', title: localize('u3.mep.hvacSum.colCCap', "Capacity"), type: 'number', align: 'right' },
						{ key: 'unit', title: localize('u3.mep.hvacSum.colCUnit', "Unit") },
						{ key: 'status', title: localize('u3.mep.hvacSum.colCStatus', "Status"), type: 'status' },
						{ key: 'note', title: localize('u3.mep.hvacSum.colCNote', "Note") },
					],
					rows: checkRows,
				},
			],
			notes: [...asStrings(raw.notes), ...asStrings(air.notes)],
			problems: [...asStrings(raw.problems), ...asStrings(air.problems)],
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.openingsCheck',
	title: localize('u3.mep.hvacOpen.title', "HVAC Duct Openings & Beam Conflicts"),
	part: 'mep',
	icon: Codicon.circleLargeOutline,
	help: localize('u3.mep.hvacOpen.help', "Reports proposed slab/beam openings for HVAC ducts, beam crossings with no passing web opening, and stale duct openings."),
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.hvacOpen.openSec', "Open MEP HVAC")),
	run: async ctx => {
		const raw = asBag(await ctx.engineRequest('mep/hvacDuctOpenings', {
			projectRoot: ctx.project!.root.fsPath,
		}));
		const openings = asArray(raw.openings).map(asBag);
		const conflicts = asArray(raw.conflicts).map(asBag);
		const stale = asArray(raw.stale);

		const openingRows: DataPanelRow[] = openings.map(o => ({
			id: str(o.id),
			host: str(o.host),
			kind: str(o.kind, 'opening'),
			shape: str(o.shape),
			size: formatOpeningSize(o),
			service: str(o.service, '–'),
		}));

		const conflictRows: DataPanelRow[] = conflicts.map(c => ({
			duct: str(c.duct || c.id, '–'),
			beam: str(c.beam || c.host, '–'),
			note: str(c.note, asStrings(c.options).join('; ') || 'No checked beam web opening fits'),
		}));

		const staleRows: DataPanelRow[] = stale.map(entry => {
			if (typeof entry === 'string') {
				return { id: entry, note: localize('u3.mep.hvacOpen.staleDefault', "Duct moved or removed; opening no longer needed") };
			}
			const b = asBag(entry);
			return { id: str(b.id), note: str(b.note, localize('u3.mep.hvacOpen.staleDefault', "Duct moved or removed; opening no longer needed")) };
		});

		return {
			metrics: [
				{ label: localize('u3.mep.hvacOpen.mOpenings', "Proposed Openings"), value: String(openingRows.length) },
				{ label: localize('u3.mep.hvacOpen.mConflicts', "Beam Conflicts"), value: String(conflictRows.length), tone: conflictRows.length ? 'warn' : 'ok' },
				{ label: localize('u3.mep.hvacOpen.mStale', "Stale Openings"), value: String(staleRows.length), tone: staleRows.length ? 'warn' : 'ok' },
			],
			tables: [
				{
					id: 'openings',
					title: localize('u3.mep.hvacOpen.openingsTab', "Proposed Duct Openings"),
					columns: [
						{ key: 'id', title: localize('u3.mep.hvacOpen.colId', "Opening") },
						{ key: 'host', title: localize('u3.mep.hvacOpen.colHost', "Host") },
						{ key: 'kind', title: localize('u3.mep.hvacOpen.colKind', "Kind") },
						{ key: 'shape', title: localize('u3.mep.hvacOpen.colShape', "Shape") },
						{ key: 'size', title: localize('u3.mep.hvacOpen.colSize', "Size") },
						{ key: 'service', title: localize('u3.mep.hvacOpen.colService', "Service") },
					],
					rows: openingRows,
					emptyMessage: localize('u3.mep.hvacOpen.noOpenings', "No additional duct openings needed or no ducts defined yet."),
				},
				{
					id: 'conflicts',
					title: localize('u3.mep.hvacOpen.conflictsTab', "Beam Crossing Conflicts"),
					columns: [
						{ key: 'duct', title: localize('u3.mep.hvacOpen.colCDuct', "Duct") },
						{ key: 'beam', title: localize('u3.mep.hvacOpen.colCBeam', "Beam / Host") },
						{ key: 'note', title: localize('u3.mep.hvacOpen.colCNote', "Resolution Note") },
					],
					rows: conflictRows,
				},
				{
					id: 'stale',
					title: localize('u3.mep.hvacOpen.staleTab', "Stale Openings"),
					columns: [
						{ key: 'id', title: localize('u3.mep.hvacOpen.colSId', "Opening") },
						{ key: 'note', title: localize('u3.mep.hvacOpen.colSNote', "Status") },
					],
					rows: staleRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.constructions',
	title: localize('u3.mep.hvacConst.title', "Envelope Constructions & U-Values"),
	part: 'mep',
	requiresProject: false,
	icon: Codicon.layers,
	help: localize('u3.mep.hvacConst.help', "Lists built-in wall, roof and glazing thermal assemblies with U-values and solar heat gain coefficients (SHGC)."),
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.hvacConst.openSec', "Open MEP HVAC")),
	run: async ctx => {
		const raw = asBag(await ctx.engineRequest('mep/hvacConstructions', {}));
		const walls: DataPanelRow[] = asArray(raw.wall).map(asBag).map(w => ({
			key: str(w.key),
			label: str(w.label),
			u: num(w.u) ?? 0,
		}));
		const roofs: DataPanelRow[] = asArray(raw.roof).map(asBag).map(r => ({
			key: str(r.key),
			label: str(r.label),
			u: num(r.u) ?? 0,
		}));
		const glazings: DataPanelRow[] = asArray(raw.glazing).map(asBag).map(g => ({
			key: str(g.key),
			label: str(g.label),
			u: num(g.u) ?? 0,
			shgc: num(g.shgc) ?? '–',
		}));

		return {
			metrics: [
				{ label: localize('u3.mep.hvacConst.mWalls', "Walls"), value: String(walls.length) },
				{ label: localize('u3.mep.hvacConst.mRoofs', "Roofs"), value: String(roofs.length) },
				{ label: localize('u3.mep.hvacConst.mGlazing', "Glazing"), value: String(glazings.length) },
			],
			tables: [
				{
					id: 'walls',
					title: localize('u3.mep.hvacConst.wallsTab', "Wall Assemblies"),
					columns: [
						{ key: 'key', title: localize('u3.mep.hvacConst.colWKey', "Key") },
						{ key: 'label', title: localize('u3.mep.hvacConst.colWLabel', "Description") },
						{ key: 'u', title: localize('u3.mep.hvacConst.colWU', "U-Value [W/m²K]"), type: 'number', align: 'right' },
					],
					rows: walls,
				},
				{
					id: 'roofs',
					title: localize('u3.mep.hvacConst.roofsTab', "Roof Assemblies"),
					columns: [
						{ key: 'key', title: localize('u3.mep.hvacConst.colRKey', "Key") },
						{ key: 'label', title: localize('u3.mep.hvacConst.colRLabel', "Description") },
						{ key: 'u', title: localize('u3.mep.hvacConst.colRU', "U-Value [W/m²K]"), type: 'number', align: 'right' },
					],
					rows: roofs,
				},
				{
					id: 'glazing',
					title: localize('u3.mep.hvacConst.glazingTab', "Glazing Assemblies"),
					columns: [
						{ key: 'key', title: localize('u3.mep.hvacConst.colGKey', "Key") },
						{ key: 'label', title: localize('u3.mep.hvacConst.colGLabel', "Description") },
						{ key: 'u', title: localize('u3.mep.hvacConst.colGU', "U-Value [W/m²K]"), type: 'number', align: 'right' },
						{ key: 'shgc', title: localize('u3.mep.hvacConst.colGShgc', "SHGC"), type: 'number', align: 'right' },
					],
					rows: glazings,
				},
			],
		};
	},
});

registerMepPanel({
	id: 'saengine.mep.hvac.tables',
	title: localize('u3.mep.hvacTbl.title', "HVAC Weather & Ventilation Design Tables"),
	part: 'mep',
	requiresProject: false,
	icon: Codicon.table,
	help: localize('u3.mep.hvacTbl.help', "Shows code-pack outdoor cooling design conditions (2% DB/MCWB/range) and ASHRAE 62.1 / BNBC ventilation rates."),
	secondaryActions: openMepSectionAction('hvac', localize('u3.mep.hvacTbl.openSec', "Open MEP HVAC")),
	run: async ctx => {
		const raw = asBag(await ctx.engineRequest('mep/hvacTables', {}));
		const cities: DataPanelRow[] = asArray(raw.cities).map(asBag).map(c => ({
			label: str(c.label),
			db: num(c.db) ?? 0,
			wb: num(c.wb) ?? 0,
			range: num(c.range) ?? 0,
		}));
		const uses: DataPanelRow[] = asArray(raw.uses).map(asBag).map(u => ({
			label: str(u.label),
			perPerson: num(u.perPerson) ?? '–',
			perArea: num(u.perArea) ?? '–',
			density: num(u.density) ?? '–',
			source: str(u.source, '–'),
		}));

		return {
			metrics: [
				{ label: localize('u3.mep.hvacTbl.mCities', "Weather Stations"), value: String(cities.length) },
				{ label: localize('u3.mep.hvacTbl.mUses', "Ventilation Uses"), value: String(uses.length) },
			],
			tables: [
				{
					id: 'cities',
					title: localize('u3.mep.hvacTbl.citiesTab', "Cooling Design Conditions (2%)"),
					columns: [
						{ key: 'label', title: localize('u3.mep.hvacTbl.colCity', "Station") },
						{ key: 'db', title: localize('u3.mep.hvacTbl.colDb', "Dry Bulb [°C]"), type: 'number', align: 'right' },
						{ key: 'wb', title: localize('u3.mep.hvacTbl.colWb', "MCWB [°C]"), type: 'number', align: 'right' },
						{ key: 'range', title: localize('u3.mep.hvacTbl.colRange', "Daily Range [°C]"), type: 'number', align: 'right' },
					],
					rows: cities,
				},
				{
					id: 'uses',
					title: localize('u3.mep.hvacTbl.usesTab', "Outdoor Air Ventilation Rates"),
					columns: [
						{ key: 'label', title: localize('u3.mep.hvacTbl.colUse', "Occupancy Use") },
						{ key: 'perPerson', title: localize('u3.mep.hvacTbl.colRp', "Per Person [L/s]"), type: 'number', align: 'right' },
						{ key: 'perArea', title: localize('u3.mep.hvacTbl.colRa', "Per Area [L/s·m²]"), type: 'number', align: 'right' },
						{ key: 'density', title: localize('u3.mep.hvacTbl.colDens', "Occupants / 100 m²"), type: 'number', align: 'right' },
						{ key: 'source', title: localize('u3.mep.hvacTbl.colSrc', "Source") },
					],
					rows: uses,
				},
			],
		};
	},
});
