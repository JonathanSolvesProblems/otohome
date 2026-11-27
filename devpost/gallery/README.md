# Gallery

Upload in this order. Each caption goes in the project page's caption field under its image.

## 02-the-miss.png

Head-rotation error at each Epley position, degrees, mean of healthy adults aged 60 or over. Alone: after instruction, no feedback. Guided: real-time spoken guidance from a head-worn sensor. Dashed: the range drawn from specialists' own errors. Source: Callejas Pastor et al., Sci Rep 2023.

## 03-where-to-look.png

Where the face points at each Epley position for a right ear, as azimuth (left and right) and elevation (up and down) from sitting and looking along the bed. Dotted: each position's tolerance. Position 5, sitting up, checks only that the head is level. Targets derived from the 2017 AAO-HNS guideline in clinical-spec.md.

## 04-the-ring.png

The mark is the ring used to test eyesight, its gap toward the ear being treated. One grain settles in it for each second the hold counts, only while the face is on it and the head is still. Grains never move and never leave.

## 05-the-count-waits.png

A planted head path at position 3: on the ring for 15 s, 30 degrees off for 5 s, back on. Otohome's count stops while the face is off and finishes after 30 s on the ring. A plain timer finishes at 30 s whatever the head did. Run through the reference hold rule (tools/holdrule).

## 06-short-never-starts.png

A planted head path at position 4, rolled 25 degrees short of the target (the published average miss done alone is 24.8 degrees short) and held still for 60 s, then corrected. Otohome counts nothing until the correction. A plain timer accepts the wrong position at 30 s.

## 07-broken-rules-caught.png

Each row is a deliberately broken version of the hold rule; a filled dot is a planted head path whose expected decision it gets wrong. The rule as written passes every one. The expected decisions were committed before any Lens code.

## 09-timer-passes-wrong-holds.png

The 10 planted head paths of the control set (committed before any Lens code), each replayed through the Lens twice in the Lens Studio preview with LEAF: once with Otohome's hold rule, once as a plain timer that counts from the moment a step appears. A hold is out of position when the face is outside the step's tolerance from the guideline target at the moment the hold is called done. The timer's largest misses (path C3) are steps it ran through while the head was still at the step before, which is what a printed sheet does. The Python reference gives the same counts, case for case.
