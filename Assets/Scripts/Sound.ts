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
//
// Each clip has a player of its own, all of them on the one voice object, and
// is given to it once, when the Lens starts. With a single voice player,
// handed a new clip for every line, about 1 line in 27 was silent in the Lens
// Studio preview (25 of 669 in build 8's logs): straight after the clip was
// set, the preview logged "Can not Set Media Type for Sink Writer" and the
// line made no sound. It is the failure noted at TICK_END_MARGIN_S for a
// player whose track is set again, so no track is set once the Lens is
// running. Lens Studio's own UI Kit plays its sounds the same way, a player to
// a track. The preview can still fail to open a player's output, now when the
// Lens starts and the players are given their clips: 12 of 560 opens in build
// 8c's sweep, each logged within a second of the start, just after that
// player's "Open audio file" line. That player is then likely silent for the
// rest of the run; starting the preview again opens them all afresh.
//
// isSaying() does not take a player's word alone. A player can say it is
// playing a frame or more after it was started (the preview starts one about
// 30 ms late, and the glasses' player is a different one), and in that gap
// Speech.ts would take the step's line as over and let "Hold still." stop it
// unheard. So a line counts as being said until its clip has had time to play
// right through, counted from its start, or for as long as its player says
// so, whichever ends later.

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
 * The player is in the low latency playback mode all the same, and that is
 * for the glasses. The mode applies only on the device, where a player's
 * default is low power, which saves battery at the cost of a delay; the
 * preview exercised neither. A tick that is a seek keeps time only if a
 * running player answers a change of position at once.
 *
 * The track's length is read where the player is made, and again in tick()
 * for as long as it reads 0. With no length every tick would be a start, the
 * slow way described above, and nothing would say so.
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
  /** The tick track's own length: the tick, and the silence after it. 0 until the player gives it. */
  private tickTrackS = 0;
  private chimeAudio: AudioComponent;
  private lastTickS = -1;

  /** The spoken lines' players, by the id of the line each one says. */
  private voices: { [id: string]: AudioComponent } = {};
  private clipNames: string[] = [];
  private voiceObject: SceneObject;
  /** The id of the line whose clip was last started, or "". */
  private sayingId = "";
  /** That line's player, or null. */
  private sayingAudio: AudioComponent | null = null;
  /**
   * When that clip has had time to play right through, on getTime()'s clock:
   * its start and its own length. -1 where the length reads 0.
   */
  private sayingUntilS = -1;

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
    // For the glasses, and set before the player has a track: see TICK_END_MARGIN_S.
    this.tickAudio.playbackMode = Audio.PlaybackMode.LowLatency;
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

    // One voice object, moved to where the line comes from each time it
    // speaks, and on it a player for each clip. A player is given its clip
    // here and never again: see the spoken lines, above.
    this.voiceObject = global.scene.createSceneObject("Otohome Voice");
    const list = voice === undefined || voice === null ? [] : voice;
    for (let i = 0; i < list.length; i += 1) {
      const clip = list[i];
      if (clip === undefined || clip === null) {
        continue; // an empty row of the list in the Inspector
      }
      const player = this.voiceObject.createComponent("Component.AudioComponent") as AudioComponent;
      player.audioTrack = clip;
      player.volume = VOICE_VOLUME;
      player.spatialAudio.enabled = true;
      this.voices[clip.name] = player;
      this.clipNames.push(clip.name);
    }
  }

  /** The names of the clips handed in, so the flow can say which lines have one. */
  get voiceClipNames(): string[] {
    return this.clipNames;
  }

  /** True where the line with this id has a clip to play. */
  hasClip(id: string): boolean {
    return this.voices[id] !== undefined;
  }

  /**
   * Say one line, from a place in the room. Whatever line was being said stops
   * first, whether or not this one has a clip, so the voice is never behind
   * the moment it is speaking about. Returns true where a clip was played.
   */
  say(id: string, from: vec3): boolean {
    this.hush();
    const player = this.voices[id];
    if (player === undefined) {
      return false;
    }
    this.voiceObject.getTransform().setWorldPosition(from);
    player.play(1);
    this.sayingId = id;
    this.sayingAudio = player;
    const lengthS = player.duration;
    this.sayingUntilS = lengthS > 0 ? getTime() + lengthS : -1;
    return true;
  }

  /**
   * True while the line with this id is being said: its player says so, or
   * its clip has not yet had time to play right through. hush() and a new
   * line end it at once.
   */
  isSaying(id: string): boolean {
    return this.sayingId === id && this.stillSaying();
  }

  /** True while the clip last started is still to be heard. */
  private stillSaying(): boolean {
    const player = this.sayingAudio;
    return player !== null && (player.isPlaying() || getTime() < this.sayingUntilS);
  }

  /** Stop the line being said, at once. */
  private hush(): void {
    // Asked of stillSaying() and not of the player alone, so that a clip
    // started a moment ago is stopped even if its player does not yet say it
    // is playing: with a player for each clip, one left running would be
    // heard under the next line.
    if (this.sayingAudio !== null && this.stillSaying()) {
      this.sayingAudio.stop(false);
    }
    this.sayingId = "";
    this.sayingAudio = null;
    this.sayingUntilS = -1;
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
    if (!(this.tickTrackS > 0)) {
      // The length was not there to read when the player was made.
      this.tickTrackS = this.tickAudio.duration;
    }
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
