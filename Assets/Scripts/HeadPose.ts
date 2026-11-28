// Where the face is pointing, from one source with two modes.
//
// Device mode reads the camera every frame and reports the face direction in
// the bed frame of devpost/epley-targets.json. Replay mode plays the planted
// keyframes of devpost/control-set.json instead, and turns the camera to match,
// so the preview shows what the head saw. Both return the same thing, so the
// hold rule is fed by the same code in a session and in a test.
//
// Replay then reads the direction back off the camera through the same
// conversion device mode uses, rather than handing the rule the keyframe it
// started from. Handing over the keyframe left the camera turn, the bed basis
// and the conversion untested: a flipped bedRight or a wrong turn would have
// passed every scenario. Read back, the round trip is part of what the control
// set checks.
//
// Bed frame (left-handed): +x the person's right at the start, +y up, +z toward
// the foot of the bed. A Lens Studio world is right-handed with the camera
// looking along its own -Z, so the bed basis (right, up, forward) is built from
// the camera's forward flattened to horizontal, and right = forward x up.
//
// Settled in the preview, not assumed: `transform.forward` is the object's local
// +Z, which for a camera points behind it, so the look direction is taken from
// the world rotation applied to (0, 0, -1).

import { KeyframePath, Vec3, azEl } from "./Logic/HoldRule";

export const MODE_DEVICE = "device";
export const MODE_REPLAY = "replay";

const DEG = Math.PI / 180;

/**
 * The bed frame, as the calibration step measured it: the person sits looking
 * straight along the bed, +y comes from the gravity-aligned up of device
 * tracking and +z from the face direction flattened to horizontal
 * (clinical-spec.md 4.1). Measured once and handed to the session, so every
 * step's target is turned by the same frame however the head is pointing when a
 * step begins.
 */
export interface BedFrame {
  right: vec3;
  up: vec3;
  forward: vec3;
}

export class HeadPose {
  readonly mode: string;

  private cameraObject: SceneObject;
  private cameraTransform: Transform;
  private path: KeyframePath | null = null;
  private replayStartS = 0;

  private bedRight = new vec3(1, 0, 0);
  private bedUp = new vec3(0, 1, 0);
  private bedForward = new vec3(0, 0, -1);

  private faceBed: Vec3 = [0, 0, 1];

  /** Where the head pointed over the last couple of seconds, for stillFor(). */
  private recent: { t: number; d: vec3 }[] = [];

  constructor(cameraObject: SceneObject, mode: string) {
    this.cameraObject = cameraObject;
    this.cameraTransform = cameraObject.getTransform();
    this.mode = mode;
    if (mode === MODE_DEVICE) {
      // A replay before this one may have left tracking off.
      this.setTracking(true);
    }
  }

  /**
   * Hand the replayed path its keyframes, [seconds, azimuth, elevation], and the
   * time in the path the session starts at, so a run can begin at any step.
   * Device tracking goes off: in this mode the Lens turns the camera itself.
   */
  setReplay(keyframes: readonly (readonly number[])[], startS: number): void {
    this.path = new KeyframePath(keyframes);
    this.replayStartS = startS;
    this.setTracking(false);
  }

  /**
   * The replay is over: the camera goes back to following the head. Returns
   * whether there was a tracking component to turn back on.
   */
  endReplay(): boolean {
    return this.setTracking(true);
  }

  private setTracking(on: boolean): boolean {
    const tracking = this.cameraObject.getComponent("Component.DeviceTracking");
    if (!tracking) {
      return false;
    }
    tracking.enabled = on;
    return true;
  }

  /**
   * Fix the bed frame to where the head points now. This is the fall-back the
   * preview uses when a session is started straight at a step for a test: on the
   * glasses it would turn every target by whatever yaw the head happened to have
   * at that moment, which is why a real session calls measureBedFrame() once at
   * the calibration step instead and hands the result to setBedFrame().
   */
  calibrate(): void {
    if (this.mode === MODE_REPLAY) {
      // The planted paths are written in the bed frame itself, so the frame is
      // the identity and the replay is not at the mercy of the preview camera.
      this.bedRight = new vec3(1, 0, 0);
      this.bedUp = new vec3(0, 1, 0);
      this.bedForward = new vec3(0, 0, -1);
      return;
    }
    this.setBedFrame(this.measureBedFrame());
  }

  /**
   * The bed frame from where the head points now: +y the gravity-aligned up of
   * device tracking, +z the face direction flattened to horizontal. Called at
   * the calibration step, once the head has been still.
   */
  measureBedFrame(): BedFrame {
    const look = this.lookDirection();
    let flat = new vec3(look.x, 0, look.z);
    if (flat.length < 1e-4) {
      flat = new vec3(0, 0, -1); // looking straight up or down: keep the default
    }
    const forward = flat.normalize();
    const up = new vec3(0, 1, 0);
    return { right: forward.cross(up), up: up, forward: forward };
  }

