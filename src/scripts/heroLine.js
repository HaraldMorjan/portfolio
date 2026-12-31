// The hero's green line: it comes down from the logo, wraps around the glass
// layers, passes the numbers and the buttons, and goes on into About. It moves
// with the glass, and the pointer can pluck it.
import { STEP, STOPS } from "../data/aboutDots.js";
import { createCable } from "./cable.js";
import { clamp, onEachFrame } from "./onScreen.js";

const SMALL = 900;
const STOP_RADIUS = 11;
const PERSPECTIVE = 1500; // as in the CSS of .scene
const LINE_Z = 5; // the line runs just in front of the first layer
const smooth = (t) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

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
  const cable = createCable(canvas, {
    onStop(i) {
      stats[i].classList.add("lit");
      setTimeout(() => stats[i].classList.remove("lit"), 900);
    },
    // The light goes on along the line of About.
    onEnd: () => dispatchEvent(new Event("hero-line-end")),
  });
  const { calm } = cable;

  let width = 1;
  let height = 1;
  let rest = []; // [x, y, how much it follows the glass]
  let loopStart = 0;
  let hole = null; // the line leaves the social icons free
  let glass = { x: 0, y: 0, w: 1, h: 1, eyeX: 0, eyeY: 0 };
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
      cable.pulse({ at: loopStart, speed: 330, end: loopStart + 260 });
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

  // --- the way of the line ----------------------------------------------------
  function measure() {
    width = sheet.clientWidth;
    height = sheet.clientHeight;
    cable.resize(width, height);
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
    const aboutLine = document.querySelector("#about .start");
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
    const shift = parseFloat(getComputedStyle(stats[0], "::after").left) + STOP_RADIUS;
    const length = cable.lay(d, numbers.map((box) => [box.left + shift, statsY]));
    rest = cable.points.map(([x, y]) => [x, y, 0]);
    // Around the glass it tilts with it. On the way in and out it eases.
    loopStart = rest.findIndex((point) => point[1] > top + 20);
    const lap = 3 * (glass.w + glass.h) + 60;
    const loopEnd = Math.min(rest.length - 1, loopStart + Math.round((lap / length) * rest.length));
    rest.forEach((point, i) => {
      if (i < loopStart) point[2] = smooth((point[1] + 5) / (top + 25));
      else point[2] = i < loopEnd - 60 ? 1 : smooth(1 - (i - loopEnd + 60) / 70);
    });
  }

  // Moves the points with the glass, using the same perspective as the CSS.
  function follow(tiltX, tiltY) {
    const { points } = cable;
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
    cable.aim();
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
    } else if (before) {
      cable.pluck(pointer, [pointer[0] - before[0], pointer[1] - before[1]]);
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
  document.fonts.addEventListener("loadingdone", measure);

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
    cable.vibrate();
    if (age > nextPulse) {
      cable.pulse();
      nextPulse = age + 6;
    }
    cable.draw(elapsed, (age - 0.15) / 2.3, true);
    if (hole) cable.ctx.clearRect(hole.left, hole.top - 6, hole.right - hole.left, hole.bottom - hole.top + 12);
  });

  return {
    pulse() {
      cable.pulse({ speed: 420 });
    },
  };
}
