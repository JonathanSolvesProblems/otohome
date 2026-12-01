# Otohome: how the Lens looks, sounds and speaks

This is the visual and wording spec for the build. The reasons are in `.design/brand/CHARTER.md` (28 laws) and `.design/refs/NOTES.md` (what each choice is drawn from). The pictures are in `.design/brand/index.html` (brand sheet) and `.design/lens/index.html` (one mock-up frame per state; a browser mock-up, not the Lens). Assets are in `.design/brand/lens/`, built by `.design/build_assets.py`.

Sizes are given in centimetres at a stated distance, and in dmm for type (1 dmm is 1 mm of font size for every metre away, so 24 dmm is 3.6 cm at 1.5 m). The glasses' view is about 32 degrees wide and 37 tall, the display's focus plane is about 1 m, and main content belongs 0.6 to 1.6 m away (the skill pack's own figures, plan-lens `references/ar-design-rules.md`).

## 1. The idea in one line

A thick open ring marks where the face has to point. A grain settles in it for each second the hold counts. Nothing on screen moves by itself.

## 2. Colour

The display adds light and cannot darken, so every colour below is a light.

| Name | sRGB | Used for |
|---|---|---|
| Calcein | #93E866 | The ring, its grains, a finished hold. Nothing else. |
| Stone | #E6E8DC | All text, the trail of grains, card and button outlines. |
| Stone dim | #A9AD9B | Earlier rings in the record, and a position not reached (heavy dots). |
| Alizarin | #FF6B5C | The stop screens' frame and title, and a drifted quarter in the record. Never during a hold. |

No other colour in the Lens (the web pages add Felt as their ground and Smoke for quiet lines). No gradients, no glow, no drop shadows.

## 3. Type

Lexend (Google Fonts, SIL Open Font Licence). In the Lens: Regular 400 and SemiBold 600. Light 300 is for the web pages only.

| Where | Weight | Size |
|---|---|---|
| The line | Regular | 24 dmm |
| The seconds left | SemiBold numeral, Regular words | 24 dmm, the same size as every other line |
| Card title | SemiBold | 28 dmm |
| Card body and lists | Regular | 22 dmm |
| Buttons | SemiBold | 22 dmm |

Measured in Lexend: at 24 dmm the longest line ("You moved. The count has waited.") is about 22.5 degrees wide, 70% of the view. At 32 dmm, the first value chosen, it was 93% and would not fit.

Sentence case everywhere. No full stop or comma in a title. The line always ends with a full stop.

## 4. The ring

- Form (added 1 December, after the brief): a tube, like the canal it stands for. A torus section with the flat ring's footprint, 6.4 cm thick and 6.4 cm deep, with flat cut ends at the gap; whole when the hold is done. Seen straight on, its outline is the outline of `ring-open.png` and `ring-closed.png`. It is shaded by brightness baked into the mesh from where each surface faces (up in the room and toward the wearer is brightest), in Calcein only, never darker than the floor set in `Assets/Scripts/Logic/Solid.ts`, with no lights, no gloss and nothing that changes as the head turns. A blind comparison of the two forms on six paired captures chose this one (8 against 3 for reading as an object in the room).
- The flat form is kept behind one switch (`depth` off on the Session component): `ring-open.png` while a hold is open, `ring-closed.png` when it is done, both white on transparent, tinted Calcein.
- Size and place: 32 cm across, 1.5 m from the head along the step's target direction (`epley-targets.json`), facing the head. That is 12.2 degrees across, about 38% of the glasses' view width, so a grain is still readable in compressed video. Stroke 6.4 cm, inner radius 9.6 cm, gap 6.4 cm. Keep these real sizes in the preview whatever its field of view.
- The gap sits 45 degrees from the room's up, toward the ear being treated: upper right for a right ear, upper left for a left ear. The textures are drawn gap-up, so turn the ring's quad 45 degrees about its own axis (clockwise as seen by the wearer for a right ear). "Up" is world up projected onto the ring's plane, whatever the head's roll; in the preview there is no roll.
- The grains are not turned with the ring. Their layout's y axis is the room's up, so the pile lies level.
- It is fixed in direction, not to a point in the room: every frame it sits 1.5 m from the head's current position along the step's target direction, facing the head. Turning the head moves it across the view, as a fixed thing would; lying back or rolling over does not move it off the direction the face must point. It never spins, pulses or changes size.
- Why by direction: the hold rule judges the face's direction, and the head moves about half a metre when the person lies back. A ring fixed to a point placed from the sitting head would then sit about 20 degrees off the target for step 2 (back 0.45 m, down 0.45 m, a ring 1.5 m away), so a person aiming exactly at it would be refused. In the preview the camera does not move, so the difference only shows on the glasses.
- One ring at a time. When a step completes, its ring closes, stays for 1.5 s, fades over 250 ms, and the next step's ring fades in at its own place.

States, all driven by the hold rule (`control-set.md`, rules 1 to 6):

| State | When | Ring | Grains | Line (shown) | Sound |
|---|---|---|---|---|---|
| Find | The ring is outside the tolerance, or out of view, before the count has begun | Open, full | None yet | The step's instruction (table in 8) | The step's spoken instruction, once |
| Hold still | On target, head moving | Open, full | Those already settled | "Hold still." | None |
| Counting | On target and still | Open, full | One more each second | Seconds left, e.g. "12 seconds left." | One tick per grain, from the ring's place |
| Moved | Off target after the count began | Open, 50% opacity (the only dimmed state) | Stay, at the same 50% | "You moved. The count has waited." | None. The ticks stopping is the signal. |
| Done | The timer reached the hold time | Closed, full | All of them | "Done." for 1.5 s, then the next instruction | One low chime |

While counting inside the 3 degree margin (error between the tolerance and tolerance + 3), nothing changes on screen. The count is running, and a warning there would make people chase the centre.

Near the edge of the tolerance the ring sits near the edge of the view: with the face 20 degrees off, the ring's near edge is 14 degrees from the centre and its far edge 26, while the view reaches 16 to each side and 18.5 up and down. So the ring can be partly cut off while the count runs. That is fine: the line, fixed to the view, still shows the seconds left, and the ticks still come from the ring. No trail appears while counting. Whether people then turn to centre the ring (a slow turn keeps the count going; a quick one pauses it) is a question only the glasses can answer.

## 5. The grains

- Form (added 1 December): an ear crystal, a six-sided barrel lying on its side with a six-sided point at each end, 24 triangles. Seen from the front its outline is the long hexagon of `grain.png`, 2:1, with a flat facet toward the wearer, so three facets show as three even steps of brightness. Calcein in the ring, Stone in the trail. Every grain is the same shape and lies level.
- With `depth` off: `grain.png`, white on transparent, 2:1, tinted Calcein.
- Where each one settles: `grain-layout.json` gives 30 grains as x, y (in units of the ring's inner radius, origin at the ring's centre, y up in the room). Its rotation and texture number are always 0. Grain length is 0.305 of the inner radius, 2.9 cm. The grains sit on a staggered lattice with a clear gap all round, so they can be counted, and the rows follow the ring's inner curve.
- Grain i appears when the hold timer passes i seconds, and stays. The layout fills each row from the middle outward, so a row never shows a hole. A 30 s hold shows 30 grains; the 5 s settle at step 1 shows 5.
- Appearing: fade in over 200 ms while settling 4 mm downward. No other movement.
- Grains are never removed during a hold, and they never appear for any reason but the count.

## 6. The way to the ring

When the face is outside the tolerance (the Find and Moved states), whether or not the ring is in view: three grains (Stone, the same texture), all one size, upright and evenly spaced, in a short straight trail from the centre of the view toward the ring. Fixed to the view, redrawn as the head turns, not animated. It disappears once on target, and never shows while counting, even when the ring sits at the edge of the view. No arrowhead, no line, no pulsing, and no ramp in size or brightness (that reads as depth or movement).

The extra guide in a later session (hold rule 8): on the step that drifted most last time, the trail is shown from the moment the step begins, leading from where the previous ring was toward this one, and the line reads "Last time you drifted here." until the face is on the ring.

## 7. The line of text

- One line, six words at most, Stone, fixed to the view: centred, about 9 degrees below the centre of the view, 1.5 m away. It is in the same place in every state, so it never has to be found, and it does not follow the ring.
- Because it is fixed to the view it always stands upright to the head, which matters at steps 2 to 4, where the head is rolled 90 to 117 degrees and room-upright text would read sideways.
- Everything shown is also spoken (the Spoken column in 8), so the manoeuvre can be done with the eyes shut.

## 8. Words

Right ear shown. For the left ear, swap left and right.

| Moment | Shown (six words at most) | Spoken |
|---|---|---|
| Step 1 | Turn your head right. | Sit tall on the bed. Turn your head to the right until you find the ring. |
| Step 2 | Lie back. Find the ring. | Lie back quickly, shoulders on the pillow, head still turned. Find the ring, up and to your right. |
| Step 3 | Turn your head left. | Keep your head down. Turn it to the left until you find the ring. |
| Step 4 | Roll onto your left side. | Roll onto your left side and look down toward the floor. Find the ring. |
| Step 5 | Sit up slowly. | Sit up slowly. Stay sitting until the room is steady. |
| On target, moving | Hold still. | Hold still. |
| Counting | 12 seconds left. | (ticks only; "Ten seconds left" spoken once at 10) |
| Moved | You moved. The count has waited. | You moved. The count has waited for you. |
| Hold done | Done. | (chime) |
| Next session, extra guide | Last time you drifted here. | Last time you drifted 30 degrees here. Take it slowly. |
| Stop control near the ring | Stop | |

Never: praise, exclamation marks, "target", "timer", "error", or any sentence about the crystals moving or clearing. The Lens reports the head.

## 9. Cards

Cards are drawn as light, like everything else: Stone text (Regular, nothing under 22 dmm) and outlined buttons, all starting from one left edge and one top edge, with no dark plate behind them and no frame around them (the display cannot darken, and a dark panel in the preview would show something the glasses cannot). Use the UI Kit's buttons and layout with its backplate switched off or fully transparent, and Lexend for every label. They sit about 1 m in front of the seated person (the display's focus plane), a little below eye level, and are never shown during a hold. At 1 m the safety screen is about 32 cm tall and 60 cm wide (measured in Lexend), inside the usable area of about 48 by 70 cm there; at 55 cm it would not fit. Buttons are outlines with Stone labels, all of one weight: on the safety screens in particular, "None of these" must not look like the easy answer. A selected choice in a setup row has a heavier outline and a veil of Stone inside it (30%). No button is a filled shape with dark text: on a display that only adds light, dark text is a hole the room shows through. Calcein is never a button. List items are marked with a grain (Stone), not a dot.

