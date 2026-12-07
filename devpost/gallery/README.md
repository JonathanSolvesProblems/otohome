# Gallery

Upload in this order. Each caption goes in the project page's caption field under its image.

## 01-cover.png

Otohome in the Lens Studio preview, looking up at the ceiling corner of its Evening Room, the nearest it has to a bedroom at dawn: position 2 of the Epley for the right ear, lying back. The ring is overhead, where the face must point, its gap toward the ear being treated; 18 grains have settled, one for each second the face was on the ring and the head was still, and 12 seconds are left.

## 02-overview.png

The Epley manoeuvre for the right ear, seen from behind the head of the bed. Each ring is drawn 1.5 m along the direction the guideline gives for the face at that position (devpost/epley-targets.json), from where the head is then: sitting for positions 1 and 5, lying back for 2 and 3, on the left side for 4. The ring for position 4 is drawn where its line meets the floor. The 30 second holds follow Gan et al. 2021; the 5 second turn at position 1 and the 30 seconds sitting up are Otohome's own choices, not the guideline's.

## 03-count-waits.png

Position 2, part-way through its hold, with the face turned off the ring: the ring and its grains dim, the ticking stops, three grains point back, and the line says "You moved. The count has waited." Turning back carries on from the same grain.

## 04-position-4.png

Position 4 of the Epley, the roll onto the side with the nose turned down, which healthy adults doing it alone missed by 34 degrees on average (Callejas Pastor et al. 2023). The ring is placed 1.5 m along the guideline direction from wherever the head is, so it stays on target after the person lies down.

## 05-safety.png

Before every session Otohome asks the questions the guideline and the clinical sources give for stopping a home Epley (devpost/clinical-spec.md, Part 2). A yes ends the session with the reason, stays stopped for the day, and no ring appears.

## 06-record.png

The record after a session with one drift: one quarter of the ring per position, placed where that position's ring was in the room, with position 4 broken and in red where the head drifted about 30 degrees mid-hold before holding again; four of four positions held, and when the next session is due. The record is kept between sessions. Its "Skip ahead" button exists only in the Lens Studio preview, where it stands in for the clock.

## 07-next-session.png

The session after the one in the record: position 4, where the head drifted, begins with a trail of grains toward its ring and the line "Last time you drifted here." until the face is on the ring. The tolerances never change.

## 08-the-end.png

From the second day, before the first session, one question: has lying down, rolling over or looking up set off spinning in the last 24 hours? "No, not once" ends the home sessions, the rule in Radtke 2004, with the date of the follow-up visit the guideline asks for within a month. After a week without that, the Lens says to go back to the clinician.

## 09-timer-test.png

A test of the hold rule, not evidence from patients. The 10 head paths of the control set were written and committed before any Lens code. Each is replayed through the Lens twice in the Lens Studio preview with LEAF: once with Otohome's rule, once as a plain timer that counts from the moment a position appears, the way a printed sheet or a timer app does. A hold is out of position when the face is outside the position's tolerance at the moment the hold is called done. 3 of the timer's misses (path C3) are positions it ran through while the head was still in the one before. A separate reference of the rule gives the same counts.

## 10-the-miss.png

Head-rotation error at each Epley position, degrees, mean of healthy adults aged 60 or over. Alone: after instruction, no feedback. Guided: real-time spoken guidance from a head-worn sensor. Dashed: the study's target range, the specialists' mean error plus half its SD (from Kwon et al. 2021). Source: Callejas Pastor et al., Sci Rep 2023.
