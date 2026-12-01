// The cards: the two safety screens, the lying-flat question, the stop screens,
// the clinician setup, the record and the Stop control beside the ring.
//
// Drawn as light, to devpost/visual-spec.md section 9 and .design/brand/CHARTER.md
// law 28: Stone text and outlined buttons from one left edge and one top edge,
// no dark plate behind them and no frame around them. Only a stop card is
// framed, in Alizarin. No button is a filled shape with dark text, and Calcein
// is never a button.
//
// The buttons are the UI Kit's own Button, in its Secondary (outlined,
// transparent fill) style, restyled to Stone and given a Lexend label of its
// own. That is what carries the SIK far-field pinch, the hover state and the
// collider, so a click in Interactive Preview and a pinch on the glasses go
// through the same path.
//
// A card is built under a root that is disabled, and the root is enabled last.
// The UI Kit's Element makes its visual inside its own initialize, which does
// not run until the card is enabled, so a style set at the moment the button is
// created reaches nothing at all. Each button's style is set from the Element's
// own onInitialized instead, which is a replay event: it fires at once for a
// button that is already up, and when it comes up for one that is not.

import { Button } from "SpectaclesUIKit.lspkg/Scripts/Components/Button/Button";
import { RoundedRectangleVisual } from "SpectaclesUIKit.lspkg/Scripts/Visuals/RoundedRectangle/RoundedRectangleVisual";
import { Interactable } from "SpectaclesInteractionKit.lspkg/Components/Interaction/Interactable/Interactable";

import {
  ALIZARIN,
  STONE,
  STONE_DIM,
  Tint,
  buildStrokeMesh,
  makeQuad,
  makeText,
  materialOf,
  textSize,
  WEIGHT_LIGHT,
  WEIGHT_REGULAR,
  WEIGHT_SEMIBOLD,
  StrokeLine,
} from "./Draw";
import { CardText, RECORD_KEY_WORDS, RecordRow, SETUP_ROWS } from "./Logic/Words";
import { SessionRecord, setupChosen } from "./Logic/Memory";
import {
  DIM,
  DRIFT,
  INK,
  KEY_COLOURS,
  Stroke,
  keyMark,
  recordDrawingFitted,
} from "./Logic/RecordRing";

const DEG = Math.PI / 180;
const WORLD_UP = new vec3(0, 1, 0);

/** Cards sit at the display's focus plane, a little below eye level. */
export const CARD_DISTANCE_CM = 100;
const CARD_BELOW_DEG = 5;

/**
 * How wide a card may be at 1 m. visual-spec.md section 9 sizes the safety
 * screen at about 60 cm inside a usable 70, from the glasses' 32 degree view.
 * Measured against the preview's own display area, a line past about 52 cm is
 * clipped at the edge, so that is what the cards are laid out to.
 */
const CARD_WIDTH = 52;
const CARD_WIDTH_WIDE = 56;

/** Type sizes in dmm, from visual-spec.md section 3. */
const TITLE_DMM = 28;
const BODY_DMM = 22;
const BUTTON_DMM = 22;
/** "4 of 4" very large, then the subtitle under it. */
const COUNT_DMM = 64;
const ROW_LABEL_DMM = 22;

/** Line heights and gaps, in centimetres at 1 m. */
const TITLE_LINE = 3.9;
const BODY_LINE = 3.0;
const ROW_GAP = 1.1;
const BLOCK_GAP = 1.8;
const LIST_INDENT = 3.4;

/** Lexend's average advance at this size, measured off the rendered lines. */
const CHAR_CM = 1.14;

const BUTTON_H = 5.2;
const BUTTON_PAD_CM = 2.4;
const BUTTON_GAP = 3.0;
const BUTTON_ROW_GAP = 2.6;

/** The grain that marks a list item, as wide as this and half as tall. */
const MARK_CM = 2.2;

/** The frame around a stop card: Alizarin, four strokes. */
const FRAME_PAD = 3.2;
const FRAME_WIDTH = 0.5;

/** The record's drawing, as device.js's viewBox side in centimetres. */
const RECORD_SIZE_CM = 54;

/**
 * The widest the rings may be drawn. Three sessions a day reach about 49 cm of
 * rings after three days, which would run over the rows beside them, so the
 * drawing is scaled into this column instead.
 */
const RECORD_COLUMN_CM = 23;

/** Between the record's column and the rows beside it. */
const RECORD_GAP = 2.4;

/** The key's marks, drawn as the record draws them, and the gaps around them. */
const KEY_MARK_CM = 1.1;
const KEY_MARK_STROKE_CM = 0.6;
/** About one character's width, so a mark never touches the word beside it. */
const KEY_MARK_GAP = 1.0;
/** Clearly wider than KEY_MARK_GAP, so the three items read apart. */
const KEY_ITEM_GAP = 2.0;

