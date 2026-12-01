// One Epley session: the ring for the current step, the grains that settle while
// the hold counts, the line of text, and the trail that points the way back.
//
// The decisions all belong to HoldRule.ts, which is the port of
// tools/holdrule/hold_rule.py that tests/unit/holdrule.test.mjs checks against
// the reference results. This file only draws what the rule reports and moves to
// the next step when the rule says a hold is done. Sizes, colours and wording are
// devpost/visual-spec.md sections 4 to 8.
//
// The ring and the grains have two forms, chosen by the `depth` input. Off, they
// are the flat textures of visual-spec.md. On, the ring is a tube and each grain
// a six-sided crystal (Logic/Solid.ts), with the same footprint, the same
// places, the same fades and the same timings. Only the form differs.
//
// Settled in the preview before anything was built on it:
//  - quat.lookAt(forward, up) turns the object's local +Z onto `forward`.
//  - the plane mesh preset lies in its own XZ plane, so the quad here is built
//    with MeshBuilder in XY with its face along +Z and its own UVs.
//  - a Text at world scale is `size / 43.886` cm per em, so 24 dmm (3.6 cm at
//    1.5 m) is size 158.

import { Frame, HoldRule, Step, StepLog, nextSessionGuide, stepsFromRows } from "./Logic/HoldRule";
import { HOLD_RULE, stepRowsForSide } from "./Logic/Targets";
import {
  GRAIN_LENGTH,
  GRAIN_SPOTS,
  INNER_RADIUS_OVER_OUTER,
  STROKE_OVER_DIAMETER,
} from "./Logic/GrainLayout";
import { crystalForm, triangleCount, tubeForm } from "./Logic/Solid";
import { LINE_BELOW_DEG, LINE_DMM, TRAIL_DEG, trailSpots } from "./Logic/Trail";
import { SessionClock } from "./Logic/SessionClock";
import { BedFrame, HeadPose, MODE_DEVICE, MODE_REPLAY } from "./HeadPose";
import { CALCEIN, STONE, buildQuad, buildRamp, buildSolid, textSize, useRamp } from "./Draw";
import {
  LINE_DONE,
  LINE_GUIDE,
  LINE_HOLD_STILL,
  LINE_MOVED,
  SAY_GUIDE,
  SAY_HOLD_STILL,
  SAY_MOVED,
  SAY_TEN_SECONDS,
  instructionSayId,
  instructionsFor,
  secondsLeftLine,
} from "./Logic/Words";
import { SessionRecord } from "./Logic/Memory";
import { Sound } from "./Sound";
import { Cards } from "./Cards";

const DEG = Math.PI / 180;

/** Allocated once: the room's up, the quad's own face axis, and a unit scale. */
const WORLD_UP = new vec3(0, 1, 0);
const QUAD_FACE = new vec3(0, 0, 1);
const UNIT_SCALE = new vec3(1, 1, 1);
/** A solid form's colour is in its ramp, so its material is tinted with none. */
const NO_TINT = new vec3(1, 1, 1);

// ---------------------------------------------------------------- sizes

/** The ring sits this far from the head along the step's direction. */
const RING_DISTANCE_CM = 150;
/** Outer diameter of the drawn ring. */
const RING_OUTER_CM = 32;
/** The drawn ring spans this much of its texture, measured off the png's alpha. */
const RING_TEX_SPAN = 0.9609;
/** The drawn grain spans this much of its texture's width. */
const GRAIN_TEX_SPAN = 0.9648;

const RING_QUAD_CM = RING_OUTER_CM / RING_TEX_SPAN;
const INNER_RADIUS_CM = (RING_OUTER_CM / 2) * INNER_RADIUS_OVER_OUTER;
const GRAIN_LEN_CM = GRAIN_LENGTH * INNER_RADIUS_CM;
const GRAIN_QUAD_W_CM = GRAIN_LEN_CM / GRAIN_TEX_SPAN;
const GRAIN_QUAD_H_CM = GRAIN_QUAD_W_CM / 2;

// The solid forms, from the same sizes. The tube is as thick as the flat ring's
// stroke and its slot as wide, and the crystal fills the flat grain's outline.
const STROKE_CM = RING_OUTER_CM * STROKE_OVER_DIAMETER;
const TUBE_RADIUS_CM = STROKE_CM / 2;
const TUBE_CENTRE_CM = RING_OUTER_CM / 2 - TUBE_RADIUS_CM;
/** Stations round the whole ring, and sides of the tube's own section. */
const TUBE_AROUND = 64;
const TUBE_SIDES = 16;
/** The flat top edge of the drawn grain spans this much of its length, off the png. */
const GRAIN_FLAT_OVER_LENGTH = 0.492;
/** A flat grain sits just in front of the flat ring. A crystal sits in its plane. */
const FLAT_GRAIN_FORWARD_CM = 0.5;

/** 24 dmm, which is 3.6 cm of em square at 1.5 m. */
const TEXT_SIZE = textSize(LINE_DMM, RING_DISTANCE_CM / 100);
/** The line sits this far below the centre of the view (Logic/Trail.ts). */
const TEXT_BELOW_DEG = LINE_BELOW_DEG;
/** The gap sits this far from the room's up, toward the ear being treated. */
const GAP_FROM_UP_DEG = 45;

/** The closed ring stays this long, then fades over FADE_S. */
const DONE_HOLD_S = 1.5;
const FADE_S = 0.25;
/** A grain fades in over this long while settling GRAIN_SETTLE_CM downward. */
const GRAIN_FADE_S = 0.2;
const GRAIN_SETTLE_CM = 0.4;
/** Off target after the count began: the one dimmed state. */
const MOVED_OPACITY = 0.5;
/** Below this a quad is not drawn at all, rather than drawn with no light. */
const MIN_ALPHA = 0.01;

// The spoken lines (visual-spec.md 8, the Spoken column).
/** "Hold still." is not said again within this long of the last time, in session seconds. */
const HOLD_STILL_AGAIN_S = 4;
/** "Ten seconds left." is said once, when a hold longer than this has this long left. */
const TEN_LEFT_S = 10;

// ---------------------------------------------------------------- words

const STATE_FIND = "Find";
const STATE_HOLD_STILL = "Hold still";
const STATE_COUNTING = "Counting";
const STATE_MOVED = "Moved";
const STATE_DONE = "Done";

/**
 * The Stop control beside the ring (design-brief.md's default): an outlined
 * button about 14 cm wide with a Stone label, just below the ring at the ring's
 * own 1.5 m. It hangs below the one line of text rather than across it: the
 * line is fixed to the view 9 degrees down, which at 1.5 m is 23.8 cm, and the
 * ring's own lower edge is 16 cm down.
 */
const STOP_WIDTH_CM = 14;
const STOP_BELOW_CM = 33;

// ---------------------------------------------------------------- the session

