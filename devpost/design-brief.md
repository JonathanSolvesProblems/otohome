---
status: approved
---

# Design brief: Otohome

<!-- Filled in by plan-lens from the learner's interview. Use the learner's words. Mark any value they didn't choose as (default). -->

Answers given in writing by Jonathan Andrei on 27 November 2026, from the decisions he made when he chose the idea and from recommendations he accepted. Checked against `devpost/epley-targets.json`, `devpost/clinical-spec.md`, `devpost/visual-spec.md` and `devpost/control-set.md`, which this brief does not change.

Approved on 27 November 2026 on Jonathan's written instruction that the next steps on the app go ahead automatically, with both defaults kept as set: the once-a-day lying-flat question (`clinical-spec.md` 2.3) and the Stop control's size, offset and far-field pinch.

## The one spatial moment

Lying back with the head over the pillow, turned toward the bad ear. A ring sits on the ceiling where the nose has to point. A grain settles in the ring for each second held, 30 in all, only while the face is on it and still; drift off and the grains wait. At step 4 you're rolled onto your side and the ring is on the floor beside the bed, where you could never see a phone screen.

Someone already diagnosed with posterior-canal BPPV does the Epley at home. The glasses show where the face has to point at each position, and each hold only counts while the face is there and the head is still. The clinician sets which ear.

## Why it belongs on glasses

- Uses: draws in the world (the ring sits at the direction the face must point, 1.5 m out, on the ceiling or the floor); leaves your body free (both hands are free to roll over, nothing to press during the manoeuvre); shares your view (the Lens judges where the face is pointing and counts only while it is on target and still).
- Why it's better than the phone or laptop version: "you can't see a screen at step 4, both hands are needed to roll over, and a phone held to the cheek can slip."

## Product or overlay

- Type: product. The virtual thing is the experience.
- What the real version would sense: on the glasses it senses where the head points, from device tracking.
- Stand-in for the preview: the preview camera stands in for the head (mouse-look, or turned to exact angles), in Lens Studio's dim "Evening Room" scene. Lying down itself can't be shown in the preview, only where the face points. Head pose comes from one source with two modes (`control-set.md`, "The paths as data"): device tracking in normal use, and a replay of the planted keyframes in `control-set.json` for tests, so the same rule code is tested and demonstrated. The Lens can be started at any step. "Skip ahead to 2:00 p.m." on the record card stands in for the clock, and exists only in the preview build.

## Where things live

- Where the user is looking during the main task: at the ring for the current step. Step 1 is 45° toward the treated ear while sitting; steps 2 and 3 are up and to the side on the ceiling; step 4 is on the floor beside the bed. Targets are in `epley-targets.json`: for a right ear, step 2 at azimuth 108.9° / elevation 41.6°, step 3 at -108.9° / 41.6°, step 4 at -90° / -45°. Reaching them in the preview needs camera yaw out to ±108.9° and pitch from -45.0° to +41.6° (`clinical-spec.md` 4.3), so the preview camera must yaw past 90° on each side.
- The ring: 32 cm across, 1.5 m from the head along that step's target direction, facing the head. Stroke 6.4 cm, inner radius 9.6 cm, gap 6.4 cm (`visual-spec.md` 4). It keeps its direction rather than a spot in the room, so lying back doesn't move it off where the face must point: every frame it sits 1.5 m from the head's current position along the step's direction. One ring at a time. The gap sits 45° from the room's up, toward the ear being treated.
- The grains: inside the ring, at the 30 positions in `grain-layout.json`, laid out with the room's up as their y axis so the pile lies level. Grain length 2.9 cm.
- The line of text: one line, six words at most, fixed to the view, centred about 9° below the centre of the view, 1.5 m away, 24 dmm. "One line of text low in the view, always in the same place ('12 seconds left.')" It is in the same place in every state, and it is fixed to the view so it stays upright to the head.
- The way to the ring: three grains in a short straight trail from the centre of the view toward the ring, fixed to the view, Stone, all one size.
- Safety screens, setup and the record: about 1 m in front while sitting on the bed, a little below eye level. At 1 m a safety screen is about 32 cm tall and 60 cm wide. Never shown during a hold.
- Stop: a large Stop near each ring, at the same 1.5 m. Default: an outlined button about 14 cm wide with a Stone label, set just below the ring, pressed with SIK far-field pinch since 1.5 m is beyond arm's reach (default).

