/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

import { Codicon } from '../../../../base/common/codicons.js';
import { localize } from '../../../../nls.js';
import { DataPanelRow } from '../../saengineProject/browser/engineDataPanelRegistry.js';
import { asArray, asBag, asStrings, num, registerPanelCommand, str } from '../../saengineProject/browser/dataPanelTools.js';

registerPanelCommand({
	id: 'saengine.studies.annualEnergy',
	title: localize('u3.studies.energy.title', "Annual Energy Simulation (EUI)"),
	part: 'mep',
	icon: Codicon.pulse,
	autoRun: false,
	runLabel: localize('u3.studies.energy.run', "Run Annual Simulation"),
	help: localize('u3.studies.energy.help', "Runs an 8760-hour EnergyPlus annual energy simulation with a user-supplied EPW weather file and reports annual end uses, EUI [kWh/m²·yr] and unmet hours."),
	fields: [
		{
			key: 'epw',
			label: localize('u3.studies.energy.epw', "EPW Weather File"),
			type: 'file',
			defaultValue: '',
			placeholder: localize('u3.studies.energy.epwPlaceholder', "Select an .epw weather file"),
			filters: [{ name: 'EnergyPlus Weather', extensions: ['epw'] }],
		},
		{
			key: 'zoning',
			label: localize('u3.studies.energy.zoning', "Thermal Zoning"),
			type: 'select',
			defaultValue: 'story',
			options: [
				{ value: 'story', label: localize('u3.studies.energy.zoningStory', "Per Story (faster annual run)") },
				{ value: 'room', label: localize('u3.studies.energy.zoningRoom', "Per Room (detailed)") },
			],
		},
	],
	secondaryActions: [{
		id: 'openHvac',
		label: localize('u3.studies.openHvac', "Open MEP HVAC"),
		icon: Codicon.dashboard,
		run: ctx => void ctx.commandService.executeCommand('saengine.ribbon.openSection.mep.hvac'),
	}],
	run: async (ctx, values) => {
		const raw = asBag(await ctx.engineRequest('mep/hvacLoadsDetailed', {
			projectRoot: ctx.project!.root.fsPath,
			zoning: String(values.zoning || 'story'),
			useEnergyPlus: true,
			annual: true,
			epw: String(values.epw || '').trim() || undefined,
		}));
		const annual = asBag(raw.annual);
		const unmet = asBag(annual.unmetHours);
		const hasAnnual = Object.keys(annual).length > 0;
		const endUseRows: DataPanelRow[] = hasAnnual ? [
			{ metric: localize('u3.studies.energy.cooling', "Cooling Energy"), value: num(annual.coolingKwh) ?? 0, unit: 'kWh', note: `COP ${str(annual.coolingCop, '–')}` },
			{ metric: localize('u3.studies.energy.heating', "Heating Energy"), value: num(annual.heatingKwh) ?? 0, unit: 'kWh', note: `COP ${str(annual.heatingCop, '–')}` },
			{ metric: localize('u3.studies.energy.lighting', "Interior Lighting"), value: num(annual.lightingKwh) ?? 0, unit: 'kWh', note: str(annual.copNote) },
			{ metric: localize('u3.studies.energy.equipment', "Equipment"), value: num(annual.equipmentKwh) ?? 0, unit: 'kWh', note: '' },
			{ metric: localize('u3.studies.energy.fansPumps', "Fans & Pumps"), value: num(annual.fansPumpsKwh) ?? 0, unit: 'kWh', note: '' },
			{ metric: localize('u3.studies.energy.totalKwh', "Total Annual Energy"), value: num(annual.totalKwh) ?? 0, unit: 'kWh', note: `System: ${str(annual.system)}` },
			{ metric: localize('u3.studies.energy.floorArea', "Conditioned Floor Area"), value: num(annual.floorAreaM2) ?? 0, unit: 'm²', note: '' },
			{ metric: localize('u3.studies.energy.eui', "Energy Use Intensity (EUI)"), value: num(annual.euiKwhM2Yr) ?? '–', unit: 'kWh/m²·yr', note: '' },
			{ metric: localize('u3.studies.energy.unmetHeat', "Unmet Heating Hours"), value: num(unmet.heating) ?? 0, unit: 'h', note: '' },
			{ metric: localize('u3.studies.energy.unmetCool', "Unmet Cooling Hours"), value: num(unmet.cooling) ?? 0, unit: 'h', note: '' },
		] : [];
		const storyRows: DataPanelRow[] = asArray(raw.stories).map(asBag).map(s => ({
			story: str(s.story),
			area: num(s.area) ?? 0,
			total: num(s.total) ?? 0,
			heating: num(s.heating) ?? 0,
		}));
		const euiVal = num(annual.euiKwhM2Yr);
		const totalKwhVal = num(annual.totalKwh);
		const unmetTotalVal = num(unmet.total);
		return {
			metrics: [
				{ label: localize('u3.studies.energy.mEui', "EUI"), value: euiVal !== undefined ? `${euiVal} kWh/m²·yr` : '–', tone: hasAnnual ? 'ok' : 'warn' },
				{ label: localize('u3.studies.energy.mTotal', "Annual Total"), value: totalKwhVal !== undefined ? `${totalKwhVal} kWh` : '–' },
				{ label: localize('u3.studies.energy.mUnmet', "Unmet Hours"), value: unmetTotalVal !== undefined ? `${unmetTotalVal} h` : '–', tone: (unmetTotalVal ?? 0) > 300 ? 'warn' : 'ok' },
				{ label: localize('u3.studies.energy.mEngine', "Engine"), value: str(raw.engineLabel || raw.engine, '–') },
			],
			tables: [
				{
					id: 'endUses',
					title: localize('u3.studies.energy.endUsesTab', "Annual End Uses & EUI"),
					columns: [
						{ key: 'metric', title: localize('u3.studies.energy.colMetric', "End Use / Metric") },
						{ key: 'value', title: localize('u3.studies.energy.colValue', "Value"), type: 'number', align: 'right' },
						{ key: 'unit', title: localize('u3.studies.energy.colUnit', "Unit") },
						{ key: 'note', title: localize('u3.studies.energy.colNote', "Note") },
					],
					rows: endUseRows,
					emptyMessage: localize('u3.studies.energy.noAnnual', "No annual results returned. Select a valid .epw weather file and ensure EnergyPlus is installed."),
				},
				{
					id: 'stories',
					title: localize('u3.studies.energy.storiesTab', "Design-Day Story Loads"),
					columns: [
						{ key: 'story', title: localize('u3.studies.energy.colStory', "Story") },
						{ key: 'area', title: localize('u3.studies.energy.colArea', "Area [m²]"), type: 'number', align: 'right' },
						{ key: 'total', title: localize('u3.studies.energy.colCooling', "Cooling [kW]"), type: 'number', align: 'right' },
						{ key: 'heating', title: localize('u3.studies.energy.colHeating', "Heating [kW]"), type: 'number', align: 'right' },
					],
					rows: storyRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});

registerPanelCommand({
	id: 'saengine.studies.envelopeCompliance',
	title: localize('u3.studies.env.title', "Building Envelope Compliance"),
	part: 'mep',
	icon: Codicon.pass,
	autoRun: true,
	help: localize('u3.studies.env.help', "Checks exterior wall, roof and glazing U-values, window-to-wall ratio (WWR) and glazing SHGC against active code pack and ASHRAE 90.1 / ECBC limits."),
	secondaryActions: [{
		id: 'openHvac',
		label: localize('u3.studies.env.openHvac', "Open MEP HVAC"),
		icon: Codicon.dashboard,
		run: ctx => void ctx.commandService.executeCommand('saengine.ribbon.openSection.mep.hvac'),
	}],
	run: async ctx => {
		const raw = asBag(await ctx.engineRequest('mep/hvacLoadsDetailed', {
			projectRoot: ctx.project!.root.fsPath,
			zoning: 'room',
			useEnergyPlus: false,
			annual: false,
		}));
		const ec = asBag(raw.envelopeCompliance);
		const env = asBag(raw.envelope);
		const checks = asArray(ec.checks).map(asBag);
		const checkRows: DataPanelRow[] = checks.map(c => ({
			label: str(c.label),
			actual: num(c.actual) ?? '–',
			limit: num(c.limit) ?? '–',
			unit: str(c.unit, '-'),
			status: c.passed ? 'Pass' : 'Fail',
			reference: str(c.reference),
		}));
		const facadeRows: DataPanelRow[] = Object.entries(asBag(ec.byFacade)).map(([facade, entry]) => {
			const f = asBag(entry);
			const wwr = num(f.wwr) ?? 0;
			return {
				facade,
				wallArea: num(f.wallArea) ?? 0,
				windowArea: num(f.windowArea) ?? 0,
				wwrPct: Number((wwr * 100).toFixed(1)),
			};
		});
		const constructionRows: DataPanelRow[] = Object.keys(env).length ? [
			{ item: localize('u3.studies.env.wall', "Wall Construction"), description: str(env.wall), value: num(env.uWall) ?? '–', unit: 'W/m²K' },
			{ item: localize('u3.studies.env.roof', "Roof Construction"), description: str(env.roof), value: num(env.uRoof) ?? '–', unit: 'W/m²K' },
			{ item: localize('u3.studies.env.glazing', "Glazing Construction"), description: str(env.glazing), value: num(env.uGlazing) ?? '–', unit: 'W/m²K' },
			{ item: localize('u3.studies.env.shgc', "Glazing SHGC"), description: str(env.glazing), value: num(env.shgc) ?? '–', unit: '-' },
			{ item: localize('u3.studies.env.shading', "Shading"), description: str(env.shading, '–'), value: str(env.shading, '–'), unit: '' },
		] : [];
		const wwrPct = `${((num(ec.wwr) ?? 0) * 100).toFixed(1)}%`;
		const passed = Boolean(ec.passed);
		return {
			metrics: [
				{
					label: localize('u3.studies.env.mStatus', "Compliance"),
					value: checks.length ? (passed ? localize('u3.studies.env.pass', "Pass") : localize('u3.studies.env.fail', "Fail")) : '–',
					tone: checks.length ? (passed ? 'ok' : 'fail') : 'neutral',
				},
				{ label: localize('u3.studies.env.mWwr', "Overall WWR"), value: wwrPct },
				{ label: localize('u3.studies.env.mWallArea', "Wall Area"), value: `${num(ec.wallArea) ?? 0} m²` },
				{ label: localize('u3.studies.env.mWinArea', "Window Area"), value: `${num(ec.windowArea) ?? 0} m²` },
			],
			tables: [
				{
					id: 'checks',
					title: localize('u3.studies.env.checksTab', "Envelope Code Checks"),
					columns: [
						{ key: 'label', title: localize('u3.studies.env.colCheck', "Parameter") },
						{ key: 'actual', title: localize('u3.studies.env.colActual', "Actual"), type: 'number', align: 'right' },
						{ key: 'limit', title: localize('u3.studies.env.colLimit', "Limit"), type: 'number', align: 'right' },
						{ key: 'unit', title: localize('u3.studies.env.colUnit', "Unit") },
						{ key: 'status', title: localize('u3.studies.env.colStatus', "Status"), type: 'status' },
						{ key: 'reference', title: localize('u3.studies.env.colRef', "Reference") },
					],
					rows: checkRows,
				},
				{
					id: 'facades',
					title: localize('u3.studies.env.facadesTab', "Facade Breakdown"),
					columns: [
						{ key: 'facade', title: localize('u3.studies.env.colFacade', "Facade") },
						{ key: 'wallArea', title: localize('u3.studies.env.colWallArea', "Wall Area [m²]"), type: 'number', align: 'right' },
						{ key: 'windowArea', title: localize('u3.studies.env.colWinArea', "Window Area [m²]"), type: 'number', align: 'right' },
						{ key: 'wwrPct', title: localize('u3.studies.env.colWwr', "WWR [%]"), type: 'number', align: 'right' },
					],
					rows: facadeRows,
				},
				{
					id: 'constructions',
					title: localize('u3.studies.env.constructionsTab', "Constructions"),
					columns: [
						{ key: 'item', title: localize('u3.studies.env.colItem', "Element") },
						{ key: 'description', title: localize('u3.studies.env.colDesc', "Assembly") },
						{ key: 'value', title: localize('u3.studies.env.colUVal', "Value"), type: 'number', align: 'right' },
						{ key: 'unit', title: localize('u3.studies.env.colCUnit', "Unit") },
					],
					rows: constructionRows,
				},
			],
			notes: asStrings(raw.notes),
			problems: asStrings(raw.problems),
		};
	},
});
