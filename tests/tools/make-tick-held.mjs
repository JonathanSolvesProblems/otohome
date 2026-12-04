// Makes Assets/GeneratedSFX/tick-held.wav from tick.wav: the same tick, then
// silence, HELD_S seconds in all. Sound.ts keeps that one track playing through
// its silence and seeks back to the start for each tick; why is written there.
//
//   node tests/tools/make-tick-held.mjs           write the file
//   node tests/tools/make-tick-held.mjs --check   exit 1 if the file is not what this would write

import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HELD_S = 20;

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const from = join(root, "Assets", "GeneratedSFX", "tick.wav");
const to = join(root, "Assets", "GeneratedSFX", "tick-held.wav");

/** The format and the samples of a PCM wave file. */
function read(path) {
  const b = readFileSync(path);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(path + " is not a wave file");
  }
  let fmt = null;
  let data = null;
  for (let at = 12; at + 8 <= b.length; ) {
    const id = b.toString("ascii", at, at + 4);
    const size = b.readUInt32LE(at + 4);
    if (id === "fmt ") fmt = b.subarray(at + 8, at + 8 + size);
    if (id === "data") data = b.subarray(at + 8, at + 8 + size);
    at += 8 + size + (size % 2);
  }
  if (fmt === null || data === null || fmt.readUInt16LE(0) !== 1) {
    throw new Error(path + " is not plain PCM");
  }
  return { fmt: fmt.subarray(0, 16), data, rate: fmt.readUInt32LE(4), frame: fmt.readUInt16LE(12) };
}

const tick = read(from);
const bytes = HELD_S * tick.rate * tick.frame;
const data = Buffer.alloc(bytes); // zeros: silence
tick.data.copy(data, 0);
const head = Buffer.alloc(44);
head.write("RIFF", 0, "ascii");
head.writeUInt32LE(36 + bytes, 4);
head.write("WAVE", 8, "ascii");
head.write("fmt ", 12, "ascii");
head.writeUInt32LE(16, 16);
tick.fmt.copy(head, 20);
head.write("data", 36, "ascii");
head.writeUInt32LE(bytes, 40);
const out = Buffer.concat([head, data]);

if (process.argv.includes("--check")) {
  const same = existsSync(to) && readFileSync(to).equals(out);
  console.log(same ? "tick-held.wav is current with tick.wav" : "OUT OF DATE  Assets/GeneratedSFX/tick-held.wav");
  process.exit(same ? 0 : 1);
}
writeFileSync(to, out);
console.log(
  "wrote Assets/GeneratedSFX/tick-held.wav: " +
    (tick.data.length / tick.frame / tick.rate).toFixed(3) + " s of tick, " + HELD_S + " s in all, " + out.length + " bytes",
);
