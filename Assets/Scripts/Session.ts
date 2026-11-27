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
import { HeadPose, MODE_DEVICE, MODE_REPLAY } from "./HeadPose";

const DEG = Math.PI / 180;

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

  private quad!: RenderMesh;
  private headPose!: HeadPose;
  private rule: HoldRule | null = null;
  private steps: Step[] = [];
  private instructions: string[] = INSTRUCTION_RIGHT;

  private ringRoot!: SceneObject;
  private ringOpen!: SceneObject;
  private ringClosed!: SceneObject;
  private ringOpenMatI!: Material;
  private ringClosedMatI!: Material;
  private grainsRoot!: SceneObject;
  private grains: SceneObject[] = [];
  private grainMats: Material[] = [];
  private line!: Text;
  private trail: SceneObject[] = [];
  private trailMats: Material[] = [];

  private running = false;
  private startedAtS = 0;
  private lastFrame: Frame | null = null;

  /** The step whose ring is on screen, which lags the rule while a ring closes. */
  private shownIndex = 0;
  private shownSinceS = 0;
  private closedAtS: number | null = null;
  private grainAppearS: number[] = [];
  private lastState = "";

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
    this.ringOpenMatI = this.materialOf(this.ringOpen);
    this.ringClosed = this.quadObject("Ring closed", this.ringRoot, this.ringClosedMat, 10);
    this.ringClosedMatI = this.materialOf(this.ringClosed);
    const ringScale = new vec3(RING_QUAD_CM, RING_QUAD_CM, 1);
    this.ringOpen.getTransform().setLocalScale(ringScale);
    this.ringClosed.getTransform().setLocalScale(ringScale);

    // The grains are not turned with the ring's gap: their own frame keeps the
    // room's up as its y axis, so the pile lies level.
    this.grainsRoot = global.scene.createSceneObject("Otohome Grains");
    for (let i = 0; i < GRAIN_SPOTS.length; i += 1) {
      const g = this.quadObject("Grain " + (i + 1), this.grainsRoot, this.grainMat, 11);
      g.getTransform().setLocalScale(new vec3(GRAIN_QUAD_W_CM, GRAIN_QUAD_H_CM, 1));
      this.grains.push(g);
      this.grainMats.push(this.materialOf(g));
      this.grainAppearS.push(-1);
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

    for (let i = 0; i < TRAIL_DEG.length; i += 1) {
      const g = this.quadObject("Trail " + (i + 1), view, this.trailMat, 12);
      g.getTransform().setLocalScale(new vec3(GRAIN_QUAD_W_CM, GRAIN_QUAD_H_CM, 1));
      this.trail.push(g);
      this.trailMats.push(this.materialOf(g));
    }

    this.hideAll();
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
    this.begin(side, startStep, headAware, MODE_DEVICE, null, 0);
  }

  /** A planted path stands in for the head, and the camera is turned to match. */
  startReplaySession(
    keyframes: readonly (readonly number[])[],
    startS: number,
    side: string,
    startStep: number,
    headAware: boolean,
  ): void {
    this.begin(side, startStep, headAware, MODE_REPLAY, keyframes, startS);
  }

  private begin(
    side: string,
    startStep: number,
    headAware: boolean,
    mode: string,
    keyframes: readonly (readonly number[])[] | null,
    startS: number,
  ): void {
    this.side = side;
    this.headAware = headAware;
    this.instructions = side === "left" ? INSTRUCTION_LEFT : INSTRUCTION_RIGHT;
    this.steps = stepsFromRows(stepRowsForSide(side));
    this.rule = new HoldRule(this.steps, HOLD_RULE, headAware, startStep);

    this.headPose = new HeadPose(this.cameraObject, mode);
    if (mode === MODE_REPLAY && keyframes !== null) {
      this.headPose.setReplay(keyframes, startS);
    }
    this.headPose.calibrate();

    this.shownIndex = this.indexOfStep(startStep);
    this.startedAtS = getTime();
    this.shownSinceS = 0;
    this.closedAtS = null;
    this.lastState = "";
    this.lastFrame = null;
    this.resetGrains();
    this.running = true;

    print(
      "[otohome] t=0.00 session start side=" +
        side +
        " step=" +
        startStep +
        " mode=" +
        mode +
        " rule=" +
        (headAware ? "head-aware" : "timer-only"),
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
    }
  }

  // ------------------------------------------------------------ each frame

  private onUpdate(): void {
    if (!this.running || this.rule === null) {
      return;
    }
    const t = getTime() - this.startedAtS;
    const face = this.headPose.update(t);

    if (this.rule.complete) {
      this.drawClosing(t);
      return;
    }

    const frame = this.rule.update(t, face);
    this.lastFrame = frame;

    if (frame.completed_step !== null) {
      const log = this.completedLog(frame.completed_step);
      print(
        "[otohome] t=" +
          fmt(t, 2) +
          " step=" +
          frame.completed_step +
          " completed hold=" +
          fmt(this.steps[this.shownIndex].holdS, 1) +
          "s error=" +
          fmt(frame.error_deg === null ? 0 : frame.error_deg, 1) +
          " count=" +
          this.grainCount(log === null ? 0 : log.timerS, this.steps[this.shownIndex].holdS),
      );
      this.closedAtS = t;
    }

    this.draw(t, frame);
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
    // While a ring closes, the shown step lags the rule's current step.
    if (this.closedAtS !== null && t - this.closedAtS >= DONE_HOLD_S + FADE_S) {
      this.closedAtS = null;
      this.shownIndex = this.indexOfStep(frame.step === null ? 0 : frame.step);
      this.shownSinceS = t;
      this.resetGrains();
    }

    const closing = this.closedAtS !== null;
    const step = this.steps[this.shownIndex];
    const state = closing ? STATE_DONE : this.stateOf(frame);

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
          this.grainCount(frame.timer_s === null ? 0 : frame.timer_s, step.holdS),
      );
      this.lastState = state;
    }

    const alpha = closing
      ? this.closingAlpha(t)
      : Math.min(1, (t - this.shownSinceS) / FADE_S);
    const dim = state === STATE_MOVED ? MOVED_OPACITY : 1;
    const opacity = alpha * dim;

    const timer = closing ? step.holdS : frame.timer_s === null ? 0 : frame.timer_s;
    this.placeRing(step, state, opacity, t, timer);
    this.placeTrail(step, closing ? STATE_DONE : state, opacity);
    this.line.text = this.lineFor(step, state, timer, t);
    this.line.textFill.color = new vec4(STONE.x, STONE.y, STONE.z, 1);
  }

  /** The session is over: let the last ring close and fade, then clear. */
  private drawClosing(t: number): void {
    if (this.closedAtS === null) {
      this.hideAll();
      this.line.text = "";
      this.running = false;
      print("[otohome] t=" + fmt(t, 2) + " session complete");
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
    this.line.text = t - this.closedAtS < DONE_HOLD_S ? "Done." : "";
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
    const dir = this.headPose.bedToWorld(step.faceDir).normalize();
    const centre = this.headPose.headPosition().add(dir.uniformScale(RING_DISTANCE_CM));
    const toHead = dir.uniformScale(-1);
    const facing = quat.lookAt(toHead, new vec3(0, 1, 0));

    // The gap turns 45 degrees from the room's up toward the ear being treated:
    // clockwise as the wearer sees it for a right ear, which is negative about
    // the quad's own +Z because that axis points back at the head.
    const gapSign = this.side === "left" ? 1 : -1;
    const rolled = facing.multiply(
      quat.angleAxis(gapSign * GAP_FROM_UP_DEG * DEG, new vec3(0, 0, 1)),
    );

    const closed = state === STATE_DONE;
    this.setQuad(this.ringOpen, centre, rolled, !closed && opacity > 0);
    this.setQuad(this.ringClosed, centre, rolled, closed && opacity > 0);
    setAlpha(this.ringOpenMatI, CALCEIN, opacity);
    setAlpha(this.ringClosedMatI, CALCEIN, opacity);

    // The grains keep the room's up as their y axis, so the pile lies level.
    const gt = this.grainsRoot.getTransform();
    gt.setWorldPosition(centre);
    gt.setWorldRotation(facing);
    gt.setWorldScale(new vec3(1, 1, 1));

    const shown = this.grainCount(timerS, step.holdS);
    for (let i = 0; i < this.grains.length; i += 1) {
      const visible = i < shown;
      if (visible && this.grainAppearS[i] < 0) {
        this.grainAppearS[i] = t;
      }
      this.grains[i].enabled = visible && opacity > 0;
      if (!visible) {
        continue;
      }
      const age = t - this.grainAppearS[i];
      const p = Math.max(0, Math.min(1, age / GRAIN_FADE_S));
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
      this.grains[i].getTransform().setLocalRotation(quat.quatIdentity());
      setAlpha(this.grainMats[i], CALCEIN, opacity * p);
    }
  }

  /**
   * Three grains in a short straight trail from the centre of the view toward the
   * ring, fixed to the view. Only while the face is off the ring, never while the
   * count runs.
   */
  private placeTrail(step: Step, state: string, opacity: number): void {
    const show = state === STATE_FIND || state === STATE_MOVED;
    if (!show) {
      for (let i = 0; i < this.trail.length; i += 1) {
        this.trail[i].enabled = false;
      }
      return;
    }
    const dirWorld = this.headPose.bedToWorld(step.faceDir).normalize();
    const camRot = this.cameraObject.getTransform().getWorldRotation();
    const dirCam = camRot.invert().multiplyVec3(dirWorld);
    const len = Math.sqrt(dirCam.x * dirCam.x + dirCam.y * dirCam.y);
    if (len < 1e-4) {
      for (let i = 0; i < this.trail.length; i += 1) {
        this.trail[i].enabled = false;
      }
      return;
    }
    const nx = dirCam.x / len;
    const ny = dirCam.y / len;
    for (let i = 0; i < this.trail.length; i += 1) {
      const r = RING_DISTANCE_CM * Math.tan(TRAIL_DEG[i] * DEG);
      const tr = this.trail[i].getTransform();
      tr.setLocalPosition(new vec3(nx * r, ny * r, -RING_DISTANCE_CM));
      tr.setLocalRotation(quat.quatIdentity());
      this.trail[i].enabled = true;
      setAlpha(this.trailMats[i], STONE, opacity);
    }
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
      return left + " seconds left.";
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
    }
    for (let i = 0; i < this.trail.length; i += 1) {
      this.trail[i].enabled = false;
    }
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

  getSessionTimeS(): number {
    return this.running ? getTime() - this.startedAtS : 0;
  }
}

function setAlpha(m: Material, rgb: vec3, a: number): void {
  m.mainPass.baseColor = new vec4(rgb.x, rgb.y, rgb.z, a);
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
