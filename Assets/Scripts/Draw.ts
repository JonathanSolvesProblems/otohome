// What the ring, the cards and the record all draw with: the unit quad, a mesh
// built from stroked polylines, the solid forms of the ring and the grain, text
// at a size in dmm, and the colours.
//
// Settled in the preview before anything was built on it, and kept here so one
// reading covers every surface:
//  - quat.lookAt(forward, up) turns the object's local +Z onto `forward`.
//  - the plane mesh preset lies in its own XZ plane with its UV frame turned
//    against its axes, so the quad here is built in XY with its face along +Z
//    and its own UVs. v runs bottom to top.
//  - a Text at world scale is `size / 43.886` cm per em, so a size in dmm at a
//    distance is dmm / 10 * metres * 43.886.

import { RAMP_STEPS, SolidForm, rampBytes } from "./Logic/Solid";

const DEG = Math.PI / 180;

/** The four colours of devpost/visual-spec.md section 2, as the display's lights. */
export const CALCEIN = new vec3(0.5765, 0.9098, 0.4);
export const STONE = new vec3(0.902, 0.9098, 0.8627);
export const STONE_DIM = new vec3(0.6627, 0.6784, 0.6078);
export const ALIZARIN = new vec3(1, 0.4196, 0.3608);

/** A Text's `size` for a type size in dmm seen from this many metres. */
export function textSize(dmm: number, metres: number): number {
  return (dmm / 10) * metres * 43.886;
}

export const WEIGHT_LIGHT = 300;
export const WEIGHT_REGULAR = 400;
export const WEIGHT_SEMIBOLD = 600;

/**
 * One unit quad in XY, face along +Z, with its own UVs. The plane preset's UV
 * frame is turned against its axes, so the Lens builds its own and leaves
 * nothing to guess: the texture's top edge comes out up, which is what puts the
 * ring's gap, drawn gap-up, up.
 */