/**
 * Lexend's average advance for the key's words, which are Regular. CHAR_CM is
 * the SemiBold figure, and using it here would reserve about a centimetre the
 * key does not need, which is a centimetre the rows beside it do.
 */
const KEY_CHAR_CM = 1.03;

const ORDER_FRAME = 20;
const ORDER_MARK = 21;
const ORDER_RECORD = 21;
const ORDER_TEXT = 22;

/** A press of a card's button: which card, and the answer it stands for. */
export interface CardPress {
  cardId: string;
  /**
   * This showing of that card, not just its name. Two safety screens carry the
   * same two answers in the same two places, and a card is shown again after a
   * stop, so the flow has to be able to tell a press made on the card that is
   * up from one made on the card that was.
   */
  cardKey: string;
  answer: string;
  /** The setup card's rows, read at the moment Start was pressed. */
  setup: { ear: string; sessionsADay: number };
}

/**
 * A press is ignored for this long after a card appears. A pinch that is still
 * finishing as the next card goes up lands on a button the person has not had
 * time to read, and on these cards that button is an answer about their own
 * symptoms.
 */
export const SETTLE_S = 0.4;

/** One per showing of a card, so a press can name the showing it was made on. */
let showings = 0;

interface Row {
  label: string;
  answer: string;
  object: SceneObject;
  button: Button;
}

/**
 * A veil of Stone at this strength, and Stone at no strength at all for a fill
 * that is not there. The colour is kept even at zero alpha, so nothing ever
 * blends towards black on a display that only adds light.
 */
function stone(alpha: number): vec4 {
  return new vec4(STONE.x, STONE.y, STONE.z, alpha);
}

/**
 * A Text's layout box, as offsets from its own position. Without one, a Text's
 * box is centred on its position and left-aligned text starts half a box to the
 * left of where it was put, so every line a card draws gets one.
 */
function layoutFrom(widthCm: number, lineCm: number): Rect {
  return Rect.create(0, widthCm, -lineCm * 8, lineCm * 8);
}

/** How wide a label needs its button to be. */
function buttonWidth(label: string): number {
  return label.length * CHAR_CM + BUTTON_PAD_CM * 2;
}

export class Cards {
  private cameraObject: SceneObject;
  private cameraTransform: Transform;
  private font: Font;
  /** No base texture: the frame, the list marks and the record are solid light. */
  private fillMat: Material;
  private grainMat: Material;
  private quad: RenderMesh;
  private onPress: (p: CardPress) => void;

  private root: SceneObject;
  private rows: Row[] = [];
  private shown: string = "";
  /** The card last shown, as Words.ts wrote it, for a scenario to read. */
  private text: CardText | null = null;
  /** This showing of `shown`, and the time it went up. */
  private key: string = "";
  private shownAtS = 0;

  /** The setup card's two choices, kept while that card is up. */
  private ear = "right";
  private sessionsADay = 3;

  /**
   * The presses that have reached a button's handler, and for the last one how
   * long after its card appeared it landed and whether it was taken. A scenario
   * about a press made too early reads these, so it knows the press it made
   * did land too early before it says anything about what came of it.
   */
  private presses = 0;
  private lastLandedS = -1;
  private lastTaken = false;

  constructor(
    cameraObject: SceneObject,
    font: Font,
    fillMat: Material,
    grainMat: Material,
    quad: RenderMesh,
    onPress: (p: CardPress) => void,
  ) {
    this.cameraObject = cameraObject;
    this.cameraTransform = cameraObject.getTransform();
    this.font = font;
    this.fillMat = fillMat;
    this.grainMat = grainMat;
    this.quad = quad;
    this.onPress = onPress;
    this.root = global.scene.createSceneObject("Otohome Card");
    this.root.enabled = false;
  }

  // ------------------------------------------------------------ for the tests

  /** The card on screen, by its id in Words.ts, or "" for none. */
  get shownId(): string {
    return this.shown;
  }

  /** This showing of that card, which a press carries so a stale one is known. */
  get shownKey(): string {
    return this.key;
  }

  /**
   * True once the card has been up long enough for a press on it to count. A
   * scenario waits for this before pinching, as a person waits by reading.
   */
  get settled(): boolean {
    return this.key !== "" && getTime() - this.shownAtS >= SETTLE_S;
  }

  /** The words of the card on screen, so a scenario can read what it says. */
  get shownText(): CardText | null {
    return this.text;
  }

  /** How long the card on screen has been up, in seconds. */
  get shownForS(): number {
    return this.key === "" ? 0 : getTime() - this.shownAtS;
  }

  /** How many presses have reached a button's handler on these cards. */
  get pressCount(): number {
    return this.presses;
  }

