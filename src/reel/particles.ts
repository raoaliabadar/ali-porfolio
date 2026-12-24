// Positions and velocities are in the original portrait's 720 × 768 coordinate system.
export const WIDTH = 720;
export const HEIGHT = 768;
export const INTRO_SECONDS = 2.82;
export const REWIND_SECONDS = 0.68;

export type DotGrid = {
  columns: number; rows: number; count: number; step: number;
  originCol: number; originRow: number; radii: string;
};

const tau = 2 * Math.PI;
const ease = (t: number) => t * t * (3 - 2 * t);
const unit = (t: number) => Math.max(0, Math.min(1, t));

function randomSource() {
  let seed = 80317;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

export function createField(grid: DotGrid) {
  const count = grid.count;
  const values = () => new Float32Array(count);
  const homeX = values(), homeY = values(), radius = values();
  const x = values(), y = values(), size = values();
  const cloudX = values(), cloudY = values(), cloudSize = values();
  const spin = values(), arrival = values(), twist = values(), power = values();
  const offsetX = values(), offsetY = values(), vx = values(), vy = values();
  const random = randomSource();
  const data = atob(grid.radii);
  const pitch = grid.step * Math.sqrt(3) / 2;
  let i = 0;

  // Keep the original staggered grid fixed. Only drawing positions may move.
  for (let row = 0; row < grid.rows; row++) {
    const ry = row - grid.originRow;
    for (let col = 0; col < grid.columns; col++) {
      const level = data.charCodeAt(row * grid.columns + col);
      if (!level) continue;
      const px = 320.45 + (col - grid.originCol + (ry % 2) / 2) * grid.step;
      const py = 224.8 + ry * pitch;
      homeX[i] = px;
      homeY[i] = py;
      radius[i] = level / 255 * grid.step * 0.477;

      // Loose streams of dots spiral inward from different depths.
      const depth = Math.pow(random(), 0.74);
      const lane = Math.floor(3 * random());
      const spread = (random() + random() + random() - 1.5) * 0.63;
      const angle = lane * tau / 3 + depth * 4.05 + spread;
      const reach = 35 + depth * 280 + (random() + random() - 1) * 57;
      cloudX[i] = Math.cos(angle) * reach;
      cloudY[i] = Math.sin(angle) * reach;
      const flake = random();
      cloudSize[i] = grid.step * (0.062 + 0.275 * flake ** 3 + 0.098 * random());
      spin[i] = 1.43 + (1 - depth) * 1.25 + 0.56 * random();
      const wave = unit(Math.hypot(px - 356, py - 225) / 540);
      arrival[i] = 1 / (0.48 + 0.25 * wave + 0.27 * random());
      twist[i] = (random() - 0.5) * 3.70;
      power[i] = 0.16 + 1.62 * random() ** 1.35;
      i++;
    }
  }
  if (i !== count) throw new Error("Incomplete dot data");

  // The replay starts at the current pose, even if interrupted mid-flight.
  let startPose: { x: Float32Array; y: Float32Array; r: Float32Array } | undefined;
  let moving = false;
  function replay() {
    startPose = { x: x.slice(), y: y.slice(), r: size.slice() };
    offsetX.fill(0); offsetY.fill(0); vx.fill(0); vy.fill(0);
    moving = false;
  }

  // Apply a short impulse along the swept pointer segment. There is no
  // persistent force, so even a stationary pointer lets the portrait heal.
  function scatter(ax: number, ay: number, bx: number, by: number, range: number, gain: number) {
    const sx = bx - ax, sy = by - ay;
    const inv = 1 / (sx * sx + sy * sy || 1);
    const range2 = range * range;
    for (let j = 0; j < count; j++) {
      const u = unit(((x[j] - ax) * sx + (y[j] - ay) * sy) * inv);
      const dx = x[j] - (ax + sx * u), dy = y[j] - (ay + sy * u);
      const d2 = dx * dx + dy * dy;
      if (d2 >= range2) continue;
      const distance = Math.sqrt(d2);
      const impact = 17.8 * range * gain * power[j] * ease(1 - distance / range);
      const direction = Math.atan2(dy, dx) + twist[j];
      const tx = vx[j] + impact * Math.cos(direction);
      const ty = vy[j] + impact * Math.sin(direction);
      const limit = Math.min(1, 3180 / (Math.sqrt(tx * tx + ty * ty) || 1));
      vx[j] = tx * limit;
      vy[j] = ty * limit;
      moving = true;
    }
  }

  // Integrate an underdamped spring analytically for frame-rate independence.
  function update(time: number, dt: number) {
    const intro = time < INTRO_SECONDS;
    const back = time < 0 && startPose ? ease(unit(-time / REWIND_SECONDS)) : 0;
    if (!back) startPose = undefined;
    const drag = 6.8, omega = 6.25;
    const decay = Math.exp(-drag * dt);
    const c = Math.cos(omega * dt) * decay;
    const s = Math.sin(omega * dt) * decay / omega;
    const pos = c + drag * s, vel = c - drag * s, force = -(omega * omega + drag * drag) * s;
    let active = false;
    for (let j = 0; j < count; j++) {
      let px = homeX[j], py = homeY[j], r = radius[j];
      if (intro) {
        const t = Math.max(0, time / INTRO_SECONDS) * arrival[j];
        if (t < 1) {
          const mix = 1 - t * t * t * (10 + t * (6 * t - 15));
          const angle = spin[j] * (t - 0.3 * t * t) - 0.64 * back;
          const cos = Math.cos(angle), sin = Math.sin(angle);
          const a = cloudX[j] * cos - cloudY[j] * sin;
          const b = cloudX[j] * sin + cloudY[j] * cos;
          px += (360 + a - px) * mix;
          py += (384 + 1.055 * b - py) * mix;
          r += (cloudSize[j] - r) * Math.sqrt(mix);
          if (back && startPose) {
            px += (startPose.x[j] - px) * back;
            py += (startPose.y[j] - py) * back;
            r += (startPose.r[j] - r) * back;
          }
        }
      }
      if (moving && (offsetX[j] || offsetY[j] || vx[j] || vy[j])) {
        const dx = offsetX[j], dy = offsetY[j], ux = vx[j], uy = vy[j];
        const nx = dx * pos + ux * s, ny = dy * pos + uy * s;
        const sx = ux * vel + dx * force, sy = uy * vel + dy * force;
        if (nx * nx + ny * ny + 0.01 * (sx * sx + sy * sy) > 0.0004) {
          offsetX[j] = nx; offsetY[j] = ny;
          vx[j] = sx; vy[j] = sy;
          px += nx; py += ny;
          active = true;
        } else {
          offsetX[j] = offsetY[j] = vx[j] = vy[j] = 0;
        }
      }
      x[j] = px; y[j] = py; size[j] = r;
    }
    moving = active;
    return intro || moving;
  }

  return { x, y, size, update, scatter, replay };
}

export type ParticleField = ReturnType<typeof createField>;

// Rasterize the small antialiased disks into a shared buffer. Each frame
// takes one canvas upload, even for the 56,913-dot portrait.
export function drawDots(field: ParticleField, buffer: Uint8ClampedArray, scale: number, clear: Uint32Array, color: number) {
  const width = WIDTH * scale, height = HEIGHT * scale;
  clear.fill(color);
  const { x, y, size } = field;
  for (let i = 0; i < x.length; i++) {
    const cx = x[i] * scale - 0.5, cy = y[i] * scale - 0.5;
    const r = size[i] * scale, rr = r * r;
    const edge = Math.max(r, 0.78);
    const outer = rr + edge;
    const spread = Math.sqrt(outer);
    const slope = rr < edge ? 2 * rr / (outer * outer) : 0.5 / edge;
    const lo = Math.max(0, Math.ceil(cx - spread)), hi = Math.min(width - 1, Math.floor(cx + spread));
    const top = Math.max(0, Math.ceil(cy - spread)), bottom = Math.min(height - 1, Math.floor(cy + spread));
    for (let j = top; j <= bottom; j++) {
      const chord = outer - (j - cy) * (j - cy);
      let index = ((j * width + lo) << 2) + 3;
      for (let k = lo; k <= hi; k++, index += 4) {
        const m = (chord - (k - cx) * (k - cx)) * slope;
        if (m > 0) buffer[index] = m >= 1 ? 255 : buffer[index] + (255 - buffer[index]) * m;
      }
    }
  }
}