## Hands and input

- Pinch only, and only while sitting: the answer on each safety screen, the clinician setup (ear, sessions a day), Start, and in the preview "Skip ahead to 2:00 p.m.", which stands in for the clock.
- Nothing to press during the manoeuvre; steps advance on their own.
- A large Stop near each ring.
- Targets are big and highlight when aimed at. On the safety screens the two buttons carry equal weight, so "None of these" must not look like the easy answer (`visual-spec.md` 9).
- Voice (if any) and the button that does the same job: no voice input. The Lens speaks, it does not listen. Every spoken line is also shown, and every shown line is also spoken (`visual-spec.md` 8), so the manoeuvre can be done with the eyes shut. Until the clips are recorded, the line is shown without speech.

## When things show

- The two safety screens: first, every session. The emergency signs, then the signs to call the clinician about; one answer each (`clinical-spec.md` 2.1, grouped as described in Part 2).
- The once-a-day question about lying flat (`clinical-spec.md` 2.3, card in `visual-spec.md` 9): before the day's first session (default; Jonathan named only the two per-session screens).
- The clinician setup (ear, sessions a day): once, before the first session.
- During a step: only the ring, its grains and one line.
- When the face is off the ring: a short trail of three grains points the way, and the step's instruction is spoken from the ring's direction. The trail never shows while counting.
- While counting: a soft tick per grain, played from the ring's position. Inside the 3° margin nothing changes on screen.
- At the end: "Sit up slowly", 30 seconds seated, then the record card.
- If something needs attention out of view: the ring is out of view at the start of most steps, by design. The trail of grains points the way and the spoken instruction comes from the ring's direction, so sound carries the Find state.

## Done criteria

Each one can be checked in Lens Studio's preview.

1. "Yes, one of these" on the emergency screen stops the session with the urgent-care message, and on the second screen with the contact-your-clinician message; "None of these" on both goes on.
2. With the right ear set, the step 2 ring appears up and to the right; grains settle only while the view is on it and still, and wait when the view moves off.
3. Finishing all four holds shows "Sit up slowly", then the record card with positions held, the largest drift and the next session time.
4. "Skip ahead to 2:00 p.m." runs session 2 with an extra guide on the step that drifted most.
5. A replayed head path that is still but 25 degrees off at step 4 never starts that step's count (scenario C2 in the control set).

## Out of scope

- Diagnosing BPPV or the ear.
- Manoeuvres for other canals.
- Snap Cloud.
- Testing on a device.

## Risks and open questions

Kept by choice; each is a thing only the glasses can answer, or a limit of the preview.

- The preview can't show lying down. The preview camera stands in for the head, so every criterion is about where the face points, not about the body.
- Face direction alone can't tell lying from sitting. Each lying target can be matched by someone sitting up and looking over a shoulder. The glasses can tell the two apart from where the top of the head points (crown elevation, `clinical-spec.md` 4.5); the preview can't, so that check stays off in the preview build.
- On the glasses, text has to stay upright to the head while the head is rolled 90 degrees or more. The line is fixed to the view for exactly this reason, and the preview can't show it, because preview mouse-look has no roll.
- Near the edge of the tolerance the ring sits at the edge of the glasses' narrow view while the count runs. At 20 degrees off, the ring's near edge is 14 degrees from the centre and its far edge 26, against a view reaching 16 degrees to each side. The ring can be partly cut off while counting. The line still shows the seconds left and the ticks still come from the ring's direction. Whether people then turn to centre the ring, and whether that pauses the count, is a question only the glasses can answer.
- Remembering across days only shows on a device. Inside one preview run, "Skip ahead to 2:00 p.m." carries session 2 and the extra guide; nothing is remembered once the Lens is restarted.
- The two safety screens run before every session, three times a day. `clinical-spec.md` Part 2 names this itself: twenty-six separate questions would not be answered honestly, which is why they are grouped into two screens with equal-weight buttons. The remaining risk, that people answer by habit, is not something the preview can measure.
- The spoken lines are recorded clips. Until they exist, the shown line carries the step on its own, and the Find state loses the cue that comes from the ring's direction.