  /**
   * How long after its card appeared the last press landed, in seconds, or -1
   * where it was made on a card that had already gone.
   */
  get lastPressLandedS(): number {
    return this.lastLandedS;
  }

  /** True where the last press was passed on to the flow, false where it was ignored. */
  get lastPressTaken(): boolean {
    return this.lastTaken;
  }

  /**
   * The setup card's two choices as they stand: "" and 0 where a row has
   * nothing marked, which is how the card opens when the setup is done again.
   */
  get setupNow(): { ear: string; sessionsADay: number } {
    return this.setup();
  }

  get buttonLabels(): string[] {
    const out: string[] = [];
    for (let i = 0; i < this.rows.length; i += 1) {
      out.push(this.rows[i].label);
    }
    return out;
  }

  /**
   * The SIK Interactable behind a button, so a LEAF scenario can pinch it the
   * way a hand does rather than calling the handler behind its back.
   */
  interactableFor(label: string): Interactable | null {
    for (let i = 0; i < this.rows.length; i += 1) {
      if (this.rows[i].label === label) {
        const found = this.rows[i].object.getComponent(Interactable.getTypeName());
        return found ? (found as Interactable) : null;
      }
    }
    return null;
  }

  // ------------------------------------------------------------ showing

  /** Move what is already up, which is how the Stop control rides with the ring. */
  moveTo(centre: vec3, facing: quat): void {
    const rt = this.root.getTransform();
    rt.setWorldPosition(centre);
    rt.setWorldRotation(facing);
  }

  /** The line of a card the flow draws itself, such as the calibration line. */
  get isShowing(): boolean {
    return this.root.enabled;
  }

  hide(): void {
    this.root.enabled = false;
    this.shown = "";
    this.text = null;
    this.key = "";
    this.rows = [];
    for (let i = this.root.getChildrenCount() - 1; i >= 0; i -= 1) {
      this.root.getChild(i).destroy();
    }
  }

  /** Start a showing: its own key, and the moment it went up. */
  private open(cardId: string): void {
    showings += 1;
    this.shown = cardId;
    this.key = cardId + "#" + showings;
    this.shownAtS = getTime();
  }

  /** A plain card: a title, a lead, a list, a body and its buttons. */
  show(card: CardText): void {
    this.build(card, CARD_WIDTH, (parent, left, top, right) =>
      this.lines(card, parent, left, top, right),
    );
  }

  /**
   * The clinician setup: the two rows of choices, then Start.
   *
   * `ear` is "" and `sessionsADay` is 0 where that row has nothing marked,
   * which is how the card opens when the setup is done again. Start is drawn
   * only once both rows are chosen, so there is no Start to press on a setup
   * that has not been done. Its place is kept either way, so the rows do not
   * move under the hand when it appears.
   */
  showSetup(card: CardText, ear: string, sessionsADay: number): void {
    this.ear = ear;
    this.sessionsADay = sessionsADay;
    const ready = setupChosen(ear, sessionsADay);
    this.build(card, CARD_WIDTH, (parent, left, top, right) => {
      let y = this.lines(card, parent, left, top, right);
      for (let r = 0; r < SETUP_ROWS.length; r += 1) {
        const row = SETUP_ROWS[r];
        y -= ROW_GAP;
        this.line(
          parent,
          "Row " + row.label,
          row.label,
          ROW_LABEL_DMM,
          WEIGHT_REGULAR,
          STONE,
          left,
          y - BODY_LINE / 2,
          right - left,
          BODY_LINE,
        );
        y -= BODY_LINE;

        // Each value is its own small outlined button; the chosen one carries a
        // heavier outline and a veil of Stone inside it.
        let x = left;
        const chosen = r === 0 ? capitalised(this.ear) : String(this.sessionsADay);
        for (let v = 0; v < row.values.length; v += 1) {
          const value = row.values[v];
          const w = Math.max(9, buttonWidth(value));
          this.addButton(
            parent,
            value,
            "row" + r + ":" + value,
            x + w / 2,
            y - BUTTON_H / 2,
            w,
            value === chosen,
          );
          x += w + 1.8;
        }
        y -= BUTTON_H + ROW_GAP;
      }
      return y;
    }, ready);
  }

