// About section: draws the line from the chosen skill to its words in the text.
import { roundedPath } from "../data/aboutDots.js";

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
      drawn = true;
      connect({ delay: 1900 });
    },
    { threshold: 0.2 },
  );
  seen.observe(section.querySelector(".board"));

  new ResizeObserver(() => drawn && connect({ animate: false })).observe(section);
  document.fonts.addEventListener("loadingdone", () => drawn && connect({ animate: false }));
}
