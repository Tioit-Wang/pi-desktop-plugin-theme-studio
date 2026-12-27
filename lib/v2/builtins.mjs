import { creamPuppy } from './cream-puppy.mjs';
import { creeper } from './creeper.mjs';
import { enderDragon } from './ender-dragon.mjs';
import { grassland } from './grassland.mjs';
import { heritage } from './heritage.mjs';
import { market } from './market.mjs';
import { mossblock } from './mossblock.mjs';
import { tidal } from './tidal.mjs';

// The studio library, audit and standalone export checks use the same designs.
export const builtins = [creeper, enderDragon, market, grassland, creamPuppy, ...heritage, mossblock, tidal];

// Old projects remain addressable by ID. Never hide user projects with the same slug.
const retired = new Set(['contrast', 'mint-dark', 'business-blue', 'china-red']);
export const isRetired = theme => theme.builtin === true && retired.has(theme.id);
