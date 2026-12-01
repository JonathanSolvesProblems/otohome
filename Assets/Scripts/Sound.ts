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
// The spoken lines. Everything shown is also spoken, because the eyes may be
// shut while the room spins (visual-spec.md 7 and 8). Lens Studio's
// text-to-speech is TextToSpeechModule, which the Lens API marks deprecated
// ("VoiceML capabilities are no longer supported"), so the lines are clips
// recorded by a person, one a line. A clip is an audio asset whose name is its
// line's id in Logic/Words.ts, handed in as one list. A line whose clip is in
// the list is played once, from where the ring is, as the tick is; a line with
// no clip is silent, and the shown line carries the step on its own. A new
// line stops the one before it, so the Lens never talks over itself, which is
// why Logic/Speech.ts holds "Hold still." back while a step's own line is
// still playing: isSaying() is how it knows. Until the clips are recorded the
// list is empty and nothing is spoken.

/** No two ticks closer than this in real time: the file itself is 40 ms. */
const MIN_TICK_GAP_S = 0.05;

const TICK_VOLUME = 0.35;
const CHIME_VOLUME = 0.5;
/** A voice has to be heard over a room; the tick and the chime only have to be noticed. */
const VOICE_VOLUME = 0.85;

export class Sound {
  readonly hasTick: boolean;
  readonly hasChime: boolean;

  private tickObject: SceneObject;
  private tickAudio: AudioComponent;
  private chimeAudio: AudioComponent;
  private lastTickS = -1;

  /** The spoken lines' clips, by the id of the line each one says. */
  private clips: { [id: string]: AudioTrackAsset } = {};
  private clipNames: string[] = [];
  private voiceObject: SceneObject;
  private voiceAudio: AudioComponent;
  /** The id of the line whose clip was last started, or "". */
  private sayingId = "";

  constructor(
    cameraObject: SceneObject,
    tick: AudioTrackAsset | null,
    chime: AudioTrackAsset | null,
    voice?: (AudioTrackAsset | null)[] | null,
  ) {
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

    // One voice, so one line at a time. It is placed where the line comes from
    // each time it speaks.
    this.voiceObject = global.scene.createSceneObject("Otohome Voice");
    this.voiceAudio = this.voiceObject.createComponent("Component.AudioComponent") as AudioComponent;
    this.voiceAudio.volume = VOICE_VOLUME;
    this.voiceAudio.spatialAudio.enabled = true;
    const list = voice === undefined || voice === null ? [] : voice;
    for (let i = 0; i < list.length; i += 1) {
      const clip = list[i];
      if (clip === undefined || clip === null) {
        continue; // an empty row of the list in the Inspector
      }
      this.clips[clip.name] = clip;
      this.clipNames.push(clip.name);
    }
  }

  /** The names of the clips handed in, so the flow can say which lines have one. */
  get voiceClipNames(): string[] {
    return this.clipNames;
  }

  /** True where the line with this id has a clip to play. */
  hasClip(id: string): boolean {
    return this.clips[id] !== undefined;
  }

  /**
   * Say one line, from a place in the room. Whatever line was being said stops
   * first, whether or not this one has a clip, so the voice is never behind
   * the moment it is speaking about. Returns true where a clip was played.
   */
  say(id: string, from: vec3): boolean {
    this.hush();
    const clip = this.clips[id];
    if (clip === undefined) {
      return false;
    }
    this.voiceObject.getTransform().setWorldPosition(from);
    this.voiceAudio.audioTrack = clip;
    this.voiceAudio.play(1);
    this.sayingId = id;
    return true;
  }

  /** True while the clip of the line with this id is still playing. */
  isSaying(id: string): boolean {
    return this.sayingId === id && this.voiceAudio.isPlaying();
  }

  /** Stop the line being said, at once. */
  private hush(): void {
    if (this.voiceAudio.isPlaying()) {
      this.voiceAudio.stop(false);
    }
    this.sayingId = "";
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
    this.hush();
  }
}
