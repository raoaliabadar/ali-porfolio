// "What I do" pin timeline (fractions of the #steps pin), shared by ui.js, main.js and folder.js.
// The list walks its three steps (with the ink mark beside it, src/inkfx.js), fades, and the section turns the
// Toolkit cream; then the manila client folder fades in, opens, its pages fan out, and its two halves part.
export const PH = {
  stepsEnd: 0.5,            // the list walks its three steps over [0, stepsEnd], then fades out
  folderIn: [0.53, 0.58],   // the client folder fades in
  open: [0.6, 0.68],        // the cover swings open on its left edge
  fan: [0.7, 0.86],         // the pages fan out (phones: dealt one at a time)
  apart: [0.9, 0.985],      // the two halves move to the left and right edges and fade
};

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const seg = (a, [s, e]) => clamp01((a - s) / (e - s));
export const smooth = (t) => t * t * (3 - 2 * t);
export const CREAM = '#f4ecdc'; // the Toolkit section's background
