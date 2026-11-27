// The guideline targets, tolerances, hold times and hold-rule settings, exactly as
// devpost/epley-targets.json holds them. That file is the authority and is not edited
// here; tests/unit/holdrule.test.mjs fails if these constants drift from it.
//
// Bed frame: +x is the person's right while sitting at the start, +y is up, and +z points toward the foot of the bed (the way the person faces while sitting at the start), so lying back moves the head toward -z. This axis set is left-handed: a direction (x, y, z) here is (x, y, -z) in a Lens Studio world whose forward is -Z.
//
// azimuth_deg is the rotation of the face direction in the horizontal plane from +z toward +x (right positive, -180 to 180); elevation_deg is the angle of the face direction above the horizontal (negative below).
//
// Per step, check says what is compared with tolerance_deg: direction = the angle between the face direction and face_dir; elevation = the absolute difference between the face direction's elevation and elevation_deg (azimuth ignored). crown_dir is where the top of the head points in the guideline pose. The hold rule does not use it: it is there so the glasses can tell lying from sitting (clinical-spec.md 4.5), which the preview cannot.

import type { Params, StepRow } from "./HoldRule";

export const HOLD_RULE: Params = {
  hysteresis_deg: 3,
  still_deg_s: 10,
  still_window_s: 0.5,
};

export const RIGHT_STEPS: StepRow[] = [
  {
    step: 1,
    name: "Sit, head turned 45 deg right",
    face_dir: [0.7071, 0, 0.7071],
    crown_dir: [0, 1, 0],
    azimuth_deg: 45,
    elevation_deg: 0,
    tolerance_deg: 15,
    check: "direction",
    hold_s: 5,
    sources: [
      "AAO-HNS 2017 Table 10 step 1",
      "Radtke 2004 patient sheet (reprint)",
      "Callejas Pastor 2023 (guided error 8.2 deg)",
      "hold: Lens settle time, no published hold",
    ],
  },
  {
    step: 2,
    name: "Lie back, right ear down, neck extended 20 deg",
    face_dir: [0.7071, 0.6645, -0.2418],
    crown_dir: [0, -0.342, -0.9397],
    azimuth_deg: 108.9,
    elevation_deg: 41.6,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 KAS 1a and Table 10 step 2 (20 deg, 20-30 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 26.1 deg)",
    ],
  },
  {
    step: 3,
    name: "Head turned 90 deg to the left",
    face_dir: [-0.7071, 0.6645, -0.2418],
    crown_dir: [0, -0.342, -0.9397],
    azimuth_deg: -108.9,
    elevation_deg: 41.6,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 3 (about 20 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 31.0 deg)",
    ],
  },
  {
    step: 4,
    name: "Roll onto left side, nose 45 deg down",
    face_dir: [-0.7071, -0.7071, 0],
    crown_dir: [0, 0, -1],
    azimuth_deg: -90,
    elevation_deg: -45,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 4 (20-30 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 18.9 deg)",
    ],
  },
  {
    step: 5,
    name: "Sit up",
    face_dir: [0, 0, 1],
    crown_dir: [0, 1, 0],
    azimuth_deg: 0,
    elevation_deg: 0,
    tolerance_deg: 30,
    check: "elevation",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 5",
      "AAO-HNS 2017 KAS 1a (let nystagmus on sitting up resolve)",
      "hold: Lens choice, no published hold",
    ],
  },
];

export const LEFT_STEPS: StepRow[] = [
  {
    step: 1,
    name: "Sit, head turned 45 deg left",
    face_dir: [-0.7071, 0, 0.7071],
    crown_dir: [0, 1, 0],
    azimuth_deg: -45,
    elevation_deg: 0,
    tolerance_deg: 15,
    check: "direction",
    hold_s: 5,
    sources: [
      "AAO-HNS 2017 Table 10 step 1",
      "Radtke 2004 patient sheet (reprint)",
      "Callejas Pastor 2023 (guided error 8.2 deg)",
      "hold: Lens settle time, no published hold",
    ],
  },
  {
    step: 2,
    name: "Lie back, left ear down, neck extended 20 deg",
    face_dir: [-0.7071, 0.6645, -0.2418],
    crown_dir: [0, -0.342, -0.9397],
    azimuth_deg: -108.9,
    elevation_deg: 41.6,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 KAS 1a and Table 10 step 2 (20 deg, 20-30 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 26.1 deg)",
    ],
  },
  {
    step: 3,
    name: "Head turned 90 deg to the right",
    face_dir: [0.7071, 0.6645, -0.2418],
    crown_dir: [0, -0.342, -0.9397],
    azimuth_deg: 108.9,
    elevation_deg: 41.6,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 3 (about 20 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 31.0 deg)",
    ],
  },
  {
    step: 4,
    name: "Roll onto right side, nose 45 deg down",
    face_dir: [0.7071, -0.7071, 0],
    crown_dir: [0, 0, -1],
    azimuth_deg: 90,
    elevation_deg: -45,
    tolerance_deg: 20,
    check: "direction",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 4 (20-30 s)",
      "Radtke 2004 patient sheet, reprint (30 s)",
      "Callejas Pastor 2023 (target range 18.9 deg)",
    ],
  },
  {
    step: 5,
    name: "Sit up",
    face_dir: [0, 0, 1],
    crown_dir: [0, 1, 0],
    azimuth_deg: 0,
    elevation_deg: 0,
    tolerance_deg: 30,
    check: "elevation",
    hold_s: 30,
    sources: [
      "AAO-HNS 2017 Table 10 step 5",
      "AAO-HNS 2017 KAS 1a (let nystagmus on sitting up resolve)",
      "hold: Lens choice, no published hold",
    ],
  },
];

export function stepRowsForSide(side: string): StepRow[] {
  return side === "left" ? LEFT_STEPS : RIGHT_STEPS;
}