  /**
   * The record, after step 5. The ring record on the left, the count and the
   * three rows on the right, and the two buttons under them.
   */
  showRecord(
    card: CardText,
    days: readonly (readonly SessionRecord[])[],
    side: string,
    held: number,
    of: number,
    subtitle: string,
    rows: readonly RecordRow[],
  ): void {
    this.build(card, CARD_WIDTH_WIDE, (parent, left, top, right) => {
      const drawing = recordDrawingFitted(days, RECORD_SIZE_CM, side, RECORD_COLUMN_CM);
      // The record's column is as wide as the rings or as the key under them,
      // whichever needs more, so the key can never run into the rows.
      const keyWidth = this.keyWidth();
      const column = Math.max(drawing.span, keyWidth);
      const recordCx = left + column / 2;
      const recordCy = top - drawing.span / 2;

      // One mesh per colour, so each is one draw with one tint.
      const groups = [
        { colour: INK, rgb: STONE },
        { colour: DIM, rgb: STONE_DIM },
        { colour: DRIFT, rgb: ALIZARIN },
      ];
      for (let g = 0; g < groups.length; g += 1) {
        const lines: StrokeLine[] = [];
        for (let s = 0; s < drawing.strokes.length; s += 1) {
          if (drawing.strokes[s].colour === groups[g].colour) {
            lines.push({
              points: drawing.strokes[s].points,
              width: drawing.strokes[s].width,
            });
          }
        }
        if (lines.length === 0) {
          continue;
        }
        const o = makeQuad(
          parent,
          "Record " + groups[g].colour,
          buildStrokeMesh(lines),
          this.fillMat,
          ORDER_RECORD,
        );
        o.getTransform().setLocalPosition(new vec3(recordCx, recordCy, 0));
        new Tint(materialOf(o), groups[g].rgb, 1);
      }
      for (let l = 0; l < drawing.labels.length; l += 1) {
        const t = makeText(
          parent,
          "Record label " + drawing.labels[l].text,
          this.font,
          textSize(BODY_DMM, 1),
          WEIGHT_REGULAR,
          STONE,
          HorizontalAlignment.Center,
          ORDER_TEXT,
        );
        t.text = drawing.labels[l].text;
        t.getSceneObject()
          .getTransform()
          .setLocalPosition(
            new vec3(recordCx + drawing.labels[l].x, recordCy + drawing.labels[l].y, 0),
          );
      }
      // The key: one line under the ring, each word behind the mark the record
      // draws for that state. It is centred under the rings, inside the same
      // column, so it reaches neither past the card's left edge nor into the
      // rows on the right.
      this.keyLine(
        parent,
        left + (column - keyWidth) / 2,
        recordCy - drawing.span / 2 - BODY_LINE,
      );

      // The right column: the count, its subtitle, then the rows. The key's
      // own width can push this column wider than the ring, which leaves the
      // subtitle and the labels less room than before, so each is measured
      // for its own wrap rather than assumed to take one line (as `lines()`
      // already does for the card's own title block), or a wrapped one would
      // run into the row below it.
      const textLeft = left + column + RECORD_GAP;
      const textWidth = right - textLeft;
      let y = top;
      this.line(
        parent,
        "Held count",
        held + " of " + of,
        COUNT_DMM,
        WEIGHT_SEMIBOLD,
        STONE,
        textLeft,
        y - 4.2,
        textWidth,
        8.6,
      );
      y -= 8.6;
      y -= this.recordRowLine(
        parent,
        "Held subtitle",
        subtitle,
        BODY_DMM,
        WEIGHT_REGULAR,
        STONE,
        textLeft,
        y,
        textWidth,
      );
      y -= BLOCK_GAP;

      for (let r = 0; r < rows.length; r += 1) {
        y -= this.recordRowLine(
          parent,
          "Row label " + r,
          rows[r].label,
          ROW_LABEL_DMM,
          WEIGHT_LIGHT,
          STONE,
          textLeft,
          y,
          textWidth,
        );
        this.rowValue(parent, r, rows[r], textLeft, y - BODY_LINE / 2, textWidth);
        y -= BODY_LINE + ROW_GAP;
      }
      return Math.min(y, recordCy - drawing.span / 2 - BODY_LINE * 2);
    });
  }

  /**
   * A record row's value. Only the position's name is drawn in Alizarin
   * (visual-spec.md 9), so a row that carries one is two pieces of text: the
   * name, and the rest of the line beside it in Stone. The name's width is
   * measured off the rendered text rather than counted in characters, so the
   * comma after it sits where it would in one line.
   */
  private rowValue(
    parent: SceneObject,
    index: number,
    row: RecordRow,
    x: number,
    y: number,
    widthCm: number,
  ): void {
    if (row.name === "" || row.value.indexOf(row.name) !== 0) {
      this.line(parent, "Row value " + index, row.value, BODY_DMM, WEIGHT_SEMIBOLD, STONE, x, y, widthCm, BODY_LINE);
      return;
    }
    const whole = this.line(
      parent,
      "Row value " + index,
      row.value,
      BODY_DMM,
      WEIGHT_SEMIBOLD,
      ALIZARIN,
      x,
      y,
      widthCm,
      BODY_LINE,
    );
    const nameWidth = measuredWidth(whole, row.name.length, row.name.length * CHAR_CM);
    whole.text = row.name;
    this.line(
      parent,
      "Row value " + index + " rest",
      row.value.slice(row.name.length),
      BODY_DMM,
      WEIGHT_SEMIBOLD,
      STONE,
      x + nameWidth,
      y,
      widthCm - nameWidth,
      BODY_LINE,
    );
  }

