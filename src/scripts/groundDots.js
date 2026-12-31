// The dotted ground of the page, off until the visitor turns it on. The dots
// spread from the control like a wave, and grow near the mouse. The canvas is as
// tall as the window and stays on screen while the ground scrolls behind it.
import { STEP } from "../data/aboutDots.js";

const REACH = 130;
const CREST = 150; // width of the wave
const WAVE = 1.15; // seconds
const KEPT = "ground-dots";
const GLOW = 230; // as wide as the glow of the hero

export function startGroundDots(ground) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = ground.querySelector(":scope > .near");
  const anchor = ground.querySelector(":scope > i"); // sits exactly on one dot
  const context = canvas.getContext("2d");
  const grown = new Map();
  let ratio = 1;
  let center = { x: 0, y: 0 }; // of the gradient: where the mouse is, or was
  let glow = 0; // 0 to 1
  let wave = null; // { x, y, on, age, far }, from the anchor
  let mouse = null; // on the screen, so it also works while scrolling
  let frame = 0;
  let before = 0;
  let words = []; // boxes with text, from the anchor: dots stay faint there

  function measureWords() {
    const origin = anchor.getBoundingClientRect();
    const range = document.createRange();
    words = [...ground.querySelectorAll("h2, h3, p, li, a")].flatMap((element) => {
      range.selectNodeContents(element);
      const box = range.getBoundingClientRect();
      if (!box.width) return [];
      const [left, top] = [box.left - origin.left, box.top - origin.top];
      return { left: left - 5, top: top - 3, right: left + box.width + 5, bottom: top + box.height + 3 };
    });
  }
  const underWords = (x, y) => words.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom);

  // The greens of the hero, set in the CSS of the canvas.
  function gradient(radius, stops) {
    const [x, y] = [center.x, center.y];
    const fill = context.createRadialGradient(x, y, 0, x, y, radius);
    stops.forEach(([stop, color]) => fill.addColorStop(stop, color));
    return fill;
  }

  // --- on and off -------------------------------------------------------------
  const root = document.documentElement;
  const controls = [...document.querySelectorAll("[data-dots-toggle]")];
  function show(on) {
    root.classList.toggle("dots", on);
    controls.forEach((control) => control.setAttribute("aria-pressed", String(on)));
  }
  function toggle(control) {
    const on = control.getAttribute("aria-pressed") !== "true";
    try {
      localStorage.setItem(KEPT, on ? "on" : "off");
    } catch {}
    if (!on) mouse = null;
    if (calm.matches) return show(on);
    const box = control.getBoundingClientRect();
    const origin = anchor.getBoundingClientRect();
    const [x, y] = [box.left + box.width / 2, box.top + box.height / 2];
    const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + CREST;
    wave = { x: x - origin.left, y: y - origin.top, on, age: 0, far };
    const at = ground.getBoundingClientRect();
    ground.style.setProperty("--from", `${x - at.left}px ${y - at.top}px`);
    ground.style.setProperty("--spread", on ? "0px" : `${far}px`);
    show(on);
    root.classList.add("dots"); // they stay until the wave is back
    wake();
  }
  controls.forEach((control) => control.addEventListener("click", () => toggle(control)));
  let kept = null;
  try {
    kept = localStorage.getItem(KEPT);
  } catch {}
  show(kept === "on");

  // Draws the crest: every dot jumps up when the wave gets to it.
  function drawWave(dt, origin, view, css) {
    wave.age += dt / WAVE;
    const t = Math.min(1, wave.age);
    const ease = wave.on ? 1 - (1 - t) ** 2 : (1 - t) ** 2;
    const radius = ease * wave.far;
    ground.style.setProperty("--spread", `${radius}px`);
    const [cx, cy] = [origin.left + wave.x - view.left, origin.top + wave.y - view.top];
    context.fillStyle = css.color;
    const strength = Math.min(1, (1 - t) * 4);
    const startX = (((origin.left - view.left) % STEP) + STEP) % STEP;
    const startY = (((origin.top - view.top) % STEP) + STEP) % STEP;
    for (let x = startX; x < view.width; x += STEP) {
      for (let y = startY; y < view.height; y += STEP) {
        const away = Math.abs(Math.hypot(x - cx, y - cy) - radius + CREST / 2);
        if (away > CREST / 2) continue;
        const size = Math.cos((away / CREST) * Math.PI) ** 2 * strength;
        context.globalAlpha = Math.min(1, size * 2);
        context.beginPath();
        context.arc(x, y, 1.2 + size * 4.2, 0, 7);
        context.fill();
      }
    }
    if (t < 1) return;
    root.classList.toggle("dots", wave.on);
    ground.style.removeProperty("--spread");
    wave = null;
  }

  function wake() {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.033, (now - before) / 1000);
    before = now;
    const origin = anchor.getBoundingClientRect();
    const view = canvas.getBoundingClientRect();
    if (mouse) {
      center = { x: mouse.x - view.left, y: mouse.y - view.top };
      const column = Math.round((mouse.x - origin.left) / STEP);
      const row = Math.round((mouse.y - origin.top) / STEP);
      for (let i = column - 6; i <= column + 6; i++) {
        for (let j = row - 6; j <= row + 6; j++) {
          const key = `${i},${j}`;
          if (!grown.has(key)) grown.set(key, 0);
        }
      }
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, view.width, view.height);
    const css = getComputedStyle(canvas);
    glow += ((mouse ? 1 : 0) - glow) * Math.min(1, dt * (mouse ? 8 : 3.5));
    context.globalAlpha = glow;
    context.fillStyle = gradient(GLOW, [[0, css.borderLeftColor], [0.45, css.borderRightColor], [1, css.outlineColor]]);
    context.fillRect(center.x - GLOW, center.y - GLOW, GLOW * 2, GLOW * 2);
    context.fillStyle = gradient(REACH, [[0, css.borderTopColor], [0.45, css.color], [1, css.borderBottomColor]]);
    for (const [key, size] of grown) {
      const [i, j] = key.split(",").map(Number);
      const x = origin.left + i * STEP;
      const y = origin.top + j * STEP;
      const goal = mouse ? Math.max(0, 1 - Math.hypot(x - mouse.x, y - mouse.y) / REACH) : 0;
      const next = size + (goal - size) * Math.min(1, dt * (goal > size ? 14 : 3.5));
      if (next < 0.02 && goal === 0) {
        grown.delete(key);
        continue;
      }
      grown.set(key, next);
      const faint = underWords(i * STEP, j * STEP);
      context.globalAlpha = Math.min(1, next * 6) * (0.6 + 0.4 * next) * (faint ? 0.3 : 1);
      context.beginPath();
      context.arc(x - view.left, y - view.top, 1.2 + next * (faint ? 1.2 : 3.4), 0, 7);
      context.fill();
    }
    if (wave) drawWave(dt, origin, view, css);
    if (wave || mouse || grown.size || glow > 0.01) frame = requestAnimationFrame(tick);
  }

  ground.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || calm.matches) return;
    if (!root.classList.contains("dots") || wave?.on === false) return;
    mouse = { x: event.clientX, y: event.clientY };
    wake();
  });
  ground.addEventListener("pointerleave", () => {
    mouse = null;
  });
  new ResizeObserver(measureWords).observe(ground);
  document.fonts.addEventListener("loadingdone", measureWords);
  new ResizeObserver(() => {
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.clientWidth * ratio;
    canvas.height = canvas.clientHeight * ratio;
  }).observe(canvas);
}
