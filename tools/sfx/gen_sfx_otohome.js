// Otohome's two sounds, to devpost/visual-spec.md section 11.
//
//   tick  one short, soft, dry click, like a pebble set down on stone. About
//         40 ms, no pitch change from tick to tick, so one file is played again
//         and again and the level is set on the AudioComponent, not here.
//   chime two low, soft mallet notes rising, about 600 ms, once when a hold is done.
//
// Both are normalised to peak here and played quietly in the Lens, so the file
// carries no hidden headroom and the level is one number in Sound.ts.

const fs = require("node:fs");
const path = require("node:path");

// The synthesis engine is the build-sfx skill's tools folder; point BUILD_SFX_TOOLS at it.
const ENGINE = process.env.BUILD_SFX_TOOLS;
if (!ENGINE) {
  console.error("Set BUILD_SFX_TOOLS to the build-sfx skill's tools folder.");
  process.exit(2);
}
const audio = require(ENGINE);

const PROJECT_ASSETS_SFX = path.resolve(__dirname, "..", "..", "Assets", "GeneratedSFX");
fs.mkdirSync(PROJECT_ASSETS_SFX, { recursive: true });

const SR = audio.SAMPLE_RATE;

/** Cut a mono or stereo buffer to seconds, with a short fade so the tail cannot click. */
function trim(buf, seconds, fadeS) {
  const n = Math.floor(seconds * SR);
  if (buf.left && buf.right) {
    const l = buf.left.slice(0, n);
    const r = buf.right.slice(0, n);
    audio.fadeOut(l, fadeS);
    audio.fadeOut(r, fadeS);
    return { left: l, right: r };
  }
  const m = buf.slice(0, n);
  audio.fadeOut(m, fadeS);
  return m;
}

/** A pebble set down on stone: a dry click with a short, high, tonal body. */
function tick() {
  const b = audio.transient_designer.designImpact({
    attack: {
      kind: "click",
      durationMs: 5,
      freqStart: 3400,
      freqEnd: 1300,
      lpHz: 7000,
      hpHz: 450,
      gain: 0.6,
    },
    // Stone, not wood: a high body that stops almost at once, so nothing rings.
    body: { kind: "tonal", freq: 1650, partials: 3, decay: 0.028, hpHz: 350, lpHz: 6500, gain: 0.5 },
    totalDuration: 0.042,
  });
  return trim(audio.mix_bus.applyFx(b, { hpf: 280, gain: 1.0 }), 0.04, 0.006);
}

/** Two low mallet notes rising a fifth, in a small room. */
function chime() {
  const a = audio.synth_voices.marimba(55, 0.5, 80, 120); // G3
  const c = audio.synth_voices.marimba(62, 0.5, 72, 120); // D4
  const mono = new Float32Array(Math.floor(0.68 * SR));
  audio.addInto(mono, a, 0, 0.85);
  audio.addInto(mono, c, Math.floor(0.19 * SR), 0.8);
  audio.removeDC(mono);
  const wet = audio.mix_bus.applyFx(mono, {
    hpf: 70,
    lpf: 3200,
    reverb: { duration: 0.5, roomSize: 0.3, hfDamping: 0.7, wet: 0.22 },
    gain: 0.9,
  });
  return trim(wet, 0.6, 0.08);
}

for (const [name, render] of [["tick", tick], ["chime", chime]]) {
  const out = render();
  audio.mix_bus.masterChain(out, { normalize: "peak" });
  const file = path.join(PROJECT_ASSETS_SFX, name + ".wav");
  audio.WavBuilder.write(out, file);
  const frames = out.left ? out.left.length : out.length;
  console.log(
    name + ".wav  " + (frames / SR).toFixed(3) + " s  " + (out.left ? "stereo" : "mono"),
  );
}
