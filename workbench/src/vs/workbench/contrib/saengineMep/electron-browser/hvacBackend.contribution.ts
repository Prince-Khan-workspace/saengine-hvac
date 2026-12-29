/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

import { CancellationToken } from '../../../../base/common/cancellation.js';
import { CommandsRegistry } from '../../../../platform/commands/common/commands.js';
import { IFemSolverService } from '../../../../platform/saengine/common/femSolver.js';
import { resolvePython } from '../../saengineProject/electron-browser/pythonRuntime.js';
import { IMepCommandArgs, problemsOrResult, registerMepService } from '../../saengineProject/electron-browser/engineRequests.js';

registerMepService('saengine.hvac.report', 'mep/hvacReport', ['zones', 'air']);
registerMepService('saengine.hvac.proposePlant', 'mep/hvacProposePlant', ['plant']);
registerMepService('saengine.hvac.ductOpenings', 'mep/hvacDuctOpenings', ['openings']);
registerMepService('saengine.hvac.tables', 'mep/hvacTables', ['cities']);
registerMepService('saengine.hvac.constructions', 'mep/hvacConstructions', ['wall']);

CommandsRegistry.registerCommand('saengine.hvac.loads', async (accessor, args: IMepCommandArgs, token?: CancellationToken) => {
	const python = resolvePython(accessor);
	const solver = accessor.get(IFemSolverService);
	const cancel = token?.onCancellationRequested(() => {
		solver.mepService(python, 'mep/hvacCancelLoads', {}).catch(() => { /* the run ends anyway */ });
	});
	try {
		return problemsOrResult(await solver.mepService(python, 'mep/hvacLoads', { projectRoot: args.projectRoot, mepText: args.mepText }), ['zones', 'air']);
	} finally {
		cancel?.dispose();
	}
});
