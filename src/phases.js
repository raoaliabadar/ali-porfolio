// "What I do" pin timeline (fractions of the #steps pin), shared by ui.js, main.js, inkpot.js, ink.js and folder.js.
// The pot tips over at the start and pours a little with each step; once the list is done the ink fills the page,
// the red gathers into a manila client folder, it opens, its pages fan out, then its two halves part onto the Toolkit cream.
export const PH = {
  stepsEnd: 0.386,          // the list walks its three steps over [0, stepsEnd], then fades out
  tip: [0.03, 0.064],       // the pot falls onto its side
  pulses: [0.077, 0.129, 0.257], // a heavier pour as each step comes in
  rise: [0.043, 0.386],     // the ink level while the list shows (stays low, under the text)
  flood: [0.403, 0.549],    // then it fills the page
  sink: [0.497, 0.566],     // the pot goes under
  shrink: [0.566, 0.643],   // the red gathers into the folder's shape, cream all round
  folderIn: [0.639, 0.664], // the client folder fades in over the red block
  open: [0.67, 0.74],       // the cover swings open on its left edge
  fan: [0.75, 0.88],        // the pages fan out (phones: dealt one at a time)
  apart: [0.92, 0.99],      // the two halves move to the left and right edges and fade
};

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const seg = (a, [s, e]) => clamp01((a - s) / (e - s));
export const smooth = (t) => t * t * (3 - 2 * t);
export const CREAM = '#f4ecdc'; // the Toolkit section's background
