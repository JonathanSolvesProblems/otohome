// One Epley session: the ring for the current step, the grains that settle while
// the hold counts, the line of text, and the trail that points the way back.
//
// The decisions all belong to HoldRule.ts, which is the port of
// tools/holdrule/hold_rule.py that tests/unit/holdrule.test.mjs checks against
// the reference results. This file only draws what the rule reports and moves to
// the next step when the rule says a hold is done. Sizes, colours and wording are
// devpost/visual-spec.md sections 4 to 8.
//
// Settled in the preview before anything was built on it:
//  - quat.lookAt(forward, up) turns the object's local +Z onto `forward`.
//  - the plane mesh preset lies in its own XZ plane, so the quad here is built
//    with MeshBuilder in XY with its face along +Z and its own UVs.
//  - a Text at world scale is `size / 43.886` cm per em, so 24 dmm (3.6 cm at
//    1.5 m) is size 158.

import { Frame, HoldRule, Step, StepLog, stepsFromRows } from "./Logic/HoldRule";
import { HOLD_RULE, stepRowsForSide } from "./Logic/Targets";
import { GRAIN_LENGTH, GRAIN_SPOTS, INNER_RADIUS_OVER_OUTER } from "./Logic/GrainLayout";
import { SessionClock } from "./Logic/SessionClock";
import { HeadPose, MODE_DEVICE, MODE_REPLAY } from "./HeadPose";

const DEG = Math.PI / 180;

/** Allocated once: the room's up, the quad's own face axis, and a unit scale. */
const WORLD_UP = new vec3(0, 1, 0);
const QUAD_FACE = new vec3(0, 0, 1);
const UNIT_SCALE = new vec3(1, 1, 1);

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

/** 24 dmm, which is 3.6 cm of em square at 1.5 m. */
const TEXT_SIZE = 158;
/** The line sits this far below the centre of the view. */
const TEXT_BELOW_DEG = 9;
/** The gap sits this far from the room's up, toward the ear being treated. */
const GAP_FROM_UP_DEG = 45;

/** The closed ring stays this long, then fades over FADE_S. */
const DONE_HOLD_S = 1.5;
const FADE_S = 0.25;
/** A grain fades in over this long while settling GRAIN_SETTLE_CM downward. */
const GRAIN_FADE_S = 0.2;
const GRAIN_SETTLE_CM = 0.4;
/** The three trail grains, in degrees from the centre of the view. */
const TRAIL_DEG = [3, 5.5, 8];
/** Off target after the count began: the one dimmed state. */
const MOVED_OPACITY = 0.5;

const CALCEIN = new vec3(0.5765, 0.9098, 0.4);
const STONE = new vec3(0.902, 0.9098, 0.8627);

// ---------------------------------------------------------------- words

const STATE_FIND = "Find";
const STATE_HOLD_STILL = "Hold still";
const STATE_COUNTING = "Counting";
const STATE_MOVED = "Moved";
const STATE_DONE = "Done";

const INSTRUCTION_RIGHT = [
  "Turn your head right.",
  "Lie back. Find the ring.",
  "Turn your head left.",
  "Roll onto your left side.",
  "Sit up slowly.",
];

const INSTRUCTION_LEFT = [
  "Turn your head left.",
  "Lie back. Find the ring.",
  "Turn your head right.",
  "Roll onto your right side.",
  "Sit up slowly.",
];

// ---------------------------------------------------------------- the quad

/**
 * One unit quad in XY, face along +Z. The plane mesh preset lies in XZ and its UV
 * frame is turned against its axes, so the Lens builds its own and leaves nothing
 * to guess. Checked in the preview: v runs bottom to top, so the texture's top
 * edge is v = 1 and the ring's gap, drawn gap-up, comes out up.
 */
