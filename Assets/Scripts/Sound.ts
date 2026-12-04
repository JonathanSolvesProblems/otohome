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
// The tick is handed in as tick-held.wav: tick.wav and then silence, 20 seconds
// in all, written by tests/tools/make-tick-held.mjs. Why is at
// TICK_END_MARGIN_S below.
//
// The spoken lines. Everything shown is also spoken, because the eyes may be
// shut while the room spins (visual-spec.md 7 and 8). Lens Studio's
// text-to-speech is TextToSpeechModule, which the Lens API marks deprecated
// ("VoiceML capabilities are no longer supported"), so the lines are clips,
// one a line, made from the words in Logic/Words.ts with ElevenLabs text to
// speech and kept in Assets/Voice. A clip is an audio asset whose name is its
// line's id in Logic/Words.ts, handed in as one list. A line whose clip is in
// the list is played once, from where the ring is, as the tick is; a line with
// no clip is silent, and the shown line carries the step on its own. A new
// line stops the one before it, so the Lens never talks over itself, which is
// why Logic/Speech.ts holds "Hold still." back while a step's own line is
// still playing: isSaying() is how it knows. All fourteen lines have a clip.

/** No two ticks closer than this in real time: the tick itself is 40 ms. */
const MIN_TICK_GAP_S = 0.05;

/**
 * How the tick is played. Its track is the tick and then silence
 * (tick-held.wav), and the player is left running through the silence. While
 * it runs, a tick is a seek back to the start of the track. Only when the
 * track has run out, or is within this long of its end, is the player started
 * again.
 *
 * Why. In the Lens Studio preview on Windows every start of a player leaves
 * that player about 30 ms further behind, and the lag is never made up. With a
 * start for every tick the ticks sounded 1.03 s apart for grains 1.00 s apart,
 * and after a 30 second hold the last tick came a second after the chime: a
 * count that seems to go on after it has ended, which is the one thing the
 * tick is there to tell a person whose eyes are shut. A seek on a running
 * player costs nothing of the kind. Twenty seconds of silence is longer than
 * the turn from one position to the next, so a session is a handful of starts
 * and not one for each of its 125 ticks.
 *
 * What does not help there, each measured: three players taking the ticks in
 * turn (a third of the lag, and it still builds from one position to the
 * next), stopping the player before it plays, seeking it before it plays, the
 * low latency playback mode, spatial audio off, the mix to snap flag, and a
 * tick file padded to a whole number of 1024 sample blocks. Setting the
 * player's track again does clear its lag, but about one time in fifteen the
 * preview then fails to open its output and the tick is silent.
 *
 * The volume is set again with every seek because the preview sometimes plays
 * a player's first start at full volume, and keeps it there for as long as
 * that start lasts, which is now a whole hold. Set again while it runs, only
 * the first tick is loud.
 *
 * None of this has been measured on the glasses, whose player is a different
 * one. A track with no silence after its tick (tick.wav itself) is started
 * afresh for every tick, as it was before.
 */
const TICK_END_MARGIN_S = 0.5;

const TICK_VOLUME = 0.35;
const CHIME_VOLUME = 0.5;
/** A voice has to be heard over a room; the tick and the chime only have to be noticed. */
const VOICE_VOLUME = 0.85;

export class Sound {
  readonly hasTick: boolean;
  readonly hasChime: boolean;

  private tickObject: SceneObject;
  private tickAudio: AudioComponent;
  /** The tick track's own length: the tick, and the silence after it. */
  private tickTrackS = 0;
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
      this.tickTrackS = this.tickAudio.duration;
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
   *
   * While the track is still running through its own silence the tick is a
   * seek back to its start; otherwise the player is started. See
   * TICK_END_MARGIN_S.
   */
  tick(from: vec3): void {
    if (!this.hasTick) {
      return;
    }
    const now = getTime();
    const sinceS = now - this.lastTickS;
    if (sinceS < MIN_TICK_GAP_S) {
      return;
    }
    this.lastTickS = now;
    this.tickObject.getTransform().setWorldPosition(from);
    const running = this.tickAudio.isPlaying();
    if (running && sinceS < this.tickTrackS - TICK_END_MARGIN_S) {
      this.tickAudio.volume = TICK_VOLUME;
      this.tickAudio.position = 0;
      return;
    }
    if (running) {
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