  /**
   * One line of the record's right column, measured for its own wrap first
   * (as `lines()` measures the card's own title block), so a subtitle or
   * label that runs to two lines is centred over both of them and returns the
   * height it actually took, rather than the one line a fixed row gap
   * assumes. Returns the height to clear before the next row.
   */
  private recordRowLine(
    parent: SceneObject,
    name: string,
    text: string,
    dmm: number,
    weight: number,
    colour: vec3,
    x: number,
    top: number,
    widthCm: number,
  ): number {
    const t = makeText(
      parent,
      name,
      this.font,
      textSize(dmm, 1),
      weight,
      colour,
      HorizontalAlignment.Left,
      ORDER_TEXT,
    );
    t.text = text;
    const taken = wrappedLines(t, text, widthCm, dmm);
    t.horizontalOverflow = HorizontalOverflow.Wrap;
    t.layoutRect = layoutFrom(widthCm, BODY_LINE);
    t.getSceneObject().getTransform().setLocalPosition(new vec3(x, top - (BODY_LINE * taken) / 2, 0));
    return BODY_LINE * taken;
  }

  /** How wide the key's one line is, marks, words and gaps together. */
  private keyWidth(): number {
    let w = KEY_ITEM_GAP * (RECORD_KEY_WORDS.length - 1);
    for (let i = 0; i < RECORD_KEY_WORDS.length; i += 1) {
      w += KEY_MARK_CM + KEY_MARK_GAP + RECORD_KEY_WORDS[i].length * KEY_CHAR_CM;
    }
    return w;
  }

  /**
   * The key: a short Stone line for a quarter held, the same line broken and in
   * Alizarin for one the head drifted on, and dim dots for a position not
   * reached, each with its word beside it (visual-spec.md 10).
   */
  private keyLine(parent: SceneObject, x: number, y: number): void {
    const rgb = [STONE, ALIZARIN, STONE_DIM];
    let at = x;
    for (let i = 0; i < RECORD_KEY_WORDS.length; i += 1) {
      const marks: Stroke[] = keyMark(KEY_COLOURS[i], KEY_MARK_CM, KEY_MARK_STROKE_CM);
      const lines: StrokeLine[] = [];
      for (let s = 0; s < marks.length; s += 1) {
        lines.push({ points: marks[s].points, width: marks[s].width });
      }
      const o = makeQuad(
        parent,
        "Key mark " + RECORD_KEY_WORDS[i],
        buildStrokeMesh(lines),
        this.fillMat,
        ORDER_RECORD,
      );
      o.getTransform().setLocalPosition(new vec3(at, y, 0));
      new Tint(materialOf(o), rgb[i], 1);
      at += KEY_MARK_CM + KEY_MARK_GAP;
      const word = RECORD_KEY_WORDS[i];
      // The box is given room to spare so no word of the key ever wraps, and
      // the next mark is placed after the word as it actually rendered, not
      // after a guess at its width.
      const t = this.line(
        parent,
        "Key word " + word,
        word,
        BODY_DMM,
        WEIGHT_REGULAR,
        STONE,
        at,
        y,
        word.length * CHAR_CM + 3,
        BODY_LINE,
      );
      at += measuredWidth(t, word.length, word.length * KEY_CHAR_CM) + KEY_ITEM_GAP;
    }
  }

  /**
   * The Stop control beside the ring: one outlined button about 14 cm wide with a
   * Stone label, set just below the ring at the ring's own distance, pressed with
   * the SIK far-field pinch (design-brief.md, "Where things live").
   */
  showStopControl(
    cardId: string,
    label: string,
    centre: vec3,
    facing: quat,
    belowCm: number,
    widthCm: number,
    atMetres: number,
  ): void {
    this.hide();
    this.open(cardId);
    const rt = this.root.getTransform();
    rt.setWorldPosition(centre);
    rt.setWorldRotation(facing);
    rt.setWorldScale(new vec3(1, 1, 1));
    // The ring is further away than a card, so the button's height and its
    // label are the card's, scaled by the distance: 22 dmm is 22 dmm at any
    // distance, and the button keeps the same height in the view.
    this.addButton(
      this.root,
      label,
      label,
      0,
      -belowCm,
      widthCm,
      false,
      BUTTON_H * atMetres,
      atMetres,
    );
    this.root.enabled = true;
  }

  // ------------------------------------------------------------ building