**Before every session, screen 1**
- Title: Before every session
- Lead: Is any of this new today?
- List: A severe headache / Double vision, or a change in your sight / Slurred speech, or trouble swallowing / Weakness or numbness in your face, an arm or a leg / Unable to stand or walk without help / A drooping eyelid
- Buttons: None of these / Yes, one of these (equal weight)

**Stop, emergency** (after "Yes" on screen 1; the only framed card, with an Alizarin frame and title)
- Title: Stop here
- Action, large and SemiBold: Call 911 or your local emergency number now.
- Body: These signs do not fit positional vertigo. Do not do the exercise today.
- Button: Close

**Before every session, screen 2**
- Title: One more check
- Lead: Any of these since your last session?
- List: Fainting, or nearly fainting / New hearing loss, ringing or fullness in one ear / Dizziness all the time, or spinning while your head is still / Spinning that lasts longer than a few minutes / Vomiting again and again / A blow to the head or another injury
- Buttons: None of these / Yes, one of these (equal weight)

**Stop, clinician** (after "Yes" on screen 2; Alizarin frame)
- Title: Not today
- Body: Contact your clinician today before you do this again. What you describe needs checking first.
- Button: Close

**Once a day, before the first session**
- Title: One question about lying flat
- Body: When you lie flat on your back, does turning your head left or right, without sitting up, set off strong spinning?
- Buttons: No / Yes (equal weight). Yes leads to: Title "Not today". Body "Stop the sessions and contact your clinician. Spinning from turning the head while flat can mean a different canal, which needs a different manoeuvre."

