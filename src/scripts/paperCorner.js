// The hero is a sheet of paper. Its top right corner is folded, and pulling or
// clicking it peels the sheet away and goes to the dev view, whose real page is
// shown under the paper.
import { clamp, onEachFrame } from "./onScreen.js";

const SMALL = 1260;
const PAPER = {
  light: {
    back: "#eaf3e9",
    edge: "#ffffff",
    text: "#246a2a",
    shadow: "rgb(12 44 16 / 0.44)",
    curl: [[0, "#8fb092"], [0.09, "#c3d8c4"], [0.27, "#ffffff"], [0.52, "#e4efe3"], [1, "#f0f6ef"]],
  },
  dark: {
    back: "#17271a",
    edge: "#4d7351",
    text: "#a8e6a9",
    shadow: "rgb(0 0 0 / 0.8)",
    curl: [[0, "#0d180e"], [0.1, "#223925"], [0.26, "#3c5e40"], [0.5, "#223824"], [1, "#17271a"]],
  },
};

export function startPaperCorner(root, { onTouch } = {}) {
  const sheet = root.querySelector(".sheet");
  const under = root.querySelector(".under");
  const canvas = root.querySelector(".fold");
  const link = root.querySelector(".corner");
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  let width = 1;
  let height = 1;
  let ratio = 1;
  let tip = null; // where the corner of the paper is now
  let speed = [0, 0];
  let held = null; // where the pointer pulls it to
  let grip = [0, 0];
  let moved = 0;
  let lift = 0; // 0 to 1, a bit higher while the pointer is over it
  let hovering = false;
  let leaving = false;
  let started = 0;

  const flat = () => [width - 34, 16];
  const folded = (time) => {
    const size = (width < SMALL ? 96 : 156) * (1 + lift * 0.35);
    const breath = calm ? 0 : Math.sin(time * 1.3) * 4 + Math.sin(time * 2.1) * 2;
    return [width - size - breath, size * 0.74 + breath * 0.8];
  };
  const gone = () => [-width * 1.35 - height * 0.9, height * 1.3];

  // The dev view loads under the paper only when somebody reaches for the corner.
  function preview() {
    if (under.firstElementChild) return;
    const frame = document.createElement("iframe");
    frame.src = link.href;
    frame.tabIndex = -1;
    frame.title = link.textContent.trim();
    frame.addEventListener("load", () => frame.classList.add("ready"));
    // Same place on the screen as the page that opens afterwards.
    frame.style.cssText = `top:${-root.offsetTop}px;width:${innerWidth}px;height:${innerHeight}px`;
    under.append(frame);
  }

  function open() {
    if (leaving) return;
    leaving = true;
    preview();
    if (calm) location.assign(link.href);
  }

  // Splits the sheet along the fold and gives back both outlines.
  function split([mx, my], [nx, ny]) {
    const corners = [[0, 0], [width, 0], [width, height], [0, height]];
    const side = ([x, y]) => (x - mx) * nx + (y - my) * ny;
    const part = (sign) => {
      const outline = [];
      corners.forEach((a, i) => {
        const b = corners[(i + 1) % 4];
        const [da, db] = [side(a) * sign, side(b) * sign];
        if (da >= 0) outline.push(a);
        if (da >= 0 !== db >= 0) {
          const t = da / (da - db);
          outline.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
        }
      });
      return outline;
    };
    const cut = part(-1);
    const flap = cut.map((p) => [p[0] - 2 * side(p) * nx, p[1] - 2 * side(p) * ny]);
    return { kept: part(1), cut, flap };
  }

  const trace = (outline) => {
    ctx.beginPath();
    outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  };

  // Returns false once there is no paper left.
  function draw() {
    const [dx, dy] = [tip[0] - width, tip[1]];
    const length = Math.hypot(dx, dy) || 1;
    const normal = [dx / length, dy / length];
    const middle = [width + dx / 2, dy / 2];
    const depth = length / 2;
    const along = (distance) => [middle[0] + normal[0] * distance, middle[1] + normal[1] * distance];
    const { kept, cut, flap } = split(middle, normal);
    const visible = kept.length > 2;

    sheet.style.clipPath = visible
      ? `polygon(${kept.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`)})`
      : "polygon(0 0, 0 0, 0 0)";
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!visible) return false;
    const paper = PAPER[document.documentElement.classList.contains("dark") ? "dark" : "light"];

    // Shade under the lifted paper.
    ctx.save();
    trace(cut);
    ctx.clip();
    const shade = ctx.createLinearGradient(...middle, ...along(-Math.min(150, depth * 0.9)));
    shade.addColorStop(0, "rgb(0 0 0 / 0.8)");
    shade.addColorStop(0.35, "rgb(0 0 0 / 0.4)");
    shade.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // The flap drops a soft shadow on the sheet.
    ctx.save();
    ctx.shadowColor = paper.shadow;
    ctx.shadowBlur = clamp(depth * 0.24, 14, 46) * ratio;
    ctx.shadowOffsetX = -clamp(depth * 0.05, 4, 14) * ratio;
    ctx.shadowOffsetY = clamp(depth * 0.08, 6, 22) * ratio;
    trace(flap);
    ctx.fillStyle = paper.back;
    ctx.fill();
    ctx.restore();

    // Its back, brightest where the paper bends.
    const curl = ctx.createLinearGradient(...middle, ...along(Math.min(depth, 190)));
    paper.curl.forEach(([stop, color]) => curl.addColorStop(stop, color));
    trace(flap);
    ctx.fillStyle = curl;
    ctx.fill();
    const focused = link.matches(":focus-visible");
    ctx.lineWidth = focused ? 4 : 1;
    ctx.strokeStyle = focused ? getComputedStyle(root).getPropertyValue("--accent") : paper.edge;
    ctx.stroke();

    if (length < 420) {
      ctx.save();
      ctx.translate(...along(depth * 0.36));
      ctx.rotate(Math.atan2(normal[1], normal[0]) + Math.PI / 2 + (normal[0] < 0 ? Math.PI : 0));
      ctx.fillStyle = paper.text;
      ctx.font = `700 ${width < SMALL ? 14 : 18}px Barlow, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(link.textContent.trim(), 0, 0);
      ctx.restore();
    }
    return true;
  }

  new ResizeObserver(() => {
    ratio = Math.min(1.5, devicePixelRatio || 1);
    if (tip) tip[0] += root.clientWidth - width; // stays on its corner
    width = root.clientWidth;
    height = root.clientHeight;
    canvas.width = width * ratio;
    canvas.height = height * ratio;
    tip ??= calm ? folded(0) : flat();
  }).observe(root);

  onEachFrame(root, (elapsed, time) => {
    if (!tip) return;
    started ||= time;
    lift += ((hovering ? 1 : 0) - lift) * Math.min(1, elapsed * 7);
    const waiting = !calm && time - started < 1.5;
    const goal = held ?? (leaving ? gone() : waiting ? flat() : folded(time));
    const [pull, drag] = held ? [260, 30] : leaving ? [16, 7.5] : [34, 9.5];
    for (const i of [0, 1]) {
      if (calm) {
        tip[i] = goal[i];
        continue;
      }
      speed[i] += ((goal[i] - tip[i]) * pull - speed[i] * drag) * elapsed;
      tip[i] += speed[i] * elapsed;
    }
    tip = [Math.min(tip[0], width - 30), Math.max(tip[1], 14)];
    if (!draw() && leaving === true) {
      leaving = "done";
      location.assign(link.href);
    }
  });

  const pointAt = (event) => {
    const box = root.getBoundingClientRect();
    return [event.clientX - box.left, event.clientY - box.top];
  };
  const release = () => {
    if (!held) return;
    const far = Math.hypot(width - tip[0], tip[1]) > width * 0.5;
    held = null;
    if (far) open();
  };
  link.draggable = false;
  link.addEventListener("pointerenter", () => {
    hovering = true;
    preview();
    onTouch?.();
  });
  link.addEventListener("pointerleave", () => (hovering = false));
  link.addEventListener("focus", preview);
  link.addEventListener("pointerdown", (event) => {
    if (event.button) return;
    link.setPointerCapture(event.pointerId);
    const [x, y] = pointAt(event);
    grip = [tip[0] - x, tip[1] - y];
    held = [...tip];
    moved = 0;
  });
  link.addEventListener("pointermove", (event) => {
    if (!held) return;
    const [x, y] = pointAt(event);
    moved += Math.hypot(x + grip[0] - held[0], y + grip[1] - held[1]);
    held = [x + grip[0], y + grip[1]];
  });
  link.addEventListener("pointerup", release);
  link.addEventListener("pointercancel", () => (held = null));
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (event.detail === 0 || moved < 6) open();
    moved = 0;
  });

  // Coming back with the browser's Back button shows the sheet again.
  addEventListener("pageshow", (event) => {
    if (!event.persisted) return;
    leaving = false;
    tip = flat();
    speed = [0, 0];
  });
}