## Build notes for CLAD

- Build for SPECS so it runs and can be demonstrated in Lens Studio's preview. No SPECS device is available.
- Use Spectacles Interaction Kit (SIK) and UI Kit for all interactions, so they work with the mouse in Interactive Preview and with LEAF.
- Build any stand-in exactly as described above, and keep it obvious in the scene.
- Use real-world scale in centimeters. Keep content inside the user's view during the main task.
- The display is additive: black renders as transparent. Don't rely on black or very dark content to be seen; keep text light and readable from where the user stands.
- Get the basic flow working first, then add detail.
- Write LEAF scenarios for each done criterion, run them in preview, and report which pass. Say which criteria have no test.
- Don't record, identify, or follow people.

In Jonathan's words, for this build:

- "Use the targets, tolerances, hold times and hold-rule settings in `devpost/epley-targets.json`, the safety questions in `devpost/clinical-spec.md` Part 2, and the look in `devpost/visual-spec.md`. Build every scenario in `devpost/control-set.json` as a LEAF test; the head pose has a replay mode that plays those keyframes, and the Lens can be started at any step. `tools/holdrule/hold_rule.py` is the reference for the hold rule, and `tools/holdrule/golden.json` its results to test against."
- Don't change `epley-targets.json`, `clinical-spec.md`, `visual-spec.md`, `control-set.md`, `control-set.json`, `sources.md` or `tools/holdrule/`. They were written and committed before any Lens code, and the expected outcomes in them are what the Lens is measured against. A miss gets published and fixed, not re-labelled.
- `control-set.json` holds each scenario's expected outcome in both modes, so building every scenario as a LEAF test includes the timer-only ablation: the same Lens with the on-target, margin and stillness rules switched off, each step's timer running from the moment the step appears (`control-set.md`, "Ablation").
- The look is calm and still: a thick open ring in yellow-green (Calcein #93E866, ring and grains only), grains that appear and stay, stone-white text (#E6E8DC) in Lexend, Alizarin (#FF6B5C) only on a stop card or the record. Nothing that spins, pulses or slides, "because the person's room has just been spinning." No gradients, no glow, no drop shadows. The brand sheet is `.design/brand/index.html` and the frame mock-ups are `.design/lens/index.html`; the assets are in `.design/brand/lens/`.
- Cards are drawn as light: no dark plate behind them, no frame around them, UI Kit backplate switched off or fully transparent, and no button that is a filled shape with dark text. Calcein is never a button.

## After the build: judge it

This part is for you, after CLAD finishes.

1. **Does it work?** Ask your agent which LEAF tests passed and which done criteria have no test.
2. **Walk around it.** Open the preview in Interactive Preview. Use WASD to move, Q and E to go down and up, and right-drag (or hold Shift) to look around. Clicking acts as a pinch. Stand where a user would and look at the task.
3. **Ask the three questions.**
   - Does it use what I'm looking at?
   - Does it put something in my space, where it belongs?
   - Does it free my hands or let me keep my eyes up?
   - Would it be just as good on a phone? If so, what would make it need the glasses?
4. **Check comfort.**
   - Everything I need is in view while I do the task. Nothing sits at the edges, behind me, or stuck to my face.
   - Every control is within reach of someone standing there.
   - Text reads easily from where I stand. No dark UI disappearing.
   - Things show when needed and get out of the way.
5. **Label what you know.** Write "logic proven" next to anything the tests and preview show working, and "feel unproven" next to anything only real glasses could tell you (comfort over time, real hand tracking, real recognition).
6. **Fix with design notes, not code.** Tell your agent what to change in design terms, for example: "Move the step card 15 cm lower and next to the pan. Make the Next button twice as big. Re-run the tests." If a fix takes under a minute, like nudging a panel, do it yourself in the scene.
7. **Submit.** Record a video under 3 minutes of your Lens in the preview, public on YouTube. Make your repo public with your Lens Studio project and this `devpost/` folder. Details are on the hackathon site: https://learn-specs.devpost.com/resources
