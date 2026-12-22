// The projected centre stays at the verse's position. Find the largest scale
// whose entire outline fits inside the screen and outside each control.
// In clip space each corner is centre + scale * delta, so the inequalities
// also remain exact with perspective (unlike scaling a projected pixel box).
export function clipCentre(m, x, y, z) {
  return {
    x: m[0] * x + m[4] * y + m[8] * z + m[12],
    y: m[1] * x + m[5] * y + m[9] * z + m[13],
    w: m[3] * x + m[7] * y + m[11] * z + m[15]
  };
}

export function clipOffsets(m, corners) {
  return corners.map(({ x, y, z }) => ({
    x: m[0] * x + m[4] * y + m[8] * z,
    y: m[1] * x + m[5] * y + m[9] * z,
    w: m[3] * x + m[7] * y + m[11] * z
  }));
}

export function fitRegion(width, height, blockers, pad) {
  const x = n => n * 2 / width - 1, y = n => 1 - n * 2 / height;
  return {
    screen: { left: x(pad), right: x(width - pad), top: y(pad), bottom: y(height - pad) },
    blocked: blockers.filter(r => r.right > r.left && r.bottom > r.top).map(r => ({
      left: x(r.left - pad), right: x(r.right + pad), top: y(r.top - pad), bottom: y(r.bottom + pad)
    }))
  };
}

export function plateFit(c, offsets, size, { screen, blocked }) {
  if (!(size > 0) || c.w <= 0.3) return 0;
  const x = c.x / c.w, y = c.y / c.w;
  if (x < screen.left || x > screen.right || y < screen.bottom || y > screen.top) return 0;
  // Largest uniform multiplier (relative to size) satisfying one clip plane.
  const limit = (axis, sign, bound) => {
    const room = sign * (bound * c.w - c[axis]);
    if (room < 0) return 0;
    let rate = 0;
    for (const d of offsets) rate = Math.max(rate, sign * (d[axis] - bound * d.w) * size);
    return rate > 0 ? Math.min(1, room / rate) : 1;
  };
  let fit = Math.min(limit('x', -1, screen.left), limit('x', 1, screen.right),
    limit('y', -1, screen.bottom), limit('y', 1, screen.top));
  // Do not let a corner cross the near plane.
  for (const d of offsets) if (d.w < 0) fit = Math.min(fit, (c.w - 0.3) / (-d.w * size));
  for (const b of blocked) {
    // Entire outline must lie to at least one side of this rectangle.
    let free = 0;
    if (x <= b.left) free = Math.max(free, limit('x', 1, b.left));
    if (x >= b.right) free = Math.max(free, limit('x', -1, b.right));
    if (y >= b.top) free = Math.max(free, limit('y', -1, b.top));
    if (y <= b.bottom) free = Math.max(free, limit('y', 1, b.bottom));
    fit = Math.min(fit, free);
    if (fit <= 0) return 0;
  }
  return Math.max(0, Math.min(1, fit));
}

export function plateBox(c, offsets, size, width, height) {
  const px = x => (x + 1) * width / 2, py = y => (1 - y) * height / 2;
  const box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity, cx: px(c.x / c.w), cy: py(c.y / c.w), size };
  for (const d of offsets) {
    const w = c.w + d.w * size, x = px((c.x + d.x * size) / w), y = py((c.y + d.y * size) / w);
    box.left = Math.min(box.left, x); box.right = Math.max(box.right, x);
    box.top = Math.min(box.top, y); box.bottom = Math.max(box.bottom, y);
  }
  return box;
}
