import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const VL = require('./docs/levels.js');

assert.equal(VL.LEVELS.length, 30, 'Expected exactly 30 levels');

const seenIds = new Set();
for (const lvl of VL.LEVELS) {
  assert.ok(!seenIds.has(lvl.id), `Duplicate level id ${lvl.id}`);
  seenIds.add(lvl.id);

  assert.equal(lvl.tiles.length, lvl.cols * lvl.rows, `Level ${lvl.id}: invalid tile count`);
  assert.ok(lvl.cols >= 4 && lvl.cols <= 6, `Level ${lvl.id}: unexpected cols ${lvl.cols}`);
  assert.ok(lvl.rows >= 4 && lvl.rows <= 6, `Level ${lvl.id}: unexpected rows ${lvl.rows}`);

  const sources = lvl.tiles.filter((t) => t.type === 'source').length;
  const leds = lvl.tiles.filter((t) => t.type === 'led').length;
  assert.ok(sources >= 1, `Level ${lvl.id}: must have at least 1 power source`);
  assert.ok(leds >= 1, `Level ${lvl.id}: must have at least 1 LED`);

  const solRots = lvl.tiles.map((t) => t.solRot);
  const solRes = VL.evaluateCircuit(lvl.cols, lvl.rows, lvl.tiles, solRots);
  assert.equal(solRes.solved, true, `Level ${lvl.id}: solution does not power all LEDs (${solRes.litLeds}/${solRes.totalLeds})`);

  const initRots = lvl.tiles.map((t) => t.initRot);
  const initRes = VL.evaluateCircuit(lvl.cols, lvl.rows, lvl.tiles, initRots);
  assert.equal(initRes.solved, false, `Level ${lvl.id}: initial state is already solved!`);

  let expectedPar = 0;
  for (const t of lvl.tiles) {
    if (!t.locked) {
      expectedPar += VL.clicksToSolution(t.initRot, t.solRot, t.baseMask);
    }
  }
  assert.equal(lvl.par, expectedPar, `Level ${lvl.id}: par mismatch (got ${lvl.par}, expected ${expectedPar})`);
  assert.ok(lvl.par >= 2, `Level ${lvl.id}: par too low (${lvl.par})`);

  const hintIdx = VL.findHintIndex(lvl.tiles, initRots);
  assert.ok(hintIdx >= 0 && !lvl.tiles[hintIdx].locked, `Level ${lvl.id}: findHintIndex failed`);

  // Simulate stepping hints to confirm convergence to a solved state
  const simRots = initRots.slice();
  let steps = 0;
  while (steps <= lvl.par) {
    const h = VL.findHintIndex(lvl.tiles, simRots);
    if (h === -1) break;
    simRots[h] = (simRots[h] + 1) % 4;
    steps += 1;
  }
  assert.equal(steps, lvl.par, `Level ${lvl.id}: hint simulation steps ${steps} !== par ${lvl.par}`);
  const simRes = VL.evaluateCircuit(lvl.cols, lvl.rows, lvl.tiles, simRots);
  assert.equal(simRes.solved, true, `Level ${lvl.id}: hint simulation did not solve level`);

  const lockedCount = lvl.tiles.filter((t) => t.type !== 'empty' && t.locked).length;
  console.log(
    `L${String(lvl.id).padStart(2, '0')} [T${lvl.tier}] ${lvl.cols}x${lvl.rows} ` +
    `src=${sources} led=${leds} locked=${lockedCount} par=${lvl.par} ` +
    `init=${initRes.litLeds}/${initRes.totalLeds} OK`
  );
}

console.log(`\nPASS: ${VL.LEVELS.length}/${VL.LEVELS.length} levels mathematically verified.`);