  setBedFrame(frame: BedFrame): void {
    this.bedRight = frame.right;
    this.bedUp = frame.up;
    this.bedForward = frame.forward;
  }

  getBedFrame(): BedFrame {
    return { right: this.bedRight, up: this.bedUp, forward: this.bedForward };
  }

  /**
   * How far the head has turned over the last `windowS` seconds, in degrees, from
   * the readings the calibration step keeps. Below the hold rule's own stillness
   * threshold means the head is still.
   */
  movedSinceDeg(windowS: number): number {
    const now = this.lookDirection();
    let worst = 0;
    const cutoff = getTime() - windowS;
    for (let i = 0; i < this.recent.length; i += 1) {
      if (this.recent[i].t < cutoff) {
        continue;
      }
      const a = angleBetween(this.recent[i].d, now);
      if (a > worst) {
        worst = a;
      }
    }
    return worst;
  }

  /** Keep one reading of where the head points, for movedSinceDeg. */
  sample(): void {
    const cutoff = getTime() - 2;
    this.recent.push({ t: getTime(), d: this.lookDirection() });
    while (this.recent.length > 0 && this.recent[0].t < cutoff) {
      this.recent.shift();
    }
  }

  /** Throw away the readings, so a new calibration does not see the old head. */
  forgetSamples(): void {
    this.recent = [];
  }

  /** True once the head has been within `deg` for the whole of `windowS`. */
  stillFor(windowS: number, deg: number): boolean {
    if (this.recent.length === 0) {
      return false;
    }
    if (getTime() - this.recent[0].t < windowS) {
      return false;
    }
    return this.movedSinceDeg(windowS) < deg;
  }

  /**
   * How far the face is from level, in degrees: zero looking at the horizon,
   * positive looking up. The calibration step reads it because a head that is
   * still is not necessarily a head looking along the bed: someone still
   * reading the card, or already lying back, is just as still as someone
   * sitting up and looking down the bed, and the frame measured from them
   * would turn every target of the session (clinical-spec.md 4.1).
   */
  levelOffDeg(): number {
    const d = this.lookDirection().normalize();
    return Math.abs(Math.asin(Math.max(-1, Math.min(1, d.y))) / DEG);
  }

  /**
   * Once per step. In replay mode this turns the camera to the replayed
   * direction first, then reads the face direction back off the camera the way
   * device mode does, so both modes go through the same conversion.
   */
  update(sessionTimeS: number): Vec3 {
    if (this.mode === MODE_REPLAY && this.path !== null) {
      this.turnCameraTo(this.path.at(this.replayStartS + sessionTimeS));
    }
    const look = this.lookDirection();
    this.faceBed = [
      look.dot(this.bedRight),
      look.dot(this.bedUp),
      look.dot(this.bedForward),
    ];
    return this.faceBed;
  }

  /** What the replayed path says the face direction is, before the camera. */
  plantedAt(sessionTimeS: number): Vec3 | null {
    return this.path === null ? null : this.path.at(this.replayStartS + sessionTimeS);
  }

  getFaceBed(): Vec3 {
    return this.faceBed;
  }

  /** Azimuth and elevation of the face direction, degrees, in the bed frame. */
  getAzEl(): [number, number] {
    return azEl(this.faceBed);
  }

  /** A bed-frame direction as a world direction. */
  bedToWorld(d: readonly number[]): vec3 {
    return this.bedRight
      .uniformScale(d[0])
      .add(this.bedUp.uniformScale(d[1]))
      .add(this.bedForward.uniformScale(d[2]));
  }

  /** Where the head is, for placing the ring 1.5 m along the target direction. */
  headPosition(): vec3 {
    return this.cameraTransform.getWorldPosition();
  }

  /** The length of the path, so a replay knows when it has run out. */
  replayEndS(): number {
    return this.path === null ? 0 : this.path.endS;
  }

  private lookDirection(): vec3 {
    return this.cameraTransform.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
  }

  /**
   * Yaw then pitch, no roll. With the camera looking along its -Z, a bed-frame
   * direction (azimuth a, elevation e) is reached by yawing -a about world up and
   * pitching +e about world right, pitch applied first.
   */
  private turnCameraTo(d: Vec3): void {
    const ae = azEl(d);
    const yaw = quat.angleAxis(-ae[0] * DEG, new vec3(0, 1, 0));
    const pitch = quat.angleAxis(ae[1] * DEG, new vec3(1, 0, 0));
    this.cameraTransform.setWorldRotation(yaw.multiply(pitch));
  }
}

/** Angle between two world directions, degrees. */
function angleBetween(a: vec3, b: vec3): number {
  const dot = Math.max(-1, Math.min(1, a.normalize().dot(b.normalize())));
  return Math.acos(dot) / DEG;
}