  /**
   * One line of a card, left-aligned from `x`, its middle at `y`, wrapping at
   * `widthCm`. Every line a card draws goes through here, so none of them can
   * end up half a box left of where it was put.
   */
  private line(
    parent: SceneObject,
    name: string,
    text: string,
    dmm: number,
    weight: number,
    colour: vec3,
    x: number,
    y: number,
    widthCm: number,
    lineCm: number,
  ): Text {
    const t = makeText(
      parent,
      name,
      this.font,
      textSize(dmm, 1),
      weight,
      colour,
      HorizontalAlignment.Left,
      ORDER_TEXT,
    );
    t.text = text;
    t.horizontalOverflow = HorizontalOverflow.Wrap;
    t.layoutRect = layoutFrom(widthCm, lineCm);
    t.getSceneObject().getTransform().setLocalPosition(new vec3(x, y, 0));
    return t;
  }

  /**
   * Place the card about 1 m in front of the seated person, a little below eye
   * level, facing the head and level in the room, then lay its content out from
   * one left edge and one top edge.
   *
   * `buttonsUp` false lays the card out with room for its buttons and draws
   * none of them.
   */
  private build(
    card: CardText,
    width: number,
    content: (parent: SceneObject, left: number, top: number, right: number) => number,
    buttonsUp: boolean = true,
  ): void {
    this.hide();
    this.open(card.id);
    this.text = card;

    const head = this.cameraTransform.getWorldPosition();
    const look = this.cameraTransform.getWorldRotation().multiplyVec3(new vec3(0, 0, -1));
    let flat = new vec3(look.x, 0, look.z);
    if (flat.length < 1e-4) {
      flat = new vec3(0, 0, -1);
    }
    flat = flat.normalize();
    const centre = head
      .add(flat.uniformScale(CARD_DISTANCE_CM))
      .add(new vec3(0, -CARD_DISTANCE_CM * Math.tan(CARD_BELOW_DEG * DEG), 0));
    const rt = this.root.getTransform();
    rt.setWorldPosition(centre);
    // The card faces the head and stays level in the room: the person is sitting
    // up for every card, and a card that followed the head's roll would read as
    // a thing stuck to the face.
    rt.setWorldRotation(quat.lookAt(flat.uniformScale(-1), WORLD_UP));
    rt.setWorldScale(new vec3(1, 1, 1));

    // Everything is laid out downward from one top edge, then the whole block is
    // lifted by half of what it used, so the card sits centred on its place
    // rather than hanging below it. Its height is only known once it is built.
    const block = global.scene.createSceneObject("Content");
    block.setParent(this.root);
    block.getTransform().setLocalRotation(quat.quatIdentity());
    block.getTransform().setLocalScale(new vec3(1, 1, 1));

    const left = -width / 2;
    const top = 0;
    const right = width / 2;
    let y = content(block, left, top, right);

    // The buttons. Every button in a row is the same width where they fit that
    // way, so on the safety screens in particular neither answer is the easy
    // one. Where one label is far longer than the other, as on the record, each
    // takes its own width rather than the row running off the card.
    if (card.buttons.length > 0) {
      y -= BUTTON_ROW_GAP;
      const widths: number[] = [];
      let widest = 0;
      let natural = 0;
      for (let i = 0; i < card.buttons.length; i += 1) {
        const w = buttonWidth(card.buttons[i].label);
        widths.push(w);
        widest = Math.max(widest, w);
        natural += w;
      }
      const gaps = BUTTON_GAP * (card.buttons.length - 1);
      if (widest * card.buttons.length + gaps <= width) {
        for (let i = 0; i < widths.length; i += 1) {
          widths[i] = widest;
        }
      } else if (natural + gaps > width) {
        // Still too wide at their own widths: take the padding back from each
        // in proportion, so the row ends at the card's edge.
        const scale = (width - gaps) / natural;
        for (let i = 0; i < widths.length; i += 1) {
          widths[i] *= scale;
        }
      }
      let x = left;
      for (let i = 0; i < card.buttons.length && buttonsUp; i += 1) {
        this.addButton(
          block,
          card.buttons[i].label,
          card.buttons[i].answer,
          x + widths[i] / 2,
          y - BUTTON_H / 2,
          widths[i],
          false,
        );
        x += widths[i] + BUTTON_GAP;
      }
      y -= BUTTON_H;
    }

    if (card.framed) {
      this.addFrame(block, left, top, right, y);
    }
    block.getTransform().setLocalPosition(new vec3(0, -y / 2, 0));
    this.root.enabled = true;
  }