/** One material whose alpha is written only when it changes. */
interface Tint {
  m: Material;
  c: vec4;
  a: number;
}

/** A state the session passed through, for the scenarios to assert against. */
export interface StateMark {
  tS: number;
  step: number;
  state: string;
  trail: boolean;
}

/** A line the Lens said, for the scenarios to assert against. */
export interface SaidMark {
  /** Session time, or -1 for a line said while no session was running. */
  tS: number;
  /** The step it was said at, or 0 for a line that belongs to no step. */
  step: number;
  /** The line's id in Logic/Words.ts. */
  id: string;
}

/** The hold timer read at one session time, for the control set's timer_at. */
export interface TimerProbe {
  step: number;
  tS: number;
  timerS: number | null;
}

@component
export class Session extends BaseScriptComponent {
  @input cameraObject!: SceneObject;
  @input ringOpenMat!: Material;
  @input ringClosedMat!: Material;
  @input grainMat!: Material;
  @input trailMat!: Material;
  @input font!: Font;

  @input
  @hint("right or left: the ear the clinician set")
  side: string = "right";

  @input
  @hint("The step the session begins at, 1 to 5")
  startStep: number = 1;

  @input
  @hint("Start as soon as the Lens does")
  autoStart: boolean = true;

  @input
  @hint("Off runs the timer-only ablation: every rule but the clock switched off")
  headAware: boolean = true;

  @input
  @hint("Replay only: seconds of session time per second of real time")
  replaySpeed: number = 1;

  @input
  @hint("Replay only: stop the clock at this session time for a capture. Negative is off")
  freezeAtS: number = -1;

  @input
  @hint("On draws the ring as a tube and the grains as crystals. Off draws the flat textures")
  depth: boolean = true;

  /** The right and the left ear's open tube, when `depth` is on. */
  private tubeRight: RenderMesh | null = null;
  private tubeLeft: RenderMesh | null = null;
  private ringOpenVisual!: RenderMeshVisual;
  /** How far in front of the ring's plane a grain sits. */
  private grainForwardCm = FLAT_GRAIN_FORWARD_CM;
  private headPose!: HeadPose;
  private rule: HoldRule | null = null;
  private clock: SessionClock | null = null;
  private mode = MODE_DEVICE;
  private steps: Step[] = [];
  private instructions: string[] = instructionsFor("right");

  private ringRoot!: SceneObject;
  private ringOpen!: SceneObject;
  private ringClosed!: SceneObject;
  private grainsRoot!: SceneObject;
  private grains: SceneObject[] = [];
  private line!: Text;
  private trail: SceneObject[] = [];

  /** Every tinted material, written only when its alpha changes. */
  private tints: Tint[] = [];
  private ringOpenTint = 0;
  private ringClosedTint = 0;
  private grainTint: number[] = [];
  private trailTint: number[] = [];

  private running = false;
  private lastFrame: Frame | null = null;

  /** The step whose ring is on screen, which lags the rule while a ring closes. */
  private shownIndex = 0;
  private shownSinceS = 0;
  private closedAtS: number | null = null;
  private grainAppearS: number[] = [];
  /** How far through its fade each grain was last drawn, 0 to 1. */
  private grainFade: number[] = [];
  private grainShown: boolean[] = [];
  private grainSettled: boolean[] = [];
  private trailShown = false;
  private lastState = "";
  /** The step the last state mark was written for. */
  private lastMarkStep = 0;
  private lastLine = "";

  /** The ring's direction and roll, which only change when the step does. */
  private ringStep = -1;
  private ringOffset = vec3.zero();
  private ringFacing = quat.quatIdentity();
  private ringRolled = quat.quatIdentity();

  private stateLog: StateMark[] = [];
  private probes: TimerProbe[] = [];

  /**
   * Every line said since a scenario last cleared the list. It is not cleared
   * when a session begins, because the calibration line is said before one.
   */
  private said: SaidMark[] = [];
  /** The step whose own line has been said, so it is said once. */
  private spokenStep = 0;
  /** The step "Ten seconds left." has been said for. */
  private tenSaidStep = 0;
  /** When "Hold still." was last said, in session seconds, or -1. */
  private holdStillSaidS = -1;

  /** The sounds, and the Stop control, both handed in by the flow. */
  private sound: Sound | null = null;
  private stopCards: Cards | null = null;
  private onStopPressed: (() => void) | null = null;
  private stopShown = false;
  /** Grains already ticked for, so one tick is played per grain and no more. */
  private ticked = 0;

  /**
   * Hold rule 8: the step that drifted most last session, and by how much. On
   * that step the trail is shown from the moment the step begins and the line
   * reads "Last time you drifted here." until the face is on the ring.
   */
  private guideStep = 0;
  private guideDeg = 0;
  private guideDone = false;

  /** Which bed frame the session is running in, for the log. */
  private calibration = "at-start";

  /** Where the ring is this frame, for the tick and the Stop control. */
  private ringCentreNow = vec3.zero();

  // ------------------------------------------------------------ lifecycle

  onAwake(): void {
    this.build();
    this.createEvent("OnStartEvent").bind(() => {
      if (this.autoStart) {
        this.startSession(this.side, Math.round(this.startStep), this.headAware);
      }
    });
    this.createEvent("UpdateEvent").bind(() => this.onUpdate());
  }

  // ------------------------------------------------------------ building

