// Writes Assets/Scripts/Leaf/OtohomeControlSet.ts from devpost/control-set.json,
// so the keyframes and the expected outcomes in the LEAF tests are the file's own
// numbers rather than numbers typed again by hand.
import fs from 'fs';

const cs = JSON.parse(fs.readFileSync('devpost/control-set.json', 'utf8'));
const wanted = ['C1', 'C2'];

function num(n) {
  return Number.isInteger(n) ? n.toFixed(1) : String(n);
}

const parts = [];
parts.push(`// Generated from devpost/control-set.json (${cs.version}) by
// tests/tools/gen-controlset.mjs. Do not edit by hand: the keyframes and the
// expected outcomes below are copied straight out of that file, which is the
// authority and is not changed by the Lens. Re-run the generator after any
// change to the control set.

export interface StepRange {
  step: number;
  lo: number;
  hi: number;
}

export interface ScenarioExpectation {
  id: string;
  title: string;
  side: string;
  /** [seconds, azimuth, elevation] in the bed frame. */
  keyframes: number[][];
  /** Steps the head-aware rule is expected to complete. */
  completes: number[];
  /** Steps it is expected not to complete. */
  doesNotComplete: number[];
  completeAtS: StepRange[];
  /** The step timer must still be zero at this time. */
  timerZeroUntilS: StepRange[];
  /** Seconds held still but outside the tolerance. */
  stillOffTargetS: StepRange[];
  /** Expected number of drifts mid-hold, by step. */
  drifts: StepRange[];
  sessionComplete: boolean;
}
`);

for (const id of wanted) {
  const sc = cs.scenarios.find((s) => s.id === id);
  if (!sc) throw new Error('no scenario ' + id);
  const ha = sc.expect.head_aware;
  const completes = Object.keys(ha.completes || {}).filter((k) => ha.completes[k]).map(Number);
  const notCompletes = Object.keys(ha.completes || {}).filter((k) => !ha.completes[k]).map(Number);

  const ranges = (obj, pair) => {
    const out = [];
    for (const k of Object.keys(obj || {})) {
      const v = obj[k];
      if (pair) out.push(`    {step: ${k}, lo: ${num(v[0])}, hi: ${num(v[1])}},`);
      else out.push(`    {step: ${k}, lo: ${num(v)}, hi: ${num(v)}},`);
    }
    return out.join('\n');
  };

  const driftRows = Object.keys(ha.drifts || {})
    .map((k) => `    {step: ${k}, lo: ${num(ha.drifts[k])}, hi: ${num(ha.drifts[k])}},`)
    .join('\n');

  const kf = sc.keyframes.map((k) => `    [${num(k[0])}, ${num(k[1])}, ${num(k[2])}],`).join('\n');

  parts.push(`
export const ${id}: ScenarioExpectation = {
  id: ${JSON.stringify(sc.id)},
  title: ${JSON.stringify(sc.title)},
  side: ${JSON.stringify(sc.side)},
  keyframes: [
${kf}
  ],
  completes: [${completes.join(', ')}],
  doesNotComplete: [${notCompletes.join(', ')}],
  completeAtS: [
${ranges(ha.complete_at_s, true)}
  ],
  timerZeroUntilS: [
${ranges(ha.timer_zero_until_s, false)}
  ],
  stillOffTargetS: [
${ranges(ha.still_off_target_s, true)}
  ],
  drifts: [
${driftRows}
  ],
  sessionComplete: ${ha.session_complete === true},
};
`);
}

fs.mkdirSync('Assets/Scripts/Leaf', {recursive: true});
fs.writeFileSync('Assets/Scripts/Leaf/OtohomeControlSet.ts', parts.join('\n'), 'utf8');
console.log('wrote Assets/Scripts/Leaf/OtohomeControlSet.ts');
for (const id of wanted) {
  const sc = cs.scenarios.find((s) => s.id === id);
  console.log(
    id,
    sc.keyframes.length + ' keyframes,',
    'last t=' + sc.keyframes[sc.keyframes.length - 1][0] + 's',
  );
}
