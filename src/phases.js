// "What I do" pin timeline (fractions of the #steps pin), shared by ui.js, main.js, inkpot.js, ink.js and binder.js.
// The pot tips over at the start and pours a little with each step; once the list is done the ink fills the page,
// the red gathers into a ring binder, the binder opens and its two halves part left and right onto the Toolkit cream.
export const PH = {
  stepsEnd: 0.45,          // the list walks its three steps over [0, stepsEnd], then fades out
  tip: [0.035, 0.075],     // the pot falls onto its side
  pulses: [0.09, 0.15, 0.3], // a heavier pour as each step comes in
  rise: [0.05, 0.45],      // the ink level while the list shows (stays low, under the text)
  flood: [0.47, 0.64],     // then it fills the page
  sink: [0.58, 0.66],      // the pot goes under
  shrink: [0.66, 0.75],    // the red gathers into the binder's shape, cream all round
  binderIn: [0.745, 0.775],  // the binder fades in over the red block
  open: [0.78, 0.87],      // the front cover swings open
  apart: [0.87, 0.985],    // the two halves move to the left and right edges and fade
};

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const seg = (a, [s, e]) => clamp01((a - s) / (e - s));
export const smooth = (t) => t * t * (3 - 2 * t);
export const CREAM = '#f4ecdc'; // the Toolkit section's background
