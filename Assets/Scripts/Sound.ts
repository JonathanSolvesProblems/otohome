// The two sounds of devpost/visual-spec.md section 11, made by CLAD's build-sfx
// skill into Assets/GeneratedSFX:
//
//   tick   one short, soft, dry click, like a pebble set down on stone, about
//          40 ms, one per grain, played from the ring's position so it also
//          says where the ring is. Silence means the count is waiting.
//   chime  two low, soft mallet notes rising, about 600 ms, once when a hold is
//          done. The spec does not place it, so it is not spatialised; it is
//          also the one stereo file, which spatial audio would fold to mono.
//
// Both files are normalised to peak, so the level is these two numbers and
// nothing is hidden in the files.
//
// No spoken lines. Lens Studio's text-to-speech is TextToSpeechModule, which the
// Lens API marks deprecated ("VoiceML capabilities are no longer supported"), so
// there is nothing in the preview to speak them with. The shown line carries
// each step on its own, as design-brief.md allows until clips exist.

/** No two ticks closer than this in real time: the file itself is 40 ms. */
const MIN_TICK_GAP_S = 0.05;

const TICK_VOLUME = 0.35;
const CHIME_VOLUME = 0.5;

export class Sound {
  readonly hasTick: boolean;
  readonly hasChime: boolean;

  private tickObject: SceneObject;
  private tickAudio: AudioComponent;
  private chimeAudio: AudioComponent;
  private lastTickS = -1;

  constructor(cameraObject: SceneObject, tick: AudioTrackAsset | null, chime: AudioTrackAsset | null) {
    // One listener, on the head, or spatial audio has no ears.
    if (!cameraObject.getComponent("Component.AudioListenerComponent")) {
      cameraObject.createComponent("Component.AudioListenerComponent");
    }

    this.tickObject = global.scene.createSceneObject("Otohome Tick");
    this.tickAudio = this.tickObject.createComponent("Component.AudioComponent") as AudioComponent;
    this.hasTick = tick !== null && tick !== undefined;
    if (this.hasTick) {
      this.tickAudio.audioTrack = tick as AudioTrackAsset;
    }
    this.tickAudio.volume = TICK_VOLUME;
    this.tickAudio.spatialAudio.enabled = true;

    const chimeObject = global.scene.createSceneObject("Otohome Chime");
    this.chimeAudio = chimeObject.createComponent("Component.AudioComponent") as AudioComponent;
    this.hasChime = chime !== null && chime !== undefined;
    if (this.hasChime) {
      this.chimeAudio.audioTrack = chime as AudioTrackAsset;
    }
    this.chimeAudio.volume = CHIME_VOLUME;
  }

  /**
   * One grain settled: a tick from where the ring is. One a second in a real
   * session, but a replay runs session time several times faster, and a tick
   * started every few milliseconds is a buzz and a cost. A tick shorter than
   * its own length apart is dropped rather than queued.
   */
  tick(from: vec3): void {
    if (!this.hasTick) {
      return;
    }
    const now = getTime();
    if (now - this.lastTickS < MIN_TICK_GAP_S) {
      return;
    }
    this.lastTickS = now;
    this.tickObject.getTransform().setWorldPosition(from);
    if (this.tickAudio.isPlaying()) {
      this.tickAudio.stop(false);
    }
    this.tickAudio.play(1);
  }

  /** A hold is done. */
  chime(): void {
    if (!this.hasChime) {
      return;
    }
    if (this.chimeAudio.isPlaying()) {
      this.chimeAudio.stop(false);
    }
    this.chimeAudio.play(1);
  }

  /** Nothing should still be sounding once the ring is gone. */
  silence(): void {
    if (this.hasTick && this.tickAudio.isPlaying()) {
      this.tickAudio.stop(false);
    }
    if (this.hasChime && this.chimeAudio.isPlaying()) {
      this.chimeAudio.stop(false);
    }
  }
}