  private build(): void {
    // The meshes, the ramps and the scales of whichever form `depth` chose.
    // Every mesh the session will ever draw is made here, once.
    let ringOpenMesh: RenderMesh;
    let ringClosedMesh: RenderMesh;
    let grainMesh: RenderMesh;
    let ringScale = UNIT_SCALE;
    let grainScale = UNIT_SCALE;
    let calcein: Texture | null = null;
    let stone: Texture | null = null;
    if (this.depth) {
      const openRight = tubeForm(
        TUBE_CENTRE_CM,
        TUBE_RADIUS_CM,
        TUBE_RADIUS_CM,
        GAP_FROM_UP_DEG,
        TUBE_AROUND,
        TUBE_SIDES,
      );
      const openLeft = tubeForm(
        TUBE_CENTRE_CM,
        TUBE_RADIUS_CM,
        TUBE_RADIUS_CM,
        -GAP_FROM_UP_DEG,
        TUBE_AROUND,
        TUBE_SIDES,
      );
      const whole = tubeForm(TUBE_CENTRE_CM, TUBE_RADIUS_CM, 0, 0, TUBE_AROUND, TUBE_SIDES);
      const crystal = crystalForm(
        GRAIN_LEN_CM,
        GRAIN_QUAD_H_CM,
        GRAIN_LEN_CM * GRAIN_FLAT_OVER_LENGTH,
      );
      this.tubeRight = buildSolid(openRight);
      this.tubeLeft = buildSolid(openLeft);
      ringOpenMesh = this.tubeRight;
      ringClosedMesh = buildSolid(whole);
      grainMesh = buildSolid(crystal);
      calcein = buildRamp(CALCEIN);
      stone = buildRamp(STONE);
      this.grainForwardCm = 0;
      print(
        "[otohome] forms depth=on triangles ring_open=" +
          triangleCount(openRight) +
          " ring_whole=" +
          triangleCount(whole) +
          " grain=" +
          triangleCount(crystal),
      );
    } else {
      const quad = buildQuad();
      ringOpenMesh = quad;
      ringClosedMesh = quad;
      grainMesh = quad;
      ringScale = new vec3(RING_QUAD_CM, RING_QUAD_CM, 1);
      grainScale = new vec3(GRAIN_QUAD_W_CM, GRAIN_QUAD_H_CM, 1);
      this.grainForwardCm = FLAT_GRAIN_FORWARD_CM;
      print("[otohome] forms depth=off triangles ring_open=2 ring_whole=2 grain=2");
    }
    const ringColour = this.depth ? NO_TINT : CALCEIN;
    const trailColour = this.depth ? NO_TINT : STONE;

    this.ringRoot = global.scene.createSceneObject("Otohome Ring");
    this.ringOpen = this.formObject(
      "Ring open",
      this.ringRoot,
      ringOpenMesh,
      this.ringOpenMat,
      10,
      calcein,
    );
    this.ringOpenVisual = this.ringOpen.getComponent(
      "Component.RenderMeshVisual",
    ) as RenderMeshVisual;
    this.ringOpenTint = this.addTint(this.materialOf(this.ringOpen), ringColour);
    this.ringClosed = this.formObject(
      "Ring closed",
      this.ringRoot,
      ringClosedMesh,
      this.ringClosedMat,
      10,
      calcein,
    );
    this.ringClosedTint = this.addTint(this.materialOf(this.ringClosed), ringColour);
    this.ringOpen.getTransform().setLocalScale(ringScale);
    this.ringClosed.getTransform().setLocalScale(ringScale);

    // The grains are not turned with the ring's gap: their own frame keeps the
    // room's up as its y axis, so the pile lies level.
    this.grainsRoot = global.scene.createSceneObject("Otohome Grains");
    this.grainsRoot.getTransform().setWorldScale(UNIT_SCALE);
    for (let i = 0; i < GRAIN_SPOTS.length; i += 1) {
      const g = this.formObject(
        "Grain " + (i + 1),
        this.grainsRoot,
        grainMesh,
        this.grainMat,
        11,
        calcein,
      );
      const gt = g.getTransform();
      gt.setLocalScale(grainScale);
      gt.setLocalRotation(quat.quatIdentity());
      this.grains.push(g);
      this.grainTint.push(this.addTint(this.materialOf(g), ringColour));
      this.grainAppearS.push(-1);
      this.grainFade.push(0);
      this.grainShown.push(false);
      this.grainSettled.push(false);
    }

    // Fixed to the view: a child of the camera, so it stays upright to the head.
    const view = global.scene.createSceneObject("Otohome View");
    view.setParent(this.cameraObject);
    const vt = view.getTransform();
    vt.setLocalPosition(vec3.zero());
    vt.setLocalRotation(quat.quatIdentity());
    vt.setLocalScale(new vec3(1, 1, 1));

    const lineObject = global.scene.createSceneObject("Otohome Line");
    lineObject.setParent(view);
    const lt = lineObject.getTransform();
    lt.setLocalPosition(
      new vec3(0, -RING_DISTANCE_CM * Math.tan(TEXT_BELOW_DEG * DEG), -RING_DISTANCE_CM),
    );
    lt.setLocalRotation(quat.quatIdentity());
    this.line = lineObject.createComponent("Component.Text") as Text;
    this.line.text = "";
    this.line.font = this.font;
    this.line.size = TEXT_SIZE;
    this.line.horizontalAlignment = HorizontalAlignment.Center;
    this.line.verticalAlignment = VerticalAlignment.Center;
    this.line.textFill.mode = TextFillMode.Solid;
    this.line.textFill.color = new vec4(STONE.x, STONE.y, STONE.z, 1);
    this.line.renderOrder = 13;

    // The trail is the same form as the grains, in Stone, upright to the view
    // it is fixed to.
    for (let i = 0; i < TRAIL_DEG.length; i += 1) {
      const g = this.formObject("Trail " + (i + 1), view, grainMesh, this.trailMat, 12, stone);
      const tt = g.getTransform();
      tt.setLocalScale(grainScale);
      tt.setLocalRotation(quat.quatIdentity());
      this.trail.push(g);
      this.trailTint.push(this.addTint(this.materialOf(g), trailColour));
    }

    this.hideAll();
  }

  /**
   * Register a material whose alpha the session changes. The colour vector is
   * kept, so a frame that changes nothing writes nothing: a text layout or a
   * pass write every frame is work the glasses do not need to do.
   */
  private addTint(m: Material, rgb: vec3): number {
    const c = new vec4(rgb.x, rgb.y, rgb.z, 1);
    m.mainPass.baseColor = c;
    this.tints.push({ m: m, c: c, a: 1 });
    return this.tints.length - 1;
  }

  private setTint(slot: number, a: number): void {
    const tint = this.tints[slot];
    if (Math.abs(tint.a - a) < 1e-4) {
      return;
    }
    tint.a = a;
    tint.c.w = a;
    tint.m.mainPass.baseColor = tint.c;
  }

  /**
   * The one line, written by the flow between sessions. It is the same Text in
   * the same place as during a hold, which is what "in the same place in every
   * state" means for the calibration line too.
   */
  showLine(text: string): void {
    this.setLine(text);
  }

  private setLine(text: string): void {
    if (text === this.lastLine) {
      return;
    }
    this.lastLine = text;
    this.line.text = text;
  }

  /**
   * One drawn thing: a mesh with its own copy of a material. With a ramp it is
   * a solid form, shaded by the ramp; without one it is a flat form, drawn from
   * the material's own texture.
   */
  private formObject(
    name: string,
    parent: SceneObject,
    mesh: RenderMesh,
    material: Material,
    order: number,
    ramp: Texture | null,
  ): SceneObject {
    const o = global.scene.createSceneObject(name);
    o.setParent(parent);
    const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    v.mesh = mesh;
    v.clearMaterials();
    // Its own copy, so one grain can fade without taking the rest with it.
    const own = material.clone();
    if (ramp !== null) {
      useRamp(own, ramp);
    }
    v.addMaterial(own);
    v.renderOrder = order;
    return o;
  }

