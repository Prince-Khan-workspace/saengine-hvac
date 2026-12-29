/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

/*
 * The screens of SAEngine HVAC. In its tree this file takes the place of the single app's list of
 * the same name (scripts/split/assemble.py). What every program has stays in workbench.common.main.ts.
 */

// The ribbon tools
import './contrib/saengineMep/browser/hvacRibbon.contribution.js';

// The MEP editor
import './contrib/saengineMep/browser/saengineMep.contribution.js';

// The HVAC, the energy use and the daylight and noise studies
import './contrib/saengineMep/browser/hvac.contribution.js';
import './contrib/saengineMep/browser/energyDataPanels.contribution.js';
import './contrib/saengineMep/browser/environmentDataPanels.contribution.js';

// The Model Explorer
import './contrib/saengineModel/browser/saengineModel.contribution.js';

// Whether a project is open, its units and code pack, and the Properties panel
import './contrib/saengineModel/browser/projectState.contribution.js';

// No AI assistant yet, so no chat either
import './contrib/saengineProject/browser/noAssistant.contribution.js';