**Setup, once, with the clinician**
- Title: Set with your clinician
- Body: These come from the person who diagnosed you. Otohome does not choose them.
- Rows: Ear being treated: Left / Right. Sessions a day: 2 / 3 / 4 (3 selected).
- Button: Start

**The record** (after step 5, and at the follow-up visit)
- Left: the ring record (section 10), with a one-line key under it: held, drifted, missed.
- Title: "4 of 4" very large, then "positions held this session" under it
- Rows, each a light label over a SemiBold value: "The outer ring is this session" over "Session 2 of 3 today"; "Drifted once, then held" over "Position 4, 12 degrees" (the position name in Alizarin; with no drift the row reads "No drift" over "All four held steady"); "Next session" over "2:00 p.m."
- Buttons: Done for now / Skip ahead to 2:00 p.m. The second button exists only in the preview build, where it stands in for the clock, and its label says what it does.

**The programme's end** (`clinical-spec.md` 2.5; added 1 December, after the brief)

The home sessions are a programme with an end: three sessions a day until 24 hours pass without positional vertigo (Radtke 2004), a return to the clinician if a week of sessions has not cleared it, and a reassessment within a month (AAO-HNS 2017, KAS 7a). The Lens keeps the day the first session was done and asks one question a day.

**Once a day from the second day, before the day's first session and before the safety screens**
- Title: A day without spinning
- Body: In the last 24 hours, has lying down, rolling over or looking up set off spinning?
- Buttons: Yes, it has / No, not once (equal weight)
- "Yes, it has" goes on (to the week card when it is due, then the safety screens).
- "No, not once" leads to the end card. This is the one place the Lens takes the person's word about the vertigo itself.

