# Existing concepts

The judging criteria ask how the project differs from existing concepts. These are the ones I found for the home Epley, checked on 23 and 24 November 2026. Every line traces to `sources.md` (entry 10 for the products, entry 6 for the research system). I have not used any of them myself; the descriptions come from their own listings, pages and papers.

| Concept | Device | What it senses | How it guides the person |
|---|---|---|---|
| The printed sheet from the clinic | Paper | Nothing | Stick figures; the person counts the holds themselves |
| Vertigo Help | iPhone | Nothing (its listing: "This app does not use the accelerometer") | Images and optional spoken instructions per position |
| Epley Assist | iPhone, iPad | No sensor use mentioned | Step-by-step instructions, visual aids, a suitability survey |
| Vertigo BPPV Vestibular Coach | iPhone, iPad | The phone's angle, resting on the chest ("not your head or your inner ear") | Spoken steps for either ear, a dizziness diary |
| HeadPause | iPhone with motion-capable AirPods | Head movement, from the AirPods | Voice guidance paced by head tracking, several manoeuvres |
| DizzyFIX | A fluid-filled tube with a bead that models the canal; later an iPhone app | Nothing electronic: the person watches the bead | The person moves until the bead passes through the model canal |
| Epley Coach | Android phone held against the cheek | Head turn and tip, from the phone's motion sensors | Hold runs only while the head is in range and still; voice guide; red-flag check; triage questions; PDF for the doctor |
| IMU guiding system (Callejas Pastor et al. 2023) | A head-mounted motion sensor, research prototype | 3-D head rotation | Spoken corrections ("Turn your head a little bit more") until the step is in range |
| The Vestibular Eye | Snap Spectacles | Eye gaze and head pose | A gaze game for vestibular eye exercises; not the Epley |

## What Otohome does that these do not

- **It shows where the face has to point, in the person's own room.** Every concept above guides with words, pictures, a voice or a number on a screen; none shows the person where to point. Otohome draws a ring on the ceiling, the wall or the floor beside the bed, at the spot the nose must point for that step, and a grain settles in the ring for each second held. At step 4, where people go most wrong (34.0 degrees off on average without feedback, 8.7 with it; `sources.md` entry 6), the ring is on the floor, where a phone screen cannot be seen.
- **The hands stay free.** Nothing is held against the face, so both hands are there to roll over and push up, and nothing can slip and be mistaken for a head turn.
- **It reads the head from the glasses themselves.** The hold timer depends on where the face points and whether the head has stopped, every frame, with no phone, earbuds or extra sensor.

One thing it does not do: model the ear. The grains in Otohome's ring count the seconds a position has been held. DizzyFIX's bead is a physical model of the crystal in the canal, moved by gravity as the head moves. Otohome reads the head and makes no claim about where the crystals are.

The clinical layers follow the 2017 AAO-HNS guideline: a red-flag check before every session, the side set by the clinician, a check that sends horizontal-canal symptoms back to the clinician, no posture restrictions afterwards, and a record for the reassessment the guideline asks for within a month.

Epley Coach and HeadPause share the idea that the hold should depend on the head. Otohome's difference is the ring placed in the room and the glasses doing the sensing.
