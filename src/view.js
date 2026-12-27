// A camera: turns points of the body into points on a page.

export function camera({ turn = 0, tilt = 0, distance = 9, zoom = 1, centre = [0, 0], target = [0, 0, 0] } = {}) {
  const [ct, st, cl, sl] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
  return ([px, py, pz]) => {
    const x = px - target[0];
    const y = py - target[1];
    const z = pz - target[2];
    const x1 = x * ct + z * st;
    const z1 = z * ct - x * st;
    const y1 = y * cl - z1 * sl;
    const z2 = z1 * cl + y * sl;
    const near = (distance * zoom) / (distance - z2);
    return [centre[0] + x1 * near, centre[1] - y1 * near, z2, near];
  };
}

/** The outline round a set of points (Andrew's monotone chain). */
export function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => {
    const out = [];
    for (const p of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