  /** The title, the lead, the list and the body. Returns the y it ended at. */
  private lines(
    card: CardText,
    parent: SceneObject,
    left: number,
    top: number,
    right: number,
  ): number {
    let y = top;
    const put = (
      name: string,
      text: string,
      dmm: number,
      weight: number,
      colour: vec3,
      x: number,
      line: number,
    ): void => {
      const t = makeText(
        parent,
        name,
        this.font,
        textSize(dmm, 1),
        weight,
        colour,
        HorizontalAlignment.Left,
        ORDER_TEXT,
      );
      t.text = text;
      // How many lines this will take, measured rather than counted in
      // characters: the line is measured unwrapped first, then the wrap is put
      // back. Counting characters put a one-line item on two lines' worth of
      // space and left its mark hanging above the words.
      const taken = wrappedLines(t, text, right - x, dmm);
      // The card's own right edge is the wrap edge, so a long body runs to
      // several lines instead of off the side. layoutRect's bounds are offsets
      // from the Text's own position, which is the left edge of its block.
      t.horizontalOverflow = HorizontalOverflow.Wrap;
      t.layoutRect = layoutFrom(right - x, line);
      // A wrapped block grows about its own middle, so a two-line item centred
      // on one line's place runs back over the item above it. Each block is
      // centred in the whole height it is going to take.
      t.getSceneObject().getTransform().setLocalPosition(new vec3(x, y - (line * taken) / 2, 0));
      y -= line * taken;
    };

    // A stop card's title is Alizarin, with its frame; every other title is
    // Stone (visual-spec.md section 2, "the stop screens' frame and title").
    put(
      "Title",
      card.title,
      TITLE_DMM,
      WEIGHT_SEMIBOLD,
      card.framed ? ALIZARIN : STONE,
      left,
      TITLE_LINE,
    );
    if (card.lead !== "") {
      y -= ROW_GAP;
      put("Lead", card.lead, BODY_DMM, WEIGHT_REGULAR, STONE, left, BODY_LINE);
    }
    if (card.action !== "") {
      y -= BLOCK_GAP;
      put("Action", card.action, TITLE_DMM, WEIGHT_SEMIBOLD, STONE, left, TITLE_LINE);
    }
    if (card.list.length > 0) {
      y -= ROW_GAP;
      for (let i = 0; i < card.list.length; i += 1) {
        // Marked with a grain, not a dot.
        const mark = makeQuad(
          parent,
          "Mark " + (i + 1),
          this.quad,
          this.grainMat,
          ORDER_MARK,
        );
        mark.getTransform().setLocalScale(new vec3(MARK_CM, MARK_CM / 2, 1));
        mark.getTransform().setLocalPosition(new vec3(left + MARK_CM / 2, y - BODY_LINE / 2, 0));
        new Tint(materialOf(mark), STONE, 1);
        put("Item " + (i + 1), card.list[i], BODY_DMM, WEIGHT_REGULAR, STONE, left + LIST_INDENT, BODY_LINE);
      }
    }
    if (card.body !== "") {
      y -= BLOCK_GAP;
      put("Body", card.body, BODY_DMM, WEIGHT_REGULAR, STONE, left, BODY_LINE);
    }
    return y;
  }

  /** The only frame in the Lens: Alizarin, round a stop card. */
  private addFrame(
    parent: SceneObject,
    left: number,
    top: number,
    right: number,
    bottom: number,
  ): void {
    const x0 = left - FRAME_PAD;
    const x1 = right + FRAME_PAD;
    const y0 = bottom - FRAME_PAD;
    const y1 = top + FRAME_PAD;
    const lines: StrokeLine[] = [
      {
        points: [
          [x0, y0],
          [x1, y0],
          [x1, y1],
          [x0, y1],
          [x0, y0],
        ],
        width: FRAME_WIDTH,
      },
    ];
    const o = makeQuad(parent, "Frame", buildStrokeMesh(lines), this.fillMat, ORDER_FRAME);
    new Tint(materialOf(o), ALIZARIN, 1);
  }

  /**
   * One outlined button: the UI Kit's Button in its Secondary style, its border
   * set to Stone and its fill left transparent, with a Lexend label of its own.
   * `chosen` is the setup row's heavier outline and veil of Stone inside.
   */
  private addButton(
    parent: SceneObject,
    label: string,
    answer: string,
    x: number,
    y: number,
    w: number,
    chosen: boolean,
    heightCm?: number,
    atMetres?: number,
  ): void {
    const h = heightCm === undefined ? BUTTON_H : heightCm;
    const metres = atMetres === undefined ? 1 : atMetres;
    const cardId = this.shown;
    const cardKey = this.key;
    const o = global.scene.createSceneObject("Button " + label);
    o.setParent(parent);
    o.getTransform().setLocalPosition(new vec3(x, y, 0));
    o.getTransform().setLocalRotation(quat.quatIdentity());
    o.getTransform().setLocalScale(new vec3(1, 1, 1));

    const button = o.createComponent(Button.getTypeName()) as Button;
    button.setVariant({ theme: "SnapOS3", style: "Secondary", shape: "Rectangle" });
    button.size = new vec3(w, h, 1);

    // The UI Kit makes the visual inside its own initialize, which has not run
    // yet, so the style is set from the Element's onInitialized. It is a replay
    // event, so a button already initialised is styled at once.
    button.onInitialized.add(() => this.style(button, label, chosen));

    const t = makeText(
      o,
      "Label",
      this.font,
      textSize(BUTTON_DMM, metres),
      WEIGHT_SEMIBOLD,
      STONE,
      HorizontalAlignment.Center,
      ORDER_TEXT,
    );
    t.text = label;
    t.getSceneObject().getTransform().setLocalPosition(new vec3(0, 0, 0.4));

    button.onTriggerUp.add(() => this.pressed(cardId, cardKey, answer));
    this.rows.push({ label: label, answer: answer, object: o, button: button });
  }

