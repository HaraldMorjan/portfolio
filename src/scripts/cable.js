// The green cable of the page, drawn on a canvas: it draws itself in, carries
// pulses of light and can be plucked. The hero and About use it.
import { clamp } from "./onScreen.js";

const GAP = 5; // px between the points of the cable
const GLOW = [
  { alpha: 0.16, length: 34, thick: 20, color: "#7dff86" },
  { alpha: 0.28, length: 26, thick: 13, color: "#a6ffa6" },
  { alpha: 0.6, length: 18, thick: 6, color: "#dcffd6" },
  { alpha: 1, length: 9, thick: 3, color: "#ffffff" },
];
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const ruler = () => document.createElementNS("http://www.w3.org/2000/svg", "path");

// onStop(i) runs when the cable or a pulse gets to a stop, onEnd() when a pulse
// leaves the cable.
export function createCable(canvas, { onStop, onEnd } = {}) {
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let ratio = 1;
  let width = 1;
  let height = 1;
  let track = { d: "" }; // the last path and its points
  let points = [];
  let normals = [];
  let bend = new Float32Array();
  let speed = new Float32Array();
  let stops = []; // index of the point at each stop
  let colors = [];
  let pulses = [];
  let passed = -1; // last stop reached while drawing itself
  let still = false; // nothing has changed since the last frame

  // Its three greens come from the CSS of the canvas.
  function readColors() {
    const style = getComputedStyle(canvas);
    colors = [style.color, style.borderTopColor, style.borderBottomColor];
    still = false;
  }
  new MutationObserver(readColors).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  readColors();

  function stroke(from, to, thick, color, shift = 0) {
    const first = Math.max(0, Math.floor(from));
    const last = Math.min(points.length - 1, Math.floor(to));
    if (last <= first) return;
    ctx.beginPath();
    for (let i = first; i <= last; i++) {
      const x = points[i][0] + normals[i][0] * bend[i] + shift * 0.55;
      const y = points[i][1] + normals[i][1] * bend[i] + shift;
      if (i === first) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = thick;
    ctx.strokeStyle = color;
    ctx.stroke();
  }

  return {
    ctx,
    calm,
    get points() {
      return points;
    },
    resize(w, h) {
      ratio = Math.min(2, devicePixelRatio || 1);
      [width, height] = [w, h];
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      still = false;
    },
    // Lays the cable along an SVG path. `stopsAt` are the places of the stops.
    lay(d, stopsAt) {
      // Measuring the path is slow, and fonts and resizes ask for it again.
      if (d !== track.d) {
        const path = ruler();
        path.setAttribute("d", d);
        const length = path.getTotalLength();
        const count = Math.ceil(length / GAP);
        const places = Array.from({ length: count + 1 }, (_, i) => {
          const { x, y } = path.getPointAtLength((i / count) * length);
          return [x, y];
        });
        track = { d, length, places };
      }
      const count = track.places.length - 1;
      points = track.places.map((place) => [...place]);
      normals = points.map(() => [0, 0]);
      bend = new Float32Array(count + 1);
      speed = new Float32Array(count + 1);
      stops = stopsAt.map(([x, y]) => {
        const distance = (point) => Math.hypot(point[0] - x, point[1] - y);
        return points.reduce((best, point, i) => (distance(point) < distance(points[best]) ? i : best), 0);
      });
      this.aim();
      still = false;
      return track.length;
    },
    // Call it after moving the points.
    aim() {
      points.forEach((_, i) => {
        const p = points[Math.max(0, i - 1)];
        const q = points[Math.min(points.length - 1, i + 1)];
        const [x, y] = [q[0] - p[0], q[1] - p[1]];
        const size = Math.hypot(x, y) || 1;
        normals[i][0] = -y / size;
        normals[i][1] = x / size;
      });
    },
    pulse(pulse) {
      if (!calm) pulses.push({ at: 0, speed: 230, ...pulse });
    },
    pluck([x, y], [dx, dy]) {
      if (calm) return;
      let near = -1;
      let best = 24;
      for (let i = 2; i < points.length - 2; i++) {
        const distance = Math.hypot(points[i][0] - x, points[i][1] - y);
        if (distance < best) [best, near] = [distance, i];
      }
      if (near < 0) return;
      const force = clamp(dx * normals[near][0] + dy * normals[near][1], -16, 16);
      for (let k = -9; k <= 9; k++) {
        const i = near + k;
        if (i < 2 || i > points.length - 3) continue;
        bend[i] = clamp(bend[i] + force * 0.5 * Math.cos((k / 9) * (Math.PI / 2)) ** 2, -20, 20);
      }
      still = false;
    },
    vibrate() {
      const end = bend.length - 1;
      for (let round = 0; round < 3; round++) {
        for (let i = 1; i < end; i++) {
          speed[i] += (bend[i - 1] + bend[i + 1] - 2 * bend[i]) * 0.32 - bend[i] * 0.02;
          speed[i] *= 0.965;
        }
        for (let i = 1; i < end; i++) bend[i] += speed[i] * 0.55;
      }
    },
    // `progress` is how much of the cable has drawn itself, from 0 to 1.
    // Returns false when there was nothing new to draw.
    draw(elapsed, progress, moving = false) {
      if (still && !moving && !pulses.length) return false;
      const end = points.length - 1;
      const drawn = calm ? end + 1 : ease(clamp(progress, 0, 1)) * (end + 1);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.globalAlpha = document.documentElement.classList.contains("dark") ? 0.6 : 0.2;
      stroke(0, drawn, 9, "#04200a", 6);
      ctx.globalAlpha = 1;
      stroke(0, drawn, 9, colors[0]);
      stroke(0, drawn, 6.4, colors[1], -0.6);
      stroke(0, drawn, 1.7, colors[2], -2.1);

      pulses = pulses.filter((pulse) => {
        const from = pulse.at;
        pulse.at += pulse.speed * elapsed;
        stops.forEach((stop, i) => {
          if (from < stop && pulse.at >= stop) onStop?.(i);
        });
        const head = Math.min(drawn, pulse.at);
        for (const { alpha, length, thick, color } of GLOW) {
          ctx.globalAlpha = alpha;
          stroke(head - length, head, thick, color);
        }
        if (from < end && pulse.at >= end) onEnd?.();
        return pulse.at < (pulse.end ?? end + 30);
      });
      ctx.globalAlpha = 1;

      if (drawn > 0 && drawn <= end) {
        const [x, y] = points[Math.floor(drawn)];
        ctx.save();
        ctx.fillStyle = "#e6ffe0";
        ctx.shadowColor = "#6be36f";
        ctx.shadowBlur = 22 * ratio;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        stops.forEach((stop, i) => {
          if (drawn > stop && i > passed) {
            passed = i;
            onStop?.(i);
          }
        });
      }
      still = drawn > end && !pulses.length && bend.every((b, i) => Math.abs(b) + Math.abs(speed[i]) < 0.02);
      return true;
    },
  };
}
