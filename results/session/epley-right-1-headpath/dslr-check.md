# DSLR check of the recorded session (epley-right-1)

Checked 4 December 2026 against the DSLR video of the same session (`broll/dslr/session-epley-right-1.MOV`, not in the repo).

## Sync

The coach's spoken cues are in the DSLR's sound. Cross-correlating each cue's recording with it puts the cue schedule's start at DSLR 117.06 s; eight cues agree within 0.1 s (nod, still, p1 to p5, done). Session time 0 of this report (phyphox time 2.45 s) is therefore DSLR 119.5 s.

## What the camera shows at each hold

| Report hold | Session time (s) | DSLR | What I was doing |
|---|---|---|---|
| calibration | 0 to 9 | 1:59 to 2:08 | Sitting on the couch, feet on the floor, facing the camera |
| step 1 | 30.8 to 48.9 | 2:30 to 2:48 | Sitting on the floor in front of the couch, facing the camera, head turned to my right |
| (p2 cue) | 60 to 65 | 2:57 to 3:05 | Standing up, moving the pillow to the other end of the couch |
| step 2 | 74.0 to 101.6 | 3:13 to 3:41 | Lying along the couch, head on the pillow at the camera's right |
| step 3 | 105.3 to 139.5 | 3:45 to 4:19 | Lying, head turned toward the camera (my left) |
| step 4 | 150.0 to 177.7 | 4:29 to 4:57 | Rolled toward the camera, face down into the pillow |
| step 5 | 185.4 to 214.4 | 5:05 to 5:34 | Sitting on the floor again, facing the camera |

## What this means for the numbers

- **The Lens measure (b) of this recording is not valid for steps 2 to 4.** It measures each hold from the calibration pose, taken as "sitting at the head of the bed, facing its foot". I calibrated facing the camera, then lay along the couch, whose foot is about 90 degrees to my right of that direction. Re-scored with the couch at 75, 90 and 105 degrees, step 4 comes out at 20.7, 11.0 and 4.1 degrees from its target, and step 3 at 42.9, 31.9 and 22.0. The camera's angle to the couch is not known well enough to choose between them. So the 65.5 degrees at step 4 in the analysis report, and the head-aware timer's 0 seconds counted there, describe the wrong reference direction, not my head.
- **The published measure (a) stands for steps 2 to 4.** It is the rotation between consecutive holds, which does not depend on the calibration direction: 27.8, 16.0 and 13.0 degrees from the paper's targets. Step 1's 71.8 degrees includes my move from the couch to the floor and is not comparable.
- On camera, steps 3 and 4 look done as intended (face toward my left, then down toward the floor).
- No claim about where my head pointed in this session goes into the video, the README or the Devpost page. The C10 LEAF scenarios, generated from this recording's replay, inherit the wrong reference direction, so they are removed. The recording and its analysis (report, head path, replay) are kept out of the repo; this page is what remains of the session here.

## For a repeat

Calibrate in the start pose itself: sitting at the head end of the bed, legs along it, looking toward its foot. Do every position on the bed, with the pillow placed before the start.