  private materialOf(o: SceneObject): Material {
    return (o.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mainMaterial;
  }

  // ------------------------------------------------------------ starting

  /**
   * The camera stands in for the head.
   *
   * `bedFrame` is the frame the calibration step measured, and is how a real
   * session runs: the person sat looking along the bed once, and every step's
   * target is turned by that one frame. Left out, the session takes the frame
   * from wherever the head is pointing as it starts, which is what the preview's
   * direct start at a step for a test needs and what a run on the glasses must
   * not do.
   *
   * `guide` is hold rule 8: the step that drifted most last session and by how
   * much, or null for a first session.
   */
  startSession(
    side: string,
    startStep: number,
    headAware: boolean,
    bedFrame?: BedFrame | null,
    guide?: { step: number; drift_deg: number } | null,
  ): void {
    this.begin(
      side,
      startStep,
      headAware,
      MODE_DEVICE,
      null,
      0,
      1,
      -1,
      bedFrame === undefined ? null : bedFrame,
      guide === undefined ? null : guide,
    );
  }

  /**
   * A planted path stands in for the head, and the camera is turned to match.
   * `speed` is how many seconds of session time pass per second of real time;
   * `freezeAtS`, when it is not negative, stops the clock there and holds the
   * frame, so a capture does not have to race the timer.
   */
  startReplaySession(
    keyframes: readonly (readonly number[])[],
    startS: number,
    side: string,
    startStep: number,
    headAware: boolean,
    speed?: number,
    freezeAtS?: number,
    guide?: { step: number; drift_deg: number } | null,
  ): void {
    this.begin(
      side,
      startStep,
      headAware,
      MODE_REPLAY,
      keyframes,
      startS,
      speed === undefined ? this.replaySpeed : speed,
      freezeAtS === undefined ? this.freezeAtS : freezeAtS,
      null,
      guide === undefined ? null : guide,
    );
  }

  private begin(
    side: string,
    startStep: number,
    headAware: boolean,
    mode: string,
    keyframes: readonly (readonly number[])[] | null,
    startS: number,
    speed: number,
    freezeAtS: number,
    bedFrame: BedFrame | null,
    guide: { step: number; drift_deg: number } | null,
  ): void {
    this.side = side;
    this.headAware = headAware;
    this.mode = mode;
    this.instructions = instructionsFor(side);
    this.steps = stepsFromRows(stepRowsForSide(side));

    // A step outside the list is clamped and said so, rather than thrown: a
    // mistyped setting should not stop the session from running at all.
    const asked = Math.round(startStep);
    const step = Math.max(1, Math.min(this.steps.length, asked));
    if (step !== asked) {
      print(
        "[otohome] start step " +
          asked +
          " is outside 1 to " +
          this.steps.length +
          ": starting at " +
          step,
      );
    }
    this.rule = new HoldRule(this.steps, HOLD_RULE, headAware, step);

    this.headPose = new HeadPose(this.cameraObject, mode);
    if (mode === MODE_REPLAY && keyframes !== null) {
      this.headPose.setReplay(keyframes, startS);
    }
    // Which bed frame the targets are turned by. A replay's paths are written in
    // the bed frame itself, so it uses the identity; a real session uses the
    // frame the calibration step measured; only a test's direct start at a step
    // takes it from wherever the head is pointing now.
    if (mode === MODE_REPLAY) {
      this.headPose.calibrate();
      this.calibration = "replay-identity";
    } else if (bedFrame !== null) {
      this.headPose.setBedFrame(bedFrame);
      this.calibration = "look-along-bed";
    } else {
      this.headPose.calibrate();
      this.calibration = "at-start";
    }
    this.clock = new SessionClock(mode === MODE_REPLAY, getTime(), speed, freezeAtS);

    this.guideStep = guide === null ? 0 : guide.step;
    this.guideDeg = guide === null ? 0 : guide.drift_deg;
    this.guideDone = false;
    this.ticked = 0;
    this.spokenStep = 0;
    this.tenSaidStep = 0;
    this.holdStillSaidS = -1;

    // The tube for the ear being treated. Both were built at startup: this only
    // chooses which one is shown.
    if (this.depth && this.tubeRight !== null && this.tubeLeft !== null) {
      this.ringOpenVisual.mesh = side === "left" ? this.tubeLeft : this.tubeRight;
    }

    this.shownIndex = this.indexOfStep(step);
    this.shownSinceS = 0;
    this.closedAtS = null;
    this.lastState = "";
    this.lastMarkStep = 0;
    // The line and its cache start a session together, so the cache can never
    // hold back a write the Text actually needs.
    this.lastLine = "";
    this.line.text = "";
    this.lastFrame = null;
    this.ringStep = -1;
    this.stateLog = [];
    for (let i = 0; i < this.probes.length; i += 1) {
      this.probes[i].timerS = null;
    }
    this.resetGrains();
    this.running = true;

    print(
      "[otohome] t=0.00 session start side=" +
        side +
        " step=" +
        step +
        " mode=" +
        mode +
        " rule=" +
        (headAware ? "head-aware" : "timer-only") +
        " speed=" +
        fmt(mode === MODE_REPLAY ? speed : 1, 2) +
        " freeze=" +
        (mode === MODE_REPLAY && freezeAtS >= 0 ? fmt(freezeAtS, 2) : "off") +
        " calibration=" +
        this.calibration +
        " depth=" +
        (this.depth ? "on" : "off") +
        " guide=" +
        (this.guideStep > 0 ? "step" + this.guideStep + "@" + fmt(this.guideDeg, 0) + "deg" : "none"),
    );
  }

  /**
   * Stop pressed beside the ring, or the flow taking the session down. The ring,
   * its grains and the line go at once, and nothing is recorded: a session that
   * was stopped is not a session that was held.
   */
  stop(): void {
    if (!this.running) {
      return;
    }
    this.running = false;
    this.closedAtS = null;
    this.hideAll();
    this.setLine("");
    this.hideStopControl();
    if (this.sound !== null) {
      this.sound.silence();
    }
    if (this.mode === MODE_REPLAY) {
      this.headPose.endReplay();
    }
    print(
      "[otohome] t=" +
        fmt(this.clock === null ? 0 : this.clock.timeS, 2) +
        " session stopped by the Stop control",
    );
  }

  private indexOfStep(step: number): number {
    for (let i = 0; i < this.steps.length; i += 1) {
      if (this.steps[i].step === step) {
        return i;
      }
    }
    return 0;
  }

  private resetGrains(): void {
    for (let i = 0; i < this.grainAppearS.length; i += 1) {
      this.grainAppearS[i] = -1;
      this.grainFade[i] = 0;
      this.grainSettled[i] = false;
      this.grainShown[i] = false;
      this.grains[i].enabled = false;
    }
    this.ticked = 0;
  }

  // ------------------------------------------------------------ calibration

  /**
   * A head pose for the calibration step, before a session begins. The flow
   * samples it while the line reads "Look straight along the bed.", and once the
   * head has been still for a second it measures the bed frame off it and hands
   * that to startSession. begin() makes its own, so this one is only ever used
   * for the measuring.
   */
  beginCalibration(): HeadPose {
    const pose = new HeadPose(this.cameraObject, MODE_DEVICE);
    pose.forgetSamples();
    return pose;
  }

  // ------------------------------------------------------------ the flow's parts

  /**
   * The sounds and the Stop control, both built by the flow. A session run from
   * a LEAF scenario is handed neither, and runs silently with no Stop control.
   */
  attach(sound: Sound | null, stopCards: Cards | null, onStopPressed: (() => void) | null): void {
    this.sound = sound;
    this.stopCards = stopCards;
    this.onStopPressed = onStopPressed;
  }

  /**
   * Put the Stop control beside the ring: an outlined button 14 cm wide with a
   * Stone label, just below the ring at the ring's own 1.5 m, pressed with the
   * SIK far-field pinch.
   */
  showStopControl(label: string): void {
    if (this.stopCards === null) {
      return;
    }
    this.stopCards.showStopControl(
      "stop-control",
      label,
      this.ringCentreNow,
      this.ringFacing,
      STOP_BELOW_CM,
      STOP_WIDTH_CM,
      RING_DISTANCE_CM / 100,
    );
    this.stopShown = true;
  }

  hideStopControl(): void {
    if (this.stopCards !== null) {
      this.stopCards.hide();
    }
    this.stopShown = false;
  }

  /** The Stop control was pressed: end the session and tell the flow. */
  stopPressed(): void {
    this.stop();
    if (this.onStopPressed !== null) {
      this.onStopPressed();
    }
  }

  /**
   * What the record card draws and the memory keeps.
   *
   * The four positions are the ones the record draws, so step 5, the sit-up, is
   * not one of them and is never named as a position. The guide for the next
   * session is a different question, and hold rule 8 answers it over all five
   * steps: it comes from HoldRule's own nextSessionGuide, the same call the log
   * line prints, so the step the Lens guides and the step it reported can never
   * be two different steps.
   */
  sessionRecord(): SessionRecord {
    const held = [false, false, false, false];
    let driftPosition = 0;
    let driftCount = 0;
    let driftDeg = 0;
    const logs = this.getLogs();
    for (let i = 0; i < logs.length; i += 1) {
      const log = logs[i];
      if (log.step >= 1 && log.step <= 4 && log.completedS !== null) {
        held[log.step - 1] = true;
      }
      const d = log.largestDriftDeg;
      if (d !== null && d > driftDeg && log.step >= 1 && log.step <= 4) {
        driftDeg = d;
        driftPosition = log.step;
        driftCount = log.drifts.length;
      }
    }
    const guide = nextSessionGuide(logs);
    return {
      held: held,
      driftPosition: driftPosition,
      driftCount: driftCount,
      driftDeg: driftDeg,
      guideStep: guide === null ? 0 : guide.step,
      guideDeg: guide === null ? 0 : guide.drift_deg,
    };
  }

  // ------------------------------------------------------------ each frame

  /**
   * One rendered frame. The clock says which session times have come due: in
   * device mode the one current time, in replay mode every fixed step since the
   * last frame. The head pose and the rule run once per step, so the decisions
   * do not depend on the preview's frame rate, and the visuals are drawn once.
   */
  private onUpdate(): void {
    if (!this.running || this.rule === null || this.clock === null) {
      return;
    }
    const due = this.clock.tick(getTime());
    for (let i = 0; i < due.length; i += 1) {
      if (this.rule.complete) {
        break;
      }
      this.runStep(due[i]);
    }

    const t = this.clock.timeS;
    if (this.rule.complete) {
      this.drawClosing(t);
      return;
    }
    if (this.lastFrame !== null) {
      this.draw(t, this.lastFrame);
    }
  }

  /** One step of the clock: where the face is, and what the rule makes of it. */
  private runStep(t: number): void {
    if (this.rule === null) {
      return;
    }
    const face = this.headPose.update(t);
    const frame = this.rule.update(t, face);
    this.lastFrame = frame;

    for (let i = 0; i < this.probes.length; i += 1) {
      const p = this.probes[i];
      if (p.timerS === null && frame.step === p.step && t >= p.tS) {
        p.timerS = frame.timer_s === null ? 0 : frame.timer_s;
        print(
          "[otohome] t=" +
            fmt(t, 2) +
            " step=" +
            p.step +
            " timer at " +
            fmt(p.tS, 2) +
            " = " +
            fmt(p.timerS, 2),
        );
      }
    }

    if (frame.completed_step !== null) {
      const index = this.indexOfStep(frame.completed_step);
      const log = this.completedLog(frame.completed_step);
      print(
        "[otohome] t=" +
          fmt(t, 2) +
          " step=" +
          frame.completed_step +
          " completed hold=" +
          fmt(this.steps[index].holdS, 1) +
          "s error=" +
          fmt(frame.error_deg === null ? 0 : frame.error_deg, 1) +
          " count=" +
          this.grainCount(log === null ? 0 : log.timerS, this.steps[index].holdS),
      );
      // The closing ring belongs to the step that just completed, whichever step
      // was on screen before: a close cut short must not leave the wrong ring.
      this.shownIndex = index;
      this.closedAtS = t;
      if (this.sound !== null) {
        this.sound.chime();
      }
    }
  }

  private completedLog(step: number): StepLog | null {
    if (this.rule === null) {
      return null;
    }
    for (let i = this.rule.logs.length - 1; i >= 0; i -= 1) {
      if (this.rule.logs[i].step === step && this.rule.logs[i].completedS !== null) {
        return this.rule.logs[i];
      }
    }
    return null;
  }

  // ------------------------------------------------------------ drawing

  private draw(t: number, frame: Frame): void {
    // While a ring closes, the shown step lags the rule's current step. The rule
    // keeps running through the close, because the control set's timings depend
    // on it, so the next step's Hold still or Counting can be under way behind
    // the closed ring. When that happens the close is cut short and the next
    // ring appears at once, rather than its grains piling up out of sight.
    if (this.closedAtS !== null) {
      const timeUp = t - this.closedAtS >= DONE_HOLD_S + FADE_S;
      const nextUnderWay =
        frame.completed_step === null && this.stateOf(frame) !== STATE_FIND;
      if (timeUp || nextUnderWay) {
        this.closedAtS = null;
        this.shownIndex = this.indexOfStep(frame.step === null ? 0 : frame.step);
        this.shownSinceS = t;
        this.resetGrains();
      }
    }

    const closing = this.closedAtS !== null;
    const step = this.steps[this.shownIndex];
    const state = closing ? STATE_DONE : this.stateOf(frame);

    const alpha = closing
      ? this.closingAlpha(t)
      : Math.min(1, (t - this.shownSinceS) / FADE_S);
    // Off target after the count began, only the ring and its grains dim. The
    // trail is what points the way back, so it stays at full strength.
    const dim = state === STATE_MOVED ? MOVED_OPACITY : 1;

    // The extra guide ends the moment the face reaches the ring, and does not
    // come back for that step.
    if (this.guideStep === step.step && state !== STATE_FIND) {
      this.guideDone = true;
    }
    const guiding = this.guideStep === step.step && !this.guideDone && !closing;

    const timer = closing ? step.holdS : frame.timer_s === null ? 0 : frame.timer_s;
    this.placeRing(step, state, alpha * dim, t, timer);
    const trailOn = this.placeTrail(step, state, alpha, guiding);
    this.setLine(guiding ? LINE_GUIDE : this.lineFor(step, state, timer, t));
    this.speak(step, state, guiding, timer, t);

    // A mark is a step and a state, so it is written when either changes. As a
    // plain timer every step is Counting from its first frame, and a mark for
    // the state alone would say nothing of steps 2 to 5 ever being shown.
    if (state !== this.lastState || step.step !== this.lastMarkStep) {
      print(
        "[otohome] t=" +
          fmt(t, 2) +
          " step=" +
          step.step +
          " state=" +
          state +
          " error=" +
          fmt(frame.error_deg === null ? 0 : frame.error_deg, 1) +
          " count=" +
          this.grainCount(frame.timer_s === null ? 0 : frame.timer_s, step.holdS) +
          " trail=" +
          (trailOn ? "on" : "off"),
      );
      this.stateLog.push({ tS: t, step: step.step, state: state, trail: trailOn });
      this.lastState = state;
      this.lastMarkStep = step.step;
    }
  }

  /** The session is over: let the last ring close and fade, then clear. */
  private drawClosing(t: number): void {
    if (this.closedAtS === null) {
      this.hideAll();
      this.setLine("");
      this.running = false;
      this.hideStopControl();
      if (this.sound !== null) {
        this.sound.silence();
      }
      // The replay turned device tracking off to drive the camera itself. It
      // goes back on here, or the next device session would have a dead camera.
      const tracking = this.mode === MODE_REPLAY ? this.headPose.endReplay() : true;
      print(
        "[otohome] t=" +
          fmt(t, 2) +
          " session complete tracking=" +
          (tracking ? "on" : "no component"),
      );
      return;
    }
    if (t - this.closedAtS >= DONE_HOLD_S + FADE_S) {
      this.closedAtS = null;
      return;
    }
    const step = this.steps[this.shownIndex];
    const opacity = this.closingAlpha(t);
    this.placeRing(step, STATE_DONE, opacity, t, step.holdS);
    this.placeTrail(step, STATE_DONE, 0);
    this.setLine(t - this.closedAtS < DONE_HOLD_S ? LINE_DONE : "");
  }

  private closingAlpha(t: number): number {
    const dt = t - (this.closedAtS === null ? t : this.closedAtS);
    if (dt < DONE_HOLD_S) {
      return 1;
    }
    return Math.max(0, 1 - (dt - DONE_HOLD_S) / FADE_S);
  }

  private stateOf(frame: Frame): string {
    if (frame.running) {
      return STATE_COUNTING;
    }
    if (frame.on_target) {
      return STATE_HOLD_STILL;
    }
    if (frame.timer_s !== null && frame.timer_s > 0) {
      return STATE_MOVED;
    }
    return STATE_FIND;
  }

  private grainCount(timerS: number, holdS: number): number {
    const n = Math.floor(timerS + 1e-9);
    return Math.max(0, Math.min(Math.min(n, GRAIN_SPOTS.length), Math.floor(holdS + 1e-9)));
  }

  /**
   * The ring keeps a direction, not a point in the room: every frame it sits
   * 1.5 m from the head along the step's target direction, facing the head.
   */
  private placeRing(
    step: Step,
    state: string,
    opacity: number,
    t: number,
    timerS: number,
  ): void {
    // The direction and the roll only change when the step does: the bed frame
    // is fixed at calibration, so they are worked out once per step.
    if (this.ringStep !== step.step) {
      const dir = this.headPose.bedToWorld(step.faceDir).normalize();
      this.ringOffset = dir.uniformScale(RING_DISTANCE_CM);
      this.ringFacing = quat.lookAt(dir.uniformScale(-1), WORLD_UP);
      // The gap turns 45 degrees from the room's up toward the ear being treated:
      // clockwise as the wearer sees it for a right ear, which is negative about
      // the quad's own +Z because that axis points back at the head. A tube is
      // not turned here: its gap is built into it at that angle (Logic/Solid.ts),
      // so that it is lit by the room's up and does not carry its light round.
      if (this.depth) {
        this.ringRolled = this.ringFacing;
      } else {
        const gapSign = this.side === "left" ? 1 : -1;
        this.ringRolled = this.ringFacing.multiply(
          quat.angleAxis(gapSign * GAP_FROM_UP_DEG * DEG, QUAD_FACE),
        );
      }
      this.ringStep = step.step;
    }

    const centre = this.headPose.headPosition().add(this.ringOffset);
    const closed = state === STATE_DONE;
    const lit = opacity > MIN_ALPHA;
    this.setQuad(this.ringOpen, centre, this.ringRolled, !closed && lit);
    this.setQuad(this.ringClosed, centre, this.ringRolled, closed && lit);
    this.setTint(this.ringOpenTint, opacity);
    this.setTint(this.ringClosedTint, opacity);
    this.ringCentreNow = centre;

    // The Stop control rides with the ring, just below it at the ring's own
    // distance, so it is in reach of a far-field pinch wherever the head is.
    if (this.stopCards !== null && this.stopShown) {
      this.stopCards.moveTo(centre, this.ringFacing);
    }

    // The grains keep the room's up as their y axis, so the pile lies level.
    const gt = this.grainsRoot.getTransform();
    gt.setWorldPosition(centre);
    gt.setWorldRotation(this.ringFacing);

    const shown = this.grainCount(timerS, step.holdS);
    const on = opacity > 0;
    for (let i = 0; i < this.grains.length; i += 1) {
      if (i >= shown) {
        if (this.grainShown[i]) {
          this.grains[i].enabled = false;
          this.grainShown[i] = false;
        }
        continue;
      }
      if (this.grainAppearS[i] < 0) {
        // A grain's fade runs from the session time its second passed, not
        // from the frame that happened to draw it first: for a ring that is
        // closing that is the moment the hold completed, and otherwise it is
        // as long ago as the timer has run past the grain's own second. At one
        // frame a sixtieth of a second apart the two are the same. A replay
        // runs several seconds of session to the second, and there the frame
        // could come most of a fade late, which left the newest grain of a
        // frozen frame as faint as the frame rate happened to make it.
        const since =
          closed && this.closedAtS !== null
            ? this.closedAtS
            : t - Math.max(0, timerS - (i + 1));
        this.grainAppearS[i] = Math.min(t, since);
      }
      // One soft tick per grain, from the ring's place. Nothing sounds while the
      // count waits, because no new grain settles then.
      if (i >= this.ticked) {
        this.ticked = i + 1;
        if (this.sound !== null && opacity > 0) {
          this.sound.tick(centre);
        }
      }
      const p = Math.max(0, Math.min(1, (t - this.grainAppearS[i]) / GRAIN_FADE_S));
      this.grainFade[i] = p;
      // A grain is not on screen until it has some light in it. Enabled at an
      // alpha of zero it draws as a dark shape for the first frame of its fade,
      // which on an additive display is a hole in the room.
      const visible = on && opacity * p > MIN_ALPHA;
      if (this.grainShown[i] !== visible) {
        this.grains[i].enabled = visible;
        this.grainShown[i] = visible;
      }
      // A grain settles once and then stays put: no transform write per frame.
      if (!this.grainSettled[i]) {
        const spot = GRAIN_SPOTS[i];
        this.grains[i]
          .getTransform()
          .setLocalPosition(
            new vec3(
              spot.x * INNER_RADIUS_CM,
              spot.y * INNER_RADIUS_CM + GRAIN_SETTLE_CM * (1 - p),
              this.grainForwardCm,
            ),
          );
        this.grainSettled[i] = p >= 1;
      }
      this.setTint(this.grainTint[i], opacity * p);
    }
  }

  /**
   * Three grains in a short straight trail from the centre of the view toward the
   * ring, fixed to the view. Only while the face is off the ring, never while the
   * count runs. Returns whether the trail is on screen.
   *
   * `guiding` is hold rule 8's extra guide on the step that drifted most last
   * session: the trail is shown from the moment that step begins, and it leads
   * from where the previous ring was toward this one rather than from the centre
   * of the view (visual-spec.md 6).
   */
  private placeTrail(
    step: Step,
    state: string,
    opacity: number,
    guiding?: boolean,
  ): boolean {
    const guide = guiding === true;
    const show = (guide || state === STATE_FIND || state === STATE_MOVED) && opacity > MIN_ALPHA;
    if (!show) {
      return this.hideTrail();
    }
    const camRot = this.cameraObject.getTransform().getWorldRotation().invert();
    const dirWorld = this.headPose.bedToWorld(step.faceDir).normalize();
    const dirCam = camRot.multiplyVec3(dirWorld);

    // Where the trail starts: the centre of the view normally, and the previous
    // ring's place while the extra guide is up.
    let fromX = 0;
    let fromY = 0;
    if (guide) {
      const before = this.steps[Math.max(0, this.indexOfStep(step.step) - 1)];
      const fromCam = camRot.multiplyVec3(
        this.headPose.bedToWorld(before.faceDir).normalize(),
      );
      const fromLen = Math.sqrt(fromCam.x * fromCam.x + fromCam.y * fromCam.y);
      if (fromLen > 1e-4 && before.step !== step.step) {
        const r = RING_DISTANCE_CM * Math.tan(TRAIL_DEG[0] * DEG);
        fromX = (fromCam.x / fromLen) * r;
        fromY = (fromCam.y / fromLen) * r;
      }
    }

    const len = Math.sqrt(
      (dirCam.x - fromX) * (dirCam.x - fromX) + (dirCam.y - fromY) * (dirCam.y - fromY),
    );
    if (len < 1e-4) {
      return this.hideTrail(); // the ring is dead ahead: there is no way to point
    }
    const nx = (dirCam.x - fromX) / len;
    const ny = (dirCam.y - fromY) / len;
    // Shortened where the line of text is in the way, so the last grain never
    // comes within a grain's height of it (Logic/Trail.ts).
    const spots = trailSpots(fromX, fromY, nx, ny, RING_DISTANCE_CM, GRAIN_QUAD_H_CM);
    for (let i = 0; i < this.trail.length; i += 1) {
      this.trail[i]
        .getTransform()
        .setLocalPosition(new vec3(spots[i][0], spots[i][1], -RING_DISTANCE_CM));
      this.setTint(this.trailTint[i], opacity);
    }
    if (!this.trailShown) {
      for (let i = 0; i < this.trail.length; i += 1) {
        this.trail[i].enabled = true;
      }
      this.trailShown = true;
    }
    return true;
  }

  private hideTrail(): boolean {
    if (this.trailShown) {
      for (let i = 0; i < this.trail.length; i += 1) {
        this.trail[i].enabled = false;
      }
      this.trailShown = false;
    }
    return false;
  }

  private setQuad(o: SceneObject, centre: vec3, rot: quat, on: boolean): void {
    o.enabled = on;
    if (!on) {
      return;
    }
    const tr = o.getTransform();
    tr.setWorldPosition(centre);
    tr.setWorldRotation(rot);
  }

  private lineFor(step: Step, state: string, timerS: number, t: number): string {
    if (state === STATE_DONE) {
      if (this.closedAtS !== null && t - this.closedAtS < DONE_HOLD_S) {
        return LINE_DONE;
      }
      const next = this.rule === null ? null : this.rule.current;
      return next === null ? "" : this.instructionFor(next);
    }
    if (state === STATE_COUNTING) {
      const left = Math.max(1, Math.ceil(step.holdS - timerS));
      return secondsLeftLine(step.holdS - timerS);
    }
    if (state === STATE_HOLD_STILL) {
      return LINE_HOLD_STILL;
    }
    if (state === STATE_MOVED) {
      return LINE_MOVED;
    }
    return this.instructionFor(step);
  }

  private instructionFor(step: Step): string {
    const i = step.step - 1;
    return i >= 0 && i < this.instructions.length ? this.instructions[i] : "";
  }

  private hideAll(): void {
    this.ringOpen.enabled = false;
    this.ringClosed.enabled = false;
    for (let i = 0; i < this.grains.length; i += 1) {
      this.grains[i].enabled = false;
      this.grainShown[i] = false;
    }
    this.hideTrail();
  }

  // ------------------------------------------------------------ speaking

  /**
   * Say one line: write it to the log, keep it for the scenarios, and play its
   * clip where it has one. The log line is written whether or not there is a
   * clip, or any sound at all, so what was said and in what order can be
   * checked with no audio.
   *
   * `from` is where the line comes from. Null is straight ahead of the head,
   * for a line said before there is a ring.
   */
  say(id: string, from: vec3 | null, step?: number): void {
    const tS = this.running && this.clock !== null ? this.clock.timeS : -1;
    this.said.push({ tS: tS, step: step === undefined ? 0 : step, id: id });
    print("[otohome] say " + id);
    if (this.sound !== null) {
      this.sound.say(id, from === null ? this.aheadOfHead() : from);
    }
  }

  /** A point 1.5 m straight ahead of the head, where the ring's distance is. */
  private aheadOfHead(): vec3 {
    const head = this.cameraObject.getTransform();
    const forward = head.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    return head.getWorldPosition().add(forward.uniformScale(RING_DISTANCE_CM));
  }

  /**
   * What is said this frame, if anything (visual-spec.md 8, the Spoken
   * column). Every line comes from where the ring is, as the tick does, so it
   * also says where the ring is.
   *
   *  - The step's own line, once, when its ring first shows. On the step that
   *    drifted most last session the line on screen is the guide's, so the
   *    guide's line is what is said, in place of the step's own.
   *  - "Hold still." on entering Hold still, and not again within 4 seconds.
   *  - "You moved. The count has waited for you." on entering Moved.
   *  - "Ten seconds left." once, when a 30 second hold has 10 seconds left.
   *    The 5 second settle at step 1 never has that long, so it is never said
   *    there.
   *
   * A new line stops the one before it (Sound.ts), so these are simply said in
   * the order they come due.
   */
  private speak(step: Step, state: string, guiding: boolean, timerS: number, t: number): void {
    if (state !== STATE_DONE && this.spokenStep !== step.step) {
      this.spokenStep = step.step;
      this.say(
        guiding ? SAY_GUIDE : instructionSayId(step.step, this.side),
        this.ringCentreNow,
        step.step,
      );
    }
    if (state !== this.lastState) {
      if (state === STATE_HOLD_STILL) {
        if (this.holdStillSaidS < 0 || t - this.holdStillSaidS >= HOLD_STILL_AGAIN_S) {
          this.holdStillSaidS = t;
          this.say(SAY_HOLD_STILL, this.ringCentreNow, step.step);
        }
      } else if (state === STATE_MOVED) {
        this.say(SAY_MOVED, this.ringCentreNow, step.step);
      }
    }
    if (
      state === STATE_COUNTING &&
      step.holdS > TEN_LEFT_S &&
      step.holdS - timerS <= TEN_LEFT_S &&
      this.tenSaidStep !== step.step
    ) {
      this.tenSaidStep = step.step;
      this.say(SAY_TEN_SECONDS, this.ringCentreNow, step.step);
    }
  }

  // ------------------------------------------------------------ for the tests

  /** Every line said since the list was last cleared, in order. */
  getSaid(): SaidMark[] {
    return this.said;
  }

  /** Forget what has been said, so a scenario reads only its own session's lines. */
  clearSaid(): void {
    this.said = [];
  }

  /** How long a step's hold is, in seconds, or 0 for a step the session does not have. */
  stepHoldS(step: number): number {
    for (let i = 0; i < this.steps.length; i += 1) {
      if (this.steps[i].step === step) {
        return this.steps[i].holdS;
      }
    }
    return 0;
  }

  isRunning(): boolean {
    return this.running;
  }

  /** The one line as it reads now. */
  getLine(): string {
    return this.lastLine;
  }

  isTrailShown(): boolean {
    return this.trailShown;
  }

  /** The step whose ring is on screen, which lags the rule while a ring closes. */
  shownStep(): number {
    return this.shownIndex < this.steps.length ? this.steps[this.shownIndex].step : 0;
  }

  /** True while any part of the ring is drawn. */
  ringVisible(): boolean {
    return this.ringOpen.enabled || this.ringClosed.enabled;
  }

  /** How many grains are settled in the ring, which is the count made visible. */
  grainsShown(): number {
    let n = 0;
    for (let i = 0; i < this.grainShown.length; i += 1) {
      if (this.grainShown[i]) {
        n += 1;
      }
    }
    return n;
  }

  /**
   * How far through its fade the faintest grain on screen is, 0 to 1, and 1
   * where none is shown. A frame held for a capture says this, so a grain
   * caught part-way in is seen in the log before it is seen in the picture.
   */
  faintestGrain(): number {
    let least = 1;
    for (let i = 0; i < this.grainShown.length; i += 1) {
      if (this.grainShown[i] && this.grainFade[i] < least) {
        least = this.grainFade[i];
      }
    }
    return least;
  }

  /** Where the three trail grains sit in the view, for a capture's log line. */
  trailLowestCm(): number {
    let least = 0;
    for (let i = 0; i < this.trail.length; i += 1) {
      least = Math.min(least, this.trail[i].getTransform().getLocalPosition().y);
    }
    return least;
  }

  /** True while the Stop control is up beside the ring. */
  isStopControlShown(): boolean {
    return this.stopShown;
  }

  /**
   * Where the face has to point at each step, in the bed frame, so a scenario
   * can check that the ear the clinician set is the ear being guided.
   */
  stepTargets(): number[][] {
    const out: number[][] = [];
    for (let i = 0; i < this.steps.length; i += 1) {
      const d = this.steps[i].faceDir;
      out.push([d[0], d[1], d[2]]);
    }
    return out;
  }

  /** The ear this session is running, as the clinician set it. */
  sideNow(): string {
    return this.side;
  }

  /** Hold rule 8's extra guide for this session, or null where there is none. */
  guideNow(): { step: number; drift_deg: number } | null {
    return this.guideStep > 0 ? { step: this.guideStep, drift_deg: this.guideDeg } : null;
  }

  whichCalibration(): string {
    return this.calibration;
  }

  isComplete(): boolean {
    return this.rule !== null && this.rule.complete;
  }

  getLogs(): StepLog[] {
    return this.rule === null ? [] : this.rule.logs;
  }

  getFrame(): Frame | null {
    return this.lastFrame;
  }

  getState(): string {
    return this.lastState;
  }

  /** Every state the session passed through, in order, with the trail's state. */
  getStateLog(): StateMark[] {
    return this.stateLog;
  }

  /** Ask for the hold timer's value at a session time, for timer_at. */
  setTimerProbes(probes: readonly (readonly number[])[]): void {
    this.probes = [];
    for (let i = 0; i < probes.length; i += 1) {
      this.probes.push({ step: probes[i][0], tS: probes[i][1], timerS: null });
    }
  }

  getTimerProbes(): TimerProbe[] {
    return this.probes;
  }

  getSessionTimeS(): number {
    return this.clock === null ? 0 : this.clock.timeS;
  }

  /** Frames the clock had to cap, and the session seconds the cap dropped. */
  getStalls(): number[] {
    return this.clock === null ? [0, 0] : [this.clock.stalls, this.clock.stalledS];
  }

  isFrozen(): boolean {
    return this.clock !== null && this.clock.frozen;
  }
}

function fmt(n: number, places: number): string {
  const p = Math.pow(10, places);
  const v = Math.round(n * p) / p;
  let s = v.toString();
  if (places > 0) {
    const dot = s.indexOf(".");
    if (dot < 0) {
      s = s + ".";
      for (let i = 0; i < places; i += 1) {
        s = s + "0";
      }
    } else {
      for (let i = s.length - dot - 1; i < places; i += 1) {
        s = s + "0";
      }
    }
  }
  return s;
}
