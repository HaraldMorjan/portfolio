// About section: draws the line from the chosen skill to its words in the text,
// and makes the background dots grow near the mouse.
import { STEP, roundedPath } from "../data/aboutDots.js";

const REACH = 130;

export function startAboutDots(section) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 901px)");
  const buttons = [...section.querySelectorAll(".stops button")];
  const words = [...section.querySelectorAll("[data-skills]")];
  const copy = section.querySelector(".copy");
  const link = section.querySelector(".link");
  const [branch, underline] = link.querySelectorAll("path");
  let chosen = 0;
  let drawn = false; // the first line waits until the section is on screen

  const boxOf = (element) => {
    const origin = section.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    return { x: box.left - origin.left, y: box.top - origin.top, w: box.width, h: box.height };
  };

  function draw(path, d, delay, duration) {
    path.setAttribute("d", d);
    path.getAnimations().forEach((animation) => animation.cancel());
    if (calm.matches || duration === 0) return;
    path.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], {
      duration,
      delay,
      easing: "ease-out",
      fill: "backwards",
    });
  }

  function connect({ delay = 0, animate = true } = {}) {
    const word = words.find((el) => el.dataset.skills.split(" ").includes(String(chosen)));
    link.toggleAttribute("hidden", !wide.matches || !word);
    if (!wide.matches || !word) return;
    const label = boxOf(buttons[chosen].querySelector("span"));
    const target = boxOf(word);
    const startX = label.x + label.w + 4;
    const startY = label.y + label.h / 2;
    const y = target.y + target.h + 1;
    const gutter = boxOf(copy).x - 34;
    const drop = y - startY;
    const down = Math.sign(drop);
    const points = [[startX, startY]];
    if (Math.abs(drop) > 48) {
      points.push([gutter - 24, startY], [gutter, startY + down * 24], [gutter, y - down * 14], [gutter + 14, y]);
    } else {
      points.push([gutter - Math.abs(drop), startY], [gutter, y]);
    }
    points.push([target.x, y]);
    draw(branch, roundedPath(points), delay, animate ? 550 : 0);
    draw(underline, `M${target.x} ${y}H${target.x + target.w}`, delay + 500, animate ? 300 : 0);
  }

  function choose(i) {
    chosen = i;
    buttons.forEach((button, n) => button.setAttribute("aria-pressed", String(n === i)));
    words.forEach((word) => word.classList.toggle("on", word.dataset.skills.split(" ").includes(String(i))));
    if (drawn) connect();
  }
  buttons.forEach((button, i) => button.addEventListener("click", () => choose(i)));

  const seen = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      section.classList.add("drawn");
      drawn = true;
      connect({ delay: 1900 });
    },
    { threshold: 0.2 },
  );
  seen.observe(section.querySelector(".board"));

  // --- dots near the mouse: runs only while some dot is still changing --------
  const canvas = section.querySelector("canvas");
  const context = canvas.getContext("2d");
  const grown = new Map();
  let ratio = 1;
  let origin = { x: 0, y: 0 };
  let mouse = null;
  let frame = 0;
  let before = 0;

  function measure() {
    ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = section.clientWidth * ratio;
    canvas.height = section.clientHeight * ratio;
    const box = boxOf(section.querySelector(".dots"));
    origin = { x: box.x % STEP, y: box.y % STEP };
    if (drawn) connect({ animate: false });
  }
  function tick(now) {
    frame = 0;
    const dt = Math.min(0.033, (now - before) / 1000);
    before = now;
    if (mouse) {
      const column = Math.round((mouse.x - origin.x) / STEP);
      const row = Math.round((mouse.y - origin.y) / STEP);
      for (let i = column - 6; i <= column + 6; i++) {
        for (let j = row - 6; j <= row + 6; j++) {
          const key = `${i},${j}`;
          if (!grown.has(key)) grown.set(key, 0);
        }
      }
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, section.clientWidth, section.clientHeight);
    context.fillStyle = getComputedStyle(section).getPropertyValue("--accent");
    for (const [key, size] of grown) {
      const [i, j] = key.split(",").map(Number);
      const x = origin.x + i * STEP;
      const y = origin.y + j * STEP;
      const goal = mouse ? Math.max(0, 1 - Math.hypot(x - mouse.x, y - mouse.y) / REACH) : 0;
      const next = size + (goal - size) * Math.min(1, dt * (goal > size ? 14 : 3.5));
      if (next < 0.02 && goal === 0) {
        grown.delete(key);
        continue;
      }
      grown.set(key, next);
      context.globalAlpha = Math.min(1, next * 6) * (0.35 + 0.65 * next);
      context.beginPath();
      context.arc(x, y, 1.2 + next * 3.4, 0, 7);
      context.fill();
    }
    if (mouse || grown.size) frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame) return;
    before = performance.now();
    frame = requestAnimationFrame(tick);
  }
  section.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || calm.matches) return;
    const box = section.getBoundingClientRect();
    mouse = { x: event.clientX - box.left, y: event.clientY - box.top };
    wake();
  });
  section.addEventListener("pointerleave", () => {
    mouse = null;
  });

  new ResizeObserver(measure).observe(section);
  document.fonts?.ready.then(measure);
}
