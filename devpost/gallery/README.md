# Gallery

Upload in this order. Each caption goes in the project page's caption field under its image.

## 01-cover.png

Otohome in the Lens Studio preview: position 2 of the Epley for the right ear, lying back. The ring is overhead, where the face must point, its gap toward the ear being treated; 18 grains have settled, one for each second the face was on the ring and the head was still, and 12 seconds are left.

## 02-overview.png

The Epley manoeuvre for the right ear, seen from behind the head of the bed. Each ring is drawn 1.5 m along the direction the guideline gives for the face at that position (devpost/epley-targets.json), from where the head is then: sitting for positions 1 and 5, lying back for 2 and 3, on the left side for 4. The ring for position 4 is drawn where its line meets the floor.

## 03-position-4.png

Position 4 of the Epley, the roll to face the floor, which healthy adults doing it alone missed by 34 degrees on average (Callejas Pastor et al. 2023). The ring is placed along the guideline direction from wherever the head is, so it stays on target after the person lies down.

## 04-safety.png

Before every session Otohome asks the questions the guideline and the clinical sources give for stopping a home Epley (devpost/clinical-spec.md, Part 2). A yes ends the session with the reason; no ring appears.

## 05-record.png

The record after a session with one drift: one quarter of the ring per position, placed where that position's ring was in the room, with position 4 broken and in red where the head drifted 30 degrees mid-hold before holding again; four of four positions held, and when the next session is due. The record is kept between sessions.

## 06-next-session.png

Session 2 at position 3, the position where the head drifted most in session 1 (planted path C5). From the moment the position begins, a trail of grains leads toward its ring with the line "Last time you drifted here." until the face is on the ring. The tolerances never change.

## 07-timer-test.png

A test of the hold rule, not evidence from patients. The 10 head paths of the control set were written and committed before any Lens code. Each is replayed through the Lens twice in the Lens Studio preview with LEAF: once with Otohome's rule, once as a plain timer that counts from the moment a position appears, the way a printed sheet or a timer app does. A hold is out of position when the face is outside the position's tolerance at the moment the hold is called done. 3 of the timer's misses (path C3) are positions it ran through while the head was still in the one before. A separate reference of the rule gives the same counts.

## 08-the-miss.png

Head-rotation error at each Epley position, degrees, mean of healthy adults aged 60 or over. Alone: after instruction, no feedback. Guided: real-time spoken guidance from a head-worn sensor. Dashed: the range drawn from specialists' own errors. Source: Callejas Pastor et al., Sci Rep 2023.