**The sessions end** (an ordinary card, no frame: it is not a stop for danger)
- Title: You can stop the sessions
- Body: 24 hours without positional spinning is where the home sessions end. Tell your clinician at your follow-up visit, by 27 December. If the spinning comes back, contact them before you start again.
- Button: Close
- After it, the Lens offers no session: starting it shows this card again, until the clinician's setup is done again (the same way the lying-flat stop is lifted). The record stays.
- The date is one month after the day of the first session, written as a day and a month.

**After a week** (from the eighth day after the first session, once a day, after "Yes, it has")
- Title: A week of sessions
- Body: In one trial 95% of people were clear of spinning within a week. Contact your clinician now: another canal or another cause may need checking.
- Button: OK (goes on to the safety screens; it is a prompt, not a stop)

**The record card** gains one row when it fits the display area with nothing under 22 dmm and nothing clipped: "Follow-up visit" over "By 27 December". If it does not fit, leave the record as it is and say so.

Neither card says the vertigo is cured or that the crystals moved (`voice.md`). The end card reports the person's own answer and the protocol's rule.

The sources for each sign and question are in `clinical-spec.md` Part 2. The grouping into two screens is a design choice explained there.

## 10. The ring record

One whole ring per session, drawn outward from the centre, three a day, with a slightly wider space between days. Each quarter of a ring is one position, and it sits where that position's ring sat in the room. For a right ear: position 1 lower right (sitting, head turned right), position 2 upper right (ceiling), position 3 upper left (ceiling), position 4 lower left (floor). For a left ear, mirrored. Small numerals 1 to 4 sit outside the outermost ring, one per quarter.

- A quarter held for its full time: Stone for the latest session, Stone dim for earlier ones, joined to its neighbours so the ring reads as one line.
- A quarter where the head drifted mid-hold (the session's largest drift): Alizarin, a little heavier, broken in the middle.
- A position not reached: Stone dim, in heavy dots.
- The latest ring is drawn half again as thick.
- The rings are a little lopsided, all in the same way, like the growth rings of an ear stone: radius = base x (1 + 0.055 cos(a - 0.9) + 0.03 cos(2a + 2.3)), a in radians clockwise from the top. `device.js` has the same function for reference.

## 11. Sound

- Tick: one short, soft, dry click, like a pebble set down on stone. About 40 ms, quiet, no pitch change from tick to tick. Played from the ring's position, so it also says where the ring is.
- Chime: two low, soft mallet notes rising, about 600 ms. Played once when a hold is done.
- Spoken lines: recorded clips, one per row of the table in 8, level and unhurried. Until they are recorded the line is shown without speech.
- No music, no error buzz. Silence means the count is waiting.

## 12. Preview and glasses

| | Preview | Glasses |
|---|---|---|
| Head | Mouse-look: yaw and pitch only | Full pose, with roll |
| Ring's gap and grains | Gap upper right (right ear), pile level | The same, measured from the room's up, against the head's roll |
| Text | Upright | Upright to the head |
| Lying or sitting | Cannot tell | Crown elevation check (`clinical-spec.md` 4.5) |
| Background | A stand-in bedroom picture | The person's own room |

## 13. Checklist for a frame

Before a screenshot goes in the video or the gallery: one ring at most; nothing but the ring, its grains and one line during a hold; Calcein only on the ring and grains; Alizarin only on a stop card or the record; no text under 22 dmm; nothing dark drawn as if it could cover the room; the frame is labelled "Lens Studio preview".
