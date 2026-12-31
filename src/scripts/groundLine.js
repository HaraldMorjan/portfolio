// The green line of About: it comes from the hero, goes through the top skills
// and plugs into the laptop of Stack, between its title and its text.
import { STEP, STOPS, roundedPath, stopsPath } from "../data/aboutDots.js";
import { createCable } from "./cable.js";
import { onEachFrame } from "./onScreen.js";

const SOCKET = 14; // height of the plug

export function startGroundLine(ground) {
  const canvas = ground.querySelector(":scope > .cable");
  const plug = ground.querySelector(":scope > .plug");
  const box = ground.querySelector(":scope > .box");
  const about = ground.querySelector("#about");
  const start = about.querySelector(".start");
  const buttons = [...about.querySelectorAll(".stops button")];
  const laptop = ground.querySelector("#stack [data-view]");
  const [title, text] = ["h2", "h2 + p"].map((name) => ground.querySelector(`#stack ${name}`));
  const wide = matchMedia("(min-width: 901px)");
  const cable = createCable(canvas, {
    onStop(i) {
      buttons[i].classList.add("lit");
      setTimeout(() => buttons[i].classList.remove("lit"), 900);
    },
  });
  let seen = false;
  let age = 0;
  let before = null;

  function measure() {
    const origin = ground.getBoundingClientRect();
    const boxOf = (element) => {
      const box = element.getBoundingClientRect();
      return { left: box.left - origin.left, right: box.right - origin.left, top: box.top - origin.top, bottom: box.bottom - origin.top };
    };
    const { left, top } = boxOf(start);
    const stops = STOPS[wide.matches ? "wide" : "small"];
    const places = stops.map(([column, row]) => [left + column * STEP, top + row * STEP]);
    const [x, y] = places.at(-1);
    let d = stopsPath(stops, -top - 6, [left, top]);
    let end = y + 20;
    const place = (left, top) => (box.style.translate = `${Math.round(left - box.offsetWidth / 2)}px ${Math.round(top - 26)}px`);
    if (!wide.matches && box.offsetWidth) {
      d += `L${x} ${y + 40}`;
      end = y + 44;
      place(x + box.offsetWidth / 2 - 22, y + 62);
    }
    plug.hidden = !wide.matches;
    if (wide.matches) {
      const range = document.createRange();
      range.selectNodeContents(title);
      const across = Math.round((boxOf(range).right + boxOf(text).left) / 2);
      const turn = boxOf(about).bottom + 8;
      end = boxOf(laptop).top;
      d += roundedPath([[x, y], [x, turn], [across, turn], [across, end - SOCKET + 2]], 26).replace("M", "L");
      place((x + across) / 2, turn);
      plug.style.translate = `${across - 13}px ${end - SOCKET}px`;
    }
    canvas.style.height = `${Math.ceil(end)}px`;
    cable.resize(ground.clientWidth, Math.ceil(end));
    cable.lay(d, places);
  }
  new ResizeObserver(measure).observe(ground);
  document.fonts.addEventListener("loadingdone", measure);

  // It starts to draw itself when the skills come into view.
  new IntersectionObserver(
    ([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      seen = true;
    },
    { threshold: 0.2 },
  ).observe(about.querySelector(".board"));

  ground.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    const pointer = [event.clientX - box.left, event.clientY - box.top];
    if (before && pointer[1] < box.height + 30) cable.pluck(pointer, [pointer[0] - before[0], pointer[1] - before[1]]);
    before = pointer;
  });
  ground.addEventListener("pointerleave", () => (before = null));

  addEventListener("hero-line-end", () => age > 2.6 && cable.pulse());
  let nextPulse = 5;
  onEachFrame(canvas, (elapsed) => {
    if (seen) age += elapsed;
    // The hero sends its light on. Once it is off the screen, the line has its own.
    if (age > nextPulse) {
      if (scrollY > innerHeight * 0.6) cable.pulse();
      nextPulse = age + 6;
    }
    cable.vibrate();
    cable.draw(elapsed, seen ? (age - 0.1) / 2.4 : 0);
  });
}