function buildQuad(): RenderMesh {
  const builder = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3 },
    { name: "texture0", components: 2 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;
  builder.appendVerticesInterleaved([
    -0.5, -0.5, 0, 0, 0, 1, 0, 0,
    0.5, -0.5, 0, 0, 0, 1, 1, 0,
    -0.5, 0.5, 0, 0, 0, 1, 0, 1,
    0.5, 0.5, 0, 0, 0, 1, 1, 1,
  ]);
  builder.appendIndices([0, 1, 2, 2, 1, 3]);
  builder.updateMesh();
  return builder.getMesh();
}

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

  private quad!: RenderMesh;
  private headPose!: HeadPose;
  private rule: HoldRule | null = null;
  private clock: SessionClock | null = null;
  private mode = MODE_DEVICE;
  private steps: Step[] = [];
  private instructions: string[] = INSTRUCTION_RIGHT;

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
  private grainShown: boolean[] = [];
  private grainSettled: boolean[] = [];
  private trailShown = false;
  private lastState = "";
  private lastLine = "";

  /** The ring's direction and roll, which only change when the step does. */
  private ringStep = -1;
  private ringOffset = vec3.zero();
  private ringFacing = quat.quatIdentity();
  private ringRolled = quat.quatIdentity();

  private stateLog: StateMark[] = [];
  private probes: TimerProbe[] = [];

  // ------------------------------------------------------------ lifecycle

  onAwake(): void {
    this.quad = buildQuad();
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
    this.ringRoot = global.scene.createSceneObject("Otohome Ring");
    this.ringOpen = this.quadObject("Ring open", this.ringRoot, this.ringOpenMat, 10);
    this.ringOpenTint = this.addTint(this.materialOf(this.ringOpen), CALCEIN);
    this.ringClosed = this.quadObject("Ring closed", this.ringRoot, this.ringClosedMat, 10);
    this.ringClosedTint = this.addTint(this.materialOf(this.ringClosed), CALCEIN);
    const ringScale = new vec3(RING_QUAD_CM, RING_QUAD_CM, 1);
    this.ringOpen.getTransform().setLocalScale(ringScale);
    this.ringClosed.getTransform().setLocalScale(ringScale);

    // The grains are not turned with the ring's gap: their own frame keeps the
    // room's up as its y axis, so the pile lies level.
    this.grainsRoot = global.scene.createSceneObject("Otohome Grains");
    this.grainsRoot.getTransform().setWorldScale(UNIT_SCALE);
    const grainScale = new vec3(GRAIN_QUAD_W_CM, GRAIN_QUAD_H_CM, 1);
    for (let i = 0; i < GRAIN_SPOTS.length; i += 1) {
      const g = this.quadObject("Grain " + (i + 1), this.grainsRoot, this.grainMat, 11);
      const gt = g.getTransform();
      gt.setLocalScale(grainScale);
      gt.setLocalRotation(quat.quatIdentity());
      this.grains.push(g);
      this.grainTint.push(this.addTint(this.materialOf(g), CALCEIN));
      this.grainAppearS.push(-1);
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

    const trailScale = new vec3(GRAIN_QUAD_W_CM, GRAIN_QUAD_H_CM, 1);
    for (let i = 0; i < TRAIL_DEG.length; i += 1) {
      const g = this.quadObject("Trail " + (i + 1), view, this.trailMat, 12);
      const tt = g.getTransform();
      tt.setLocalScale(trailScale);
      tt.setLocalRotation(quat.quatIdentity());
      this.trail.push(g);
      this.trailTint.push(this.addTint(this.materialOf(g), STONE));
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

  private setLine(text: string): void {
    if (text === this.lastLine) {
      return;
    }
    this.lastLine = text;
    this.line.text = text;
  }

  private quadObject(
    name: string,
    parent: SceneObject,
    material: Material,
    order: number,
  ): SceneObject {
    const o = global.scene.createSceneObject(name);
    o.setParent(parent);
    const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
    v.mesh = this.quad;
    v.clearMaterials();
    // Its own copy, so one grain can fade without taking the rest with it.
    v.addMaterial(material.clone());
    v.renderOrder = order;
    return o;
  }

  private materialOf(o: SceneObject): Material {
    return (o.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mainMaterial;
  }

  // ------------------------------------------------------------ starting

  /** The camera stands in for the head. */
  startSession(side: string, startStep: number, headAware: boolean): void {
    this.begin(side, startStep, headAware, MODE_DEVICE, null, 0, 1, -1);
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
  ): void {
    this.side = side;
    this.headAware = headAware;
    this.mode = mode;
    this.instructions = side === "left" ? INSTRUCTION_LEFT : INSTRUCTION_RIGHT;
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
    this.headPose.calibrate();
    this.clock = new SessionClock(mode === MODE_REPLAY, getTime(), speed, freezeAtS);

    this.shownIndex = this.indexOfStep(step);
    this.shownSinceS = 0;
    this.closedAtS = null;
    this.lastState = "";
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
        (mode === MODE_REPLAY && freezeAtS >= 0 ? fmt(freezeAtS, 2) : "off"),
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
      this.grainSettled[i] = false;
      this.grainShown[i] = false;
      this.grains[i].enabled = false;
    }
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

    const timer = closing ? step.holdS : frame.timer_s === null ? 0 : frame.timer_s;
    this.placeRing(step, state, alpha * dim, t, timer);
    const trailOn = this.placeTrail(step, state, alpha);
    this.setLine(this.lineFor(step, state, timer, t));

    if (state !== this.lastState) {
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
    }
  }

  /** The session is over: let the last ring close and fade, then clear. */
  private drawClosing(t: number): void {
    if (this.closedAtS === null) {
      this.hideAll();
      this.setLine("");
      this.running = false;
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
    this.setLine(t - this.closedAtS < DONE_HOLD_S ? "Done." : "");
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
      // the quad's own +Z because that axis points back at the head.
      const gapSign = this.side === "left" ? 1 : -1;
      this.ringRolled = this.ringFacing.multiply(
        quat.angleAxis(gapSign * GAP_FROM_UP_DEG * DEG, QUAD_FACE),
      );
      this.ringStep = step.step;
    }

    const centre = this.headPose.headPosition().add(this.ringOffset);
    const closed = state === STATE_DONE;
    this.setQuad(this.ringOpen, centre, this.ringRolled, !closed && opacity > 0);
    this.setQuad(this.ringClosed, centre, this.ringRolled, closed && opacity > 0);
    this.setTint(this.ringOpenTint, opacity);
    this.setTint(this.ringClosedTint, opacity);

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
        this.grainAppearS[i] = t;
      }
      if (this.grainShown[i] !== on) {
        this.grains[i].enabled = on;
        this.grainShown[i] = on;
      }
      const p = Math.max(0, Math.min(1, (t - this.grainAppearS[i]) / GRAIN_FADE_S));
      // A grain settles once and then stays put: no transform write per frame.
      if (!this.grainSettled[i]) {
        const spot = GRAIN_SPOTS[i];
        this.grains[i]
          .getTransform()
          .setLocalPosition(
            new vec3(
              spot.x * INNER_RADIUS_CM,
              spot.y * INNER_RADIUS_CM + GRAIN_SETTLE_CM * (1 - p),
              0.5,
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
   */
  private placeTrail(step: Step, state: string, opacity: number): boolean {
    const show = (state === STATE_FIND || state === STATE_MOVED) && opacity > 0;
    if (!show) {
      return this.hideTrail();
    }
    const dirWorld = this.headPose.bedToWorld(step.faceDir).normalize();
    const camRot = this.cameraObject.getTransform().getWorldRotation();
    const dirCam = camRot.invert().multiplyVec3(dirWorld);
    const len = Math.sqrt(dirCam.x * dirCam.x + dirCam.y * dirCam.y);
    if (len < 1e-4) {
      return this.hideTrail(); // the ring is dead ahead: there is no way to point
    }
    const nx = dirCam.x / len;
    const ny = dirCam.y / len;
    for (let i = 0; i < this.trail.length; i += 1) {
      const r = RING_DISTANCE_CM * Math.tan(TRAIL_DEG[i] * DEG);
      this.trail[i]
        .getTransform()
        .setLocalPosition(new vec3(nx * r, ny * r, -RING_DISTANCE_CM));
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
        return "Done.";
      }
      const next = this.rule === null ? null : this.rule.current;
      return next === null ? "" : this.instructionFor(next);
    }
    if (state === STATE_COUNTING) {
      const left = Math.max(1, Math.ceil(step.holdS - timerS));
      return left === 1 ? "1 second left." : left + " seconds left.";
    }
    if (state === STATE_HOLD_STILL) {
      return "Hold still.";
    }
    if (state === STATE_MOVED) {
      return "You moved. The count has waited.";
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

  // ------------------------------------------------------------ for the tests

  isRunning(): boolean {
    return this.running;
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
