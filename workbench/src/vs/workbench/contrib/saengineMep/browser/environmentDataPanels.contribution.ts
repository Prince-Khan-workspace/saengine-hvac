/*---------------------------------------------------------------------------------------------
 *  Copyright (c) SAEngine contributors. All rights reserved.
 *  Licensed under the AGPL-3.0-only license. See LICENSE in the repository root for license information.
 *--------------------------------------------------------------------------------------------*/

import { localize } from '../../../../nls.js';
import { registerU6ePanels } from '../../saengineRibbon/browser/u6ePanels.js';

registerU6ePanels([
	{ id: 'studies.daylightSolar', method: 'studies/daylightSolar', part: 'studies', title: localize('u6e.studies.daylightSolar', "Daylight & Solar Study") },
	{ id: 'studies.noiseStudy', method: 'studies/noiseStudy', part: 'studies', title: localize('u6e.studies.noiseStudy', "Noise Study") },
]);
