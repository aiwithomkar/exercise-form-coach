import { PERFORMANCE } from '../utils/constants.js';

/**
 * Calculate the angle at point B formed by points A-B-C using atan2.
 * Returns angle in degrees (0-180).
 *
 * @param {{x: number, y: number}} a - first point
 * @param {{x: number, y: number}} b - middle point (vertex of the angle)
 * @param {{x: number, y: number}} c - third point
 * @returns {number} angle in degrees
 */
export function calculateAngle(a, b, c) {
  const v1x = a.x - b.x;
  const v1y = a.y - b.y;
  const v2x = c.x - b.x;
  const v2y = c.y - b.y;

  // Cross product magnitude (for atan2 numerator)
  const cross = Math.abs(v1x * v2y - v1y * v2x);
  // Dot product (for atan2 denominator)
  const dot = v1x * v2x + v1y * v2y;

  const angleRad = Math.atan2(cross, dot);
  return angleRad * (180 / Math.PI);
}

/**
 * Calculate the angle between a body segment and the vertical axis.
 * Returns degrees from vertical (0 = perfectly upright).
 *
 * @param {{x: number, y: number}} top - upper point (e.g., shoulder)
 * @param {{x: number, y: number}} bottom - lower point (e.g., hip)
 * @returns {number} angle from vertical in degrees
 */
export function angleFromVertical(top, bottom) {
  const dx = top.x - bottom.x;
  const dy = top.y - bottom.y;
  // atan2 gives angle from positive x-axis; we want from vertical (negative y-axis)
  const angleRad = Math.atan2(Math.abs(dx), Math.abs(dy));
  return angleRad * (180 / Math.PI);
}

/**
 * Check if all required landmarks have sufficient visibility.
 *
 * @param {Array} landmarks - full landmarks array
 * @param {Array<number>} indices - landmark indices to check
 * @returns {boolean} true if all landmarks are above visibility threshold
 */
export function landmarksVisible(landmarks, indices) {
  return indices.every(
    (i) => landmarks[i] && landmarks[i].visibility >= PERFORMANCE.VISIBILITY_THRESHOLD
  );
}
