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

  /** Fix the bed frame to where the head points now. Called when the session starts. */
  calibrate(): void {
    if (this.mode === MODE_REPLAY) {
      this.bedRight = new vec3(1, 0, 0);
      this.bedUp = new vec3(0, 1, 0);
      this.bedForward = new vec3(0, 0, -1);
      return;
    }
    const look = this.lookDirection();
    let flat = new vec3(look.x, 0, look.z);
    if (flat.length < 1e-4) {
      flat = new vec3(0, 0, -1); // looking straight up or down: keep the default
    }
    this.bedForward = flat.normalize();
    this.bedUp = new vec3(0, 1, 0);
    this.bedRight = this.bedForward.cross(this.bedUp);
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
