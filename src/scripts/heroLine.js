// The hero's green line: it comes down from the logo, wraps around the glass
// layers, passes the numbers and the buttons, and goes on into About. It moves
// with the glass, and the pointer can pluck it.
import { STEP, STOPS } from "../data/aboutDots.js";
import { clamp, onEachFrame } from "./onScreen.js";

const SMALL = 900;
const STOP_RADIUS = 11;
const PERSPECTIVE = 1500; // as in the CSS of .scene
const LINE_Z = 5; // the line runs just in front of the first layer
const GAP = 5; // px between the points of the line
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

export function startHeroLine(root) {
  const sheet = root.querySelector(".sheet");
  const canvas = root.querySelector(".line");
  const scene = root.querySelector(".scene");
  const stack = root.querySelector(".stack");
  const layers = [...root.querySelectorAll(".layer")];
  const chips = [...root.querySelectorAll(".chips button")];
  const stats = [...root.querySelectorAll(".stats button")];
  const social = root.querySelector(".social");
  const firstButton = root.querySelector(".actions a");
  const openers = [...chips, ...stats];
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ruler = document.createElementNS("http://www.w3.org/2000/svg", "path");

  let width = 1;
  let height = 1;
  let ratio = 1;
  let rest = []; // [x, y, how much it follows the glass]
  let points = [];
  let normals = [];
  let bend = new Float32Array();
  let bendSpeed = new Float32Array();
  let stops = []; // index of the point under each number
  let loopStart = 0;
  let hole = null; // the line leaves the social icons free
  let glass = { x: 0, y: 0, w: 1, h: 1, eyeX: 0, eyeY: 0 };
  let colors = [];
  let pulses = [];
  let nextPulse = 2.8;
  let front = 0;
  let opener = null;
  let pointer = null;
  let before = null;
  let dragX = null;
  let dragged = 0;
  let turn = 0;
  let tilt = [0, 0];
  let started = 0;
  let passed = -1; // last number the line reached while drawing itself

  const small = () => innerWidth <= SMALL;

  // --- layers ---------------------------------------------------------------
  function show(layer, by = null) {
    if (layer === front && by === opener) {
      layer = 0;
      by = null;
    }
    opener = by;
    if (layer !== front) {
      front = layer;
      layers.forEach((element, i) => {
        const depth = (i - front + layers.length) % layers.length;
        const lifted = depth > Number(element.style.getPropertyValue("--depth"));
        element.style.setProperty("--depth", depth);
        element.classList.toggle("front", depth === 0);
        element.setAttribute("aria-hidden", String(depth !== 0));
        if (lifted && !calm) {
          element.classList.remove("lifted");
          element.offsetWidth; // restarts the animation
          element.classList.add("lifted");
        }
      });
      if (!calm) pulses.push({ at: loopStart, speed: 330, end: loopStart + 260 });
    }
    openers.forEach((button) => button.setAttribute("aria-pressed", String(button === opener)));
  }
  openers.forEach((button) =>
    button.addEventListener("click", () => show(Number(button.dataset.layer), button)),
  );
  layers.forEach((element, i) =>
    element.addEventListener("click", () => {
      if (dragged >= 8) return;
      const next = i === front ? (front + 1) % layers.length : i;
      show(next, chips.find((chip) => Number(chip.dataset.layer) === next) ?? stats.find((stat) => Number(stat.dataset.layer) === next) ?? null);
    }),
  );
  const light = (i) => {
    stats[i].classList.add("lit");
    setTimeout(() => stats[i].classList.remove("lit"), 900);
  };

  // --- the way of the line ----------------------------------------------------
  function readColors() {
    const style = getComputedStyle(canvas);
    colors = [style.color, style.borderTopColor, style.borderBottomColor];
  }

  function measure() {
    ratio = Math.min(2, devicePixelRatio || 1);
    width = sheet.clientWidth;
    height = sheet.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    const origin = sheet.getBoundingClientRect();
    const boxOf = (element) => {
      const box = element.getBoundingClientRect();
      const [left, top] = [box.left - origin.left, box.top - origin.top];
      return { left, top, right: left + box.width, bottom: top + box.height };
    };
    const around = boxOf(scene);
    const column = boxOf(root.querySelector(".column"));
    const numbers = stats.map(boxOf);
    const button = boxOf(firstButton);
    const left = around.left + stack.offsetLeft;
    const top = around.top + stack.offsetTop;
    const right = left + stack.offsetWidth;
    const bottom = top + stack.offsetHeight;
    glass = {
      x: left,
      y: top,
      w: stack.offsetWidth,
      h: stack.offsetHeight,
      eyeX: (around.left + around.right) / 2,
      eyeY: (around.top + around.bottom) / 2,
    };

    // It leaves where the line of the About section begins.
    const aboutLine = document.querySelector(small() ? "#about .line.small" : "#about .line.wide");
    const exit = aboutLine
      ? aboutLine.getBoundingClientRect().left - origin.left + STOPS[small() ? "small" : "wide"][0][0] * STEP
      : column.left + 112;

    const corner = (x, y, toX, toY) => `Q${x} ${y} ${toX} ${toY}`;
    const [inner, outer, r] = [12, 26, 30];
    const statsY = numbers[0].bottom;
    const under = bottom + outer;
    let d = `M${left - inner} -30V${bottom + inner - r}${corner(left - inner, bottom + inner, left - inner + r, bottom + inner)}`;
    d += `H${right + inner - r}${corner(right + inner, bottom + inner, right + inner, bottom + inner - r)}`;
    d += `V${top - inner - 4 + r}${corner(right + inner, top - inner - 4, right + inner - r, top - inner - 5)}`;
    d += `L${left - outer + r} ${top - outer}${corner(left - outer, top - outer, left - outer, top - outer + r)}`;
    d += `V${under - r}${corner(left - outer, under, left - outer + r, under)}`;
    if (small()) {
      const edge = width - 13;
      d += `H${edge - 26}${corner(edge, under, edge, under + 26)}V${statsY - 26}${corner(edge, statsY, edge - 26, statsY)}`;
      d += `H${exit + 16}${corner(exit, statsY, exit, statsY + 16)}V${height + 20}`;
      hole = null;
    } else {
      const edge = column.right - 4;
      const row = (button.top + button.bottom) / 2;
      d += `H${right - 20}`;
      if (Math.abs(statsY - under) > 1.5) d += `C${right + 20} ${under} ${right + 30} ${statsY} ${right + 60} ${statsY}`;
      d += `H${edge - 26}${corner(edge, statsY, edge, statsY + 26)}V${row - 26}${corner(edge, row, edge - 26, row)}`;
      d += `H${exit + 26}${corner(exit, row, exit, row + 26)}V${height + 20}`;
      hole = boxOf(social);
    }
    ruler.setAttribute("d", d);
    const length = ruler.getTotalLength();
    const count = Math.ceil(length / GAP);
    rest = Array.from({ length: count + 1 }, (_, i) => {
      const point = ruler.getPointAtLength((i / count) * length);
      return [point.x, point.y, 0];
    });
    // Around the glass it tilts with it. On the way in and out it eases.
    loopStart = rest.findIndex((point) => point[1] > top + 20);
    const lap = 3 * (glass.w + glass.h) + 60;
    const loopEnd = Math.min(count, loopStart + Math.round((lap / length) * count));
    rest.forEach((point, i) => {
      if (i < loopStart) point[2] = smooth((point[1] + 5) / (top + 25));
      else point[2] = i < loopEnd - 60 ? 1 : smooth(1 - (i - loopEnd + 60) / 70);
    });
    points = rest.map(([x, y]) => [x, y]);
    normals = rest.map(() => [0, 0]);
    bend = new Float32Array(count + 1);
    bendSpeed = new Float32Array(count + 1);
    const shift = parseFloat(getComputedStyle(stats[0], "::after").left) + STOP_RADIUS;
    stops = numbers.map(({ left: x }) => {
      const distance = ([px, py]) => Math.hypot(px - x - shift, py - statsY);
      return rest.reduce((best, point, i) => (distance(point) < distance(rest[best]) ? i : best), 0);
    });
  }

  // Moves the points with the glass, using the same perspective as the CSS.
  function follow(tiltX, tiltY) {
    const [a, b] = [(tiltX * Math.PI) / 180, (tiltY * Math.PI) / 180];
    const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
    const [cx, cy] = [glass.x + glass.w / 2, glass.y + glass.h / 2];
    rest.forEach(([x, y, share], i) => {
      if (!share) {
        points[i][0] = x;
        points[i][1] = y;
        return;
      }
      const [u, v] = [x - cx, y - cy];
      const x1 = u * cb + LINE_Z * sb;
      const z1 = -u * sb + LINE_Z * cb;
      const y1 = v * ca - z1 * sa;
      const scale = PERSPECTIVE / (PERSPECTIVE - v * sa - z1 * ca);
      points[i][0] = x + (glass.eyeX + (cx + x1 - glass.eyeX) * scale - x) * share;
      points[i][1] = y + (glass.eyeY + (cy + y1 - glass.eyeY) * scale - y) * share;
    });
    points.forEach((_, i) => {
      const p = points[Math.max(0, i - 1)];
      const q = points[Math.min(points.length - 1, i + 1)];
      const [x, y] = [q[0] - p[0], q[1] - p[1]];
      const size = Math.hypot(x, y) || 1;
      normals[i][0] = -y / size;
      normals[i][1] = x / size;
    });
  }

  function pluck([x, y], [dx, dy]) {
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
  }

  function vibrate() {
    const end = bend.length - 1;
    for (let round = 0; round < 3; round++) {
      for (let i = 1; i < end; i++) {
        bendSpeed[i] += (bend[i - 1] + bend[i + 1] - 2 * bend[i]) * 0.32 - bend[i] * 0.02;
        bendSpeed[i] *= 0.965;
      }
      for (let i = 1; i < end; i++) bend[i] += bendSpeed[i] * 0.55;
    }
  }

  // --- drawing ----------------------------------------------------------------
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

  const GLOW = [
    { alpha: 0.16, length: 34, thick: 20, color: "#7dff86" },
    { alpha: 0.28, length: 26, thick: 13, color: "#a6ffa6" },
    { alpha: 0.6, length: 18, thick: 6, color: "#dcffd6" },
    { alpha: 1, length: 9, thick: 3, color: "#ffffff" },
  ];

  function draw(elapsed, age) {
    const end = points.length - 1;
    const drawn = calm ? end + 1 : ease(clamp((age - 0.15) / 2.3, 0, 1)) * (end + 1);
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
        if (from < stop && pulse.at >= stop) light(i);
      });
      const head = Math.min(drawn, pulse.at);
      for (const { alpha, length, thick, color } of GLOW) {
        ctx.globalAlpha = alpha;
        stroke(head - length, head, thick, color);
      }
      return pulse.at < (pulse.end ?? end + 30);
    });
    ctx.globalAlpha = 1;

    if (drawn <= end) {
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
          light(i);
        }
      });
    }
    if (hole) ctx.clearRect(hole.left, hole.top - 6, hole.right - hole.left, hole.bottom - hole.top + 12);
  }

  // --- pointer ----------------------------------------------------------------
  sheet.addEventListener("pointermove", (event) => {
    const box = sheet.getBoundingClientRect();
    pointer = [event.clientX - box.left, event.clientY - box.top];
    if (dragX !== null) {
      const step = event.clientX - dragX;
      dragX = event.clientX;
      dragged += Math.abs(step);
      turn = clamp(turn + step * 0.32, -50, 34);
    } else if (before && !calm) {
      pluck(pointer, [pointer[0] - before[0], pointer[1] - before[1]]);
    }
    before = pointer;
  });
  sheet.addEventListener("pointerleave", () => {
    pointer = null;
    before = null;
  });
  scene.addEventListener("pointerdown", (event) => {
    dragX = event.clientX;
    dragged = 0;
  });
  for (const type of ["pointerup", "pointercancel"]) addEventListener(type, () => (dragX = null));

  // --- run --------------------------------------------------------------------
  new ResizeObserver(measure).observe(sheet);
  document.fonts?.ready.then(measure);
  new MutationObserver(readColors).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "style"],
  });
  readColors();

  onEachFrame(root, (elapsed, time) => {
    if (!rest.length) return;
    started ||= time;
    const age = time - started;
    const aim = pointer ? [(pointer[0] / width) * 2 - 1, (pointer[1] / height) * 2 - 1] : [0, 0];
    tilt = tilt.map((value, i) => value + (aim[i] - value) * Math.min(1, elapsed * 4));
    if (dragX === null) turn -= turn * Math.min(1, elapsed * 2.2);
    const moving = calm ? 0 : 1;
    const tiltY = 15 + (tilt[0] * 6 + Math.sin(time * 0.55) * 1.8) * moving + turn;
    const tiltX = 5 + (Math.sin(time * 0.7) - tilt[1] * 4) * moving;
    stack.style.transform = `rotateX(${tiltX}deg) rotateY(${tiltY}deg)`;
    stack.style.setProperty("--shine", `${(50 - tilt[0] * 45 - turn).toFixed(1)}%`);
    follow(tiltX, tiltY);
    vibrate();
    if (age > nextPulse && !calm) {
      pulses.push({ at: 0, speed: 230 });
      nextPulse = age + 6;
    }
    draw(elapsed, age);
  });

  return {
    pulse() {
      if (!calm) pulses.push({ at: 0, speed: 420 });
    },
  };
}