  /**
   * Stone outline, clear fill. `chosen` is the setup row's heavier outline and
   * the veil of Stone inside it, which is how the clinician sees which ear and
   * how many sessions a day are set (visual-spec.md 9).
   */
  private style(button: Button, label: string, chosen: boolean): void {
    const visual = button.visual;
    if (!(visual instanceof RoundedRectangleVisual)) {
      print('[otohome] the button "' + label + '" has no rounded-rectangle visual to style');
      return;
    }
    visual.isBorderGradient = false;
    visual.borderDefaultColor = stone(chosen ? 1 : 0.82);
    visual.borderHoveredColor = stone(1);
    visual.borderTriggeredColor = stone(1);
    // No filled shape with dark text: the fill stays clear, and the only
    // light inside it is the veil a hover, a press and a chosen row add. The
    // Secondary style fills with a colour rather than a gradient, so the veil
    // is a colour: a gradient set here would never reach the shader.
    visual.defaultBaseType = "Color";
    visual.hoveredBaseType = "Color";
    visual.triggeredBaseType = "Color";
    visual.baseDefaultColor = stone(chosen ? 0.3 : 0);
    visual.baseHoveredColor = stone(chosen ? 0.38 : 0.12);
    visual.baseTriggeredColor = stone(chosen ? 0.44 : 0.2);
  }

  private pressed(cardId: string, cardKey: string, answer: string): void {
    // A press made in the first moments of a card is a press made before the
    // card could be read: the pinch that answered the screen before is still
    // finishing. The flow never hears about it.
    const landedS = getTime() - this.shownAtS;
    this.presses += 1;
    this.lastLandedS = cardKey === this.key ? landedS : -1;
    this.lastTaken = cardKey === this.key && landedS >= SETTLE_S;
    if (cardKey !== this.key || landedS < SETTLE_S) {
      print("[otohome] a press on " + cardKey + " came too early, or after the card went");
      return;
    }
    // A setup row changes the choice and redraws that card; anything else is the
    // flow's to decide.
    if (answer.indexOf("row0:") === 0) {
      this.ear = answer.slice(5).toLowerCase();
      this.send(cardId, cardKey, "setup-changed");
      return;
    }
    if (answer.indexOf("row1:") === 0) {
      this.sessionsADay = Number(answer.slice(5));
      this.send(cardId, cardKey, "setup-changed");
      return;
    }
    this.send(cardId, cardKey, answer);
  }

  private send(cardId: string, cardKey: string, answer: string): void {
    this.onPress({ cardId: cardId, cardKey: cardKey, answer: answer, setup: this.setup() });
  }

  private setup(): { ear: string; sessionsADay: number } {
    return { ear: this.ear, sessionsADay: this.sessionsADay };
  }
}

/**
 * How wide the first `chars` characters of a Text are. Lens Studio measures
 * them for us, which beats counting characters: Lexend's letters are not all
 * one width, and this width is where the rest of the line starts. `fallback`
 * is used where the measurement is not available.
 */
function measuredWidth(t: Text, chars: number, fallback: number): number {
  const box = t.getBoundingBox(0, chars);
  if (!box) {
    return fallback;
  }
  const w = box.right - box.left;
  return isFinite(w) && w > 0 ? w : fallback;
}

function capitalised(s: string): string {
  return s.length === 0 ? s : s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * How many lines a wrapped string takes, so the next block clears it. The
 * width is measured off the Text itself with the wrap off, which is what the
 * line will actually be; counting characters at an average advance is a
 * guess, and a guess one character too wide moves a mark off its own words.
 */
function wrappedLines(t: Text, text: string, widthCm: number, dmm: number): number {
  const perLine = Math.max(8, Math.floor(widthCm / ((dmm / BODY_DMM) * CHAR_CM)));
  const counted = Math.max(1, Math.ceil(text.length / perLine));
  t.horizontalOverflow = HorizontalOverflow.Overflow;
  const whole = measuredWidth(t, text.length, -1);
  if (whole <= 0) {
    return counted;
  }
  return Math.max(1, Math.ceil(whole / widthCm - 1e-6));
}
