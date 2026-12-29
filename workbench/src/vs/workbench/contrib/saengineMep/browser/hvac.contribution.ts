/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

import './hvacDataPanels.contribution.js';
import { Codicon } from '../../../../base/common/codicons.js';
import { localize2 } from '../../../../nls.js';
import { Action2, registerAction2 } from '../../../../platform/actions/common/actions.js';
import { ICommandService } from '../../../../platform/commands/common/commands.js';
import { ContextKeyExpr } from '../../../../platform/contextkey/common/contextkey.js';
import { ServicesAccessor } from '../../../../platform/instantiation/common/instantiation.js';
import { registeredMepDisciplines } from './mepDisciplines.js';
import { activeMepEditor, registerMepEditorCommand } from './mepEditorCommands.js';
import { registerOfficeTools } from '../../saengineOffice/browser/officeTools.contribution.js';

registeredMepDisciplines.add('hvac');

registerMepEditorCommand('saengine.mep.editor.proposePlant', localize2('mep.rib.proposePlantTitle', "Propose HVAC Plant"), Codicon.wand, e => e.proposePlant());
registerMepEditorCommand('saengine.mep.editor.calculateLoads', localize2('mep.rib.calcLoadsTitle', "Calculate HVAC Loads"), Codicon.play, e => e.calculateLoads());

registerAction2(class extends Action2 {
	constructor() {
		super({
			id: 'saengine.mep.editor.cancelHvacLoads',
			title: localize2('mep.rib.cancelHvacLoadsTitle', "Cancel HVAC Load Run"),
			category: localize2('saengine.category', "SAEngine"),
			icon: Codicon.debugStop,
			f1: true,
			precondition: ContextKeyExpr.has('saengineProjectOpen'),
		});
	}

	override async run(accessor: ServicesAccessor): Promise<void> {
		const commandService = accessor.get(ICommandService);
		const editor = await activeMepEditor(accessor);
		editor?.cancelLoads();
		try {
			await commandService.executeCommand('saengine.engine.request', 'mep/hvacCancelLoads', {});
		} catch {
			// Backend may not be running in browser-only sessions.
		}
	}
});

registerOfficeTools('site');
