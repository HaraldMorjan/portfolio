// The green line of the About section. Positions are in steps of the dotted
// background (24 px), one stop per entry of `topSkills` in portfolio.json.
export const STEP = 24;

export const STOPS = {
  wide: [[3, 3], [5, 6], [5, 9], [2, 12], [2, 15], [4, 18]],
  small: [[1, 2], [3, 5], [3, 8], [1, 11], [1, 14], [2, 17]],
};

// SVG path through a list of points, with rounded corners.
export function roundedPath(points, radius = 11) {
  const path = points.filter(([x, y], i) => !i || x !== points[i - 1][0] || y !== points[i - 1][1]);
  let d = `M${path[0]}`;
  for (let i = 1; i < path.length - 1; i++) {
    const [[ax, ay], [bx, by], [cx, cy]] = [path[i - 1], path[i], path[i + 1]];
    const before = Math.hypot(ax - bx, ay - by);
    const after = Math.hypot(cx - bx, cy - by);
    const r = Math.min(radius, before / 2, after / 2);
    d += `L${bx + ((ax - bx) / before) * r} ${by + ((ay - by) / before) * r}`;
    d += `Q${bx} ${by} ${bx + ((cx - bx) / after) * r} ${by + ((cy - by) / after) * r}`;
  }
  return `${d}L${path.at(-1)}`;
}

// From above the first stop to the last one, changing columns at 45 degrees.
export function stopsPath(stops, top, [left, down] = [0, 0]) {
  const points = [[stops[0][0] * STEP, top]];
  for (const [column, row] of stops) {
    const [x, y] = [column * STEP, row * STEP];
    const [from, above] = points.at(-1);
    const slope = Math.abs(x - from);
    const straight = Math.min(STEP / 2, (y - above - slope) / 2);
    if (slope) points.push([from, y - straight - slope], [x, y - straight]);
    points.push([x, y]);
  }
  return roundedPath(points.map(([x, y]) => [x + left, y + down]));
}