export function buildQuad(): RenderMesh {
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

/**
 * A mesh from one of the solid forms of Logic/Solid.ts, in the quad's own
 * layout so the same material draws either. Built once at startup and never
 * touched again: a form does not change, it is only shown, hidden and faded.
 */
export function buildSolid(form: SolidForm): RenderMesh {
  const builder = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3 },
    { name: "texture0", components: 2 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;
  builder.appendVerticesInterleaved(form.vertices);
  builder.appendIndices(form.indices);
  builder.updateMesh();
  return builder.getMesh();
}

/** Rows of a ramp texture. They are all the same, so which one is up is no matter. */
const RAMP_ROWS = 2;

/**
 * The ramp of one colour as a texture: every brightness a solid form of that
 * colour can show, from its underside to its brightest facet, in one row. A
 * form's vertices each carry a place along it (Logic/Solid.ts), which is how a
 * form is shaded with no light in the scene. Made once at startup.
 */
export function buildRamp(rgb: vec3): Texture {
  const row = rampBytes([rgb.x, rgb.y, rgb.z]);
  const data = new Uint8Array(RAMP_STEPS * RAMP_ROWS * 4);
  for (let r = 0; r < RAMP_ROWS; r += 1) {
    data.set(row, r * RAMP_STEPS * 4);
  }
  const texture = ProceduralTextureProvider.createWithFormat(
    RAMP_STEPS,
    RAMP_ROWS,
    TextureFormat.RGBA8Unorm,
  );
  (texture.control as ProceduralTextureProvider).setPixels(0, 0, RAMP_STEPS, RAMP_ROWS, data);
  return texture;
}

/**
 * Turn a flat form's material into a solid form's: the ramp in place of the
 * drawing, and one side only, so the far side of a form is never drawn through
 * its near side. The material keeps its depth test off, as the flat forms have
 * it, so the room in the preview can never hide the ring. That is safe for
 * these forms because the ring always faces the head: seen from on or near its
 * axis, no surface facing the eye lies in front of another, which
 * tests/unit/solid.test.mjs counts from the head and from each eye.
 */
export function useRamp(material: Material, ramp: Texture): void {
  const pass = material.mainPass;
  pass.baseTex = ramp;
  pass.twoSided = false;
  pass.cullMode = CullMode.Back;
  pass.depthTest = false;
  pass.depthWrite = false;
}

/** A polyline to be drawn as a stroke of one width, in centimetres, in XY. */
export interface StrokeLine {
  points: number[][];
  width: number;
}

/** Segments of the half-disc that rounds a stroke's ends, as the record's dots. */
const CAP_STEPS = 8;

/**
 * One mesh for a set of stroked polylines: a mitred strip along each line with a
 * half-disc at each end, so the stroke has the round cap the record is drawn
 * with. A one-point line becomes a whole disc, which is how a position not
 * reached is drawn as heavy dots.
 *
 * The strip does not overlap itself, so the mesh can be drawn at less than full
 * opacity without a join showing twice as bright.
 */
export function buildStrokeMesh(lines: readonly StrokeLine[]): RenderMesh {
  const builder = new MeshBuilder([
    { name: "position", components: 3 },
    { name: "normal", components: 3 },
    { name: "texture0", components: 2 },
  ]);
  builder.topology = MeshTopology.Triangles;
  builder.indexType = MeshIndexType.UInt16;

  const verts: number[] = [];
  const indices: number[] = [];

  const push = (x: number, y: number): number => {
    const i = verts.length / 8;
    // The fill material has no base texture, so the UV is there to match the
    // quad's attribute set, not to be read.
    verts.push(x, y, 0, 0, 0, 1, 0, 0);
    return i;
  };

  const disc = (cx: number, cy: number, r: number): void => {
    const centre = push(cx, cy);
    let first = -1;
    let previous = -1;
    for (let k = 0; k <= CAP_STEPS * 2; k += 1) {
      const a = (k / (CAP_STEPS * 2)) * 360 * DEG;
      const v = push(cx + r * Math.cos(a), cy + r * Math.sin(a));
      if (first < 0) {
        first = v;
      }
      if (previous >= 0) {
        indices.push(centre, previous, v);
      }
      previous = v;
    }
  };

  for (let i = 0; i < lines.length; i += 1) {
    const pts = lines[i].points;
    const half = lines[i].width / 2;
    if (pts.length < 2) {
      if (pts.length === 1) {
        disc(pts[0][0], pts[0][1], half);
      }
      continue;
    }

    // One pair of offset vertices per point, the offset along the average of
    // the two neighbouring segment normals so the join closes cleanly.
    let left = -1;
    let right = -1;
    for (let p = 0; p < pts.length; p += 1) {
      const before = p > 0 ? p - 1 : p;
      const after = p < pts.length - 1 ? p + 1 : p;
      let nx = pts[after][1] - pts[before][1];
      let ny = -(pts[after][0] - pts[before][0]);
      const len = Math.sqrt(nx * nx + ny * ny);
      if (len < 1e-9) {
        continue;
      }
      nx = (nx / len) * half;
      ny = (ny / len) * half;
      const l = push(pts[p][0] + nx, pts[p][1] + ny);
      const r = push(pts[p][0] - nx, pts[p][1] - ny);
      if (left >= 0) {
        indices.push(left, right, l);
        indices.push(l, right, r);
      }
      left = l;
      right = r;
    }
    // The round caps, so the ends match the stroke the record is drawn with.
    disc(pts[0][0], pts[0][1], half);
    disc(pts[pts.length - 1][0], pts[pts.length - 1][1], half);
  }

  if (indices.length === 0) {
    // An empty mesh would be a null draw; one degenerate triangle is simpler to
    // reason about than a visual with no mesh at all.
    push(0, 0);
    push(0, 0);
    push(0, 0);
    indices.push(0, 1, 2);
  }

  builder.appendVerticesInterleaved(verts);
  builder.appendIndices(indices);
  builder.updateMesh();
  return builder.getMesh();
}

/** A Text drawn as light: Stone or another of the four colours, no plate. */
export function makeText(
  parent: SceneObject,
  name: string,
  font: Font,
  size: number,
  weight: number,
  colour: vec3,
  align: HorizontalAlignment,
  order: number,
): Text {
  const o = global.scene.createSceneObject(name);
  o.setParent(parent);
  const t = o.createComponent("Component.Text") as Text;
  t.text = "";
  t.font = font;
  t.size = size;
  t.weight = weight;
  t.horizontalAlignment = align;
  t.verticalAlignment = VerticalAlignment.Center;
  t.textFill.mode = TextFillMode.Solid;
  t.textFill.color = new vec4(colour.x, colour.y, colour.z, 1);
  t.renderOrder = order;
  return t;
}

/** A quad with its own copy of a material, so one can fade without the rest. */
export function makeQuad(
  parent: SceneObject,
  name: string,
  mesh: RenderMesh,
  material: Material,
  order: number,
): SceneObject {
  const o = global.scene.createSceneObject(name);
  o.setParent(parent);
  const v = o.createComponent("Component.RenderMeshVisual") as RenderMeshVisual;
  v.mesh = mesh;
  v.clearMaterials();
  v.addMaterial(material.clone());
  v.renderOrder = order;
  return o;
}

export function materialOf(o: SceneObject): Material {
  return (o.getComponent("Component.RenderMeshVisual") as RenderMeshVisual).mainMaterial;
}

/** One material whose colour is written only when it changes. */
export class Tint {
  private m: Material;
  private c: vec4;
  private a: number;

  constructor(m: Material, rgb: vec3, alpha: number) {
    this.m = m;
    this.c = new vec4(rgb.x, rgb.y, rgb.z, alpha);
    this.a = alpha;
    m.mainPass.baseColor = this.c;
  }

  set(alpha: number): void {
    if (Math.abs(this.a - alpha) < 1e-4) {
      return;
    }
    this.a = alpha;
    this.c.w = alpha;
    this.m.mainPass.baseColor = this.c;
  }
}
