// Where each grain settles inside the ring, from .design/brand/lens/grain-layout.json.
// Where each grain settles inside the ring. Coordinates are in units of the ring's inner radius (inner radius = outer radius x (1 - 2 x stroke_over_diameter)), origin at the ring's centre, x to the right, y up in the room (the grains are not turned with the ring's gap). Grain i appears when the hold timer passes i seconds, and stays. length is the grain's long axis in the same units; its texture (grain.png) is 2:1. Every grain is the same shape and lies level.

export interface GrainSpot {
  x: number;
  y: number;
  rot_deg: number;
  variant: number;
}

export const STROKE_OVER_DIAMETER = 0.2;
export const INNER_RADIUS_OVER_OUTER = 0.6;
export const GRAIN_LENGTH = 0.305;

export const GRAIN_SPOTS: GrainSpot[] = [
  { x: 0, y: -0.8394, rot_deg: 0, variant: 0 },
  { x: -0.1769, y: -0.6411, rot_deg: 0, variant: 0 },
  { x: 0.1769, y: -0.6411, rot_deg: 0, variant: 0 },
  { x: -0.5307, y: -0.6411, rot_deg: 0, variant: 0 },
  { x: 0.5307, y: -0.6411, rot_deg: 0, variant: 0 },
  { x: 0, y: -0.4429, rot_deg: 0, variant: 0 },
  { x: -0.3538, y: -0.4429, rot_deg: 0, variant: 0 },
  { x: 0.3538, y: -0.4429, rot_deg: 0, variant: 0 },
  { x: -0.1769, y: -0.2446, rot_deg: 0, variant: 0 },
  { x: 0.1769, y: -0.2446, rot_deg: 0, variant: 0 },
  { x: -0.5307, y: -0.2446, rot_deg: 0, variant: 0 },
  { x: 0.5307, y: -0.2446, rot_deg: 0, variant: 0 },
  { x: 0, y: -0.0464, rot_deg: 0, variant: 0 },
  { x: -0.3538, y: -0.0464, rot_deg: 0, variant: 0 },
  { x: 0.3538, y: -0.0464, rot_deg: 0, variant: 0 },
  { x: -0.7076, y: -0.0464, rot_deg: 0, variant: 0 },
  { x: 0.7076, y: -0.0464, rot_deg: 0, variant: 0 },
  { x: -0.1769, y: 0.1519, rot_deg: 0, variant: 0 },
  { x: 0.1769, y: 0.1519, rot_deg: 0, variant: 0 },
  { x: -0.5307, y: 0.1519, rot_deg: 0, variant: 0 },
  { x: 0.5307, y: 0.1519, rot_deg: 0, variant: 0 },
  { x: 0, y: 0.3502, rot_deg: 0, variant: 0 },
  { x: -0.3538, y: 0.3502, rot_deg: 0, variant: 0 },
  { x: 0.3538, y: 0.3502, rot_deg: 0, variant: 0 },
  { x: -0.7076, y: 0.3502, rot_deg: 0, variant: 0 },
  { x: 0.7076, y: 0.3502, rot_deg: 0, variant: 0 },
  { x: -0.1769, y: 0.5484, rot_deg: 0, variant: 0 },
  { x: 0.1769, y: 0.5484, rot_deg: 0, variant: 0 },
  { x: -0.5307, y: 0.5484, rot_deg: 0, variant: 0 },
  { x: 0.5307, y: 0.5484, rot_deg: 0, variant: 0 },
];
