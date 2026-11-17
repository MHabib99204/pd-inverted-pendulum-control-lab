export const MAX_DISPLAY_ANGLE = 1.25;
export const READOUT_BOTTOM = 222;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function pendulumGeometry(width: number, height: number, length: number, mass: number, theta: number) {
  const sceneWidth = width * 0.59;
  const groundY = height * 0.86;
  const pivotX = sceneWidth * 0.52;
  const cartWidth = clamp(sceneWidth * 0.25, 135, 210);
  const cartHeight = cartWidth * 0.34;
  const pivotY = groundY - cartHeight;
  const bobRadius = 14 + 4.5 * Math.sqrt(mass);
  // Leave the mass and rod below the readouts, including at the upright angle,
  // and inside the physical scene throughout the supported angle range.
  const verticalRoom = pivotY - READOUT_BOTTOM - bobRadius;
  const horizontalRoom = (Math.min(pivotX - 24, sceneWidth - 24 - pivotX) - bobRadius) / Math.sin(MAX_DISPLAY_ANGLE);
  const rodLength = Math.min(clamp(height * 0.43 * length, height * 0.24, height * 0.52), verticalRoom, horizontalRoom);
  const displayTheta = clamp(theta, -MAX_DISPLAY_ANGLE, MAX_DISPLAY_ANGLE);
  const bobX = pivotX + rodLength * Math.sin(displayTheta);
  const bobY = pivotY - rodLength * Math.cos(displayTheta);
  return { height, sceneWidth, groundY, pivotX, pivotY, cartWidth, cartHeight, rodLength, bobRadius, displayTheta, bobX, bobY };
}

export function hitsPendulum(point: { x: number; y: number }, shape: ReturnType<typeof pendulumGeometry>) {
  if (point.x < 0 || point.x >= shape.sceneWidth || point.y < 0 || point.y >= shape.height) return false;
  if (Math.hypot(point.x - shape.bobX, point.y - shape.bobY) <= shape.bobRadius + 8) return true;
  const dx = shape.bobX - shape.pivotX;
  const dy = shape.bobY - shape.pivotY;
  const fraction = ((point.x - shape.pivotX) * dx + (point.y - shape.pivotY) * dy) / (shape.rodLength ** 2);
  if (fraction < 0.1 || fraction > 1) return false;
  return Math.hypot(point.x - shape.pivotX - fraction * dx, point.y - shape.pivotY - fraction * dy) <= 12;
}
