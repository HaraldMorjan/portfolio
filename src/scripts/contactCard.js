// The business card of the Contact section: tilts with the mouse, turns over to
// write a message on the back, and flies off when the message is sent.
import { missingField, sendMessage } from "./sendMessage.js";

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

export function startContactCard(section) {
  const texts = JSON.parse(section.dataset.texts);
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const find = (selector) => section.querySelector(selector);
  const [table, card, front, back, form] = [".table", ".card", ".front", ".back", "form"].map(find);
  const [main, turnBack, save, note] = [".main", ".turn-back", ".save", ".note"].map(find);

  let turned = false;
  let busy = false;
  let mouse = null; // -1..1 from the center of the card, while the mouse is over it
  let tilt = { x: 6, y: -13 };
  let angle = 0;
  let speed = 0;
  let time = 0;
  let frame = 0;
  let before = 0;
  let visible = false;

  function say(text, good = false) {
    note.textContent = text;
    note.classList.toggle("good", good);
  }

  function paint() {
    const lift = Math.sin(clamp(angle / 180, 0, 1) * Math.PI);
    card.style.transform = `translateZ(${lift * 90}px) rotateX(${tilt.x}deg) rotateY(${tilt.y + angle}deg)`;
    card.style.setProperty("--light-x", `${50 + tilt.y * 2.6}%`);
    card.style.setProperty("--light-y", `${50 - tilt.x * 3}%`);
    table.style.setProperty("--shadow-x", `${-tilt.y * 1.1}px`);
    table.style.setProperty("--shadow-y", `${20 + tilt.x * 1.3 + lift * 30}px`);
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(0.033, (now - before) / 1000);
    before = now;
    time += dt;
    const goal = turned ? 180 : 0;
    if (calm.matches) {
      tilt = { x: 0, y: 0 };
      angle = goal;
      speed = 0;
      paint();
      return;
    }
    let target = { x: 6 + Math.sin(time * 0.7) * 4, y: -13 + Math.sin(time * 0.5) * 8 };
    if (mouse) target = { x: -mouse.y * 15, y: mouse.x * 21 };
    if (form.contains(document.activeElement)) target = { x: 3, y: -4 };
    const ease = 1 - Math.exp(-dt * 7);
    tilt.x += (target.x - tilt.x) * ease;
    tilt.y += (target.y - tilt.y) * ease;
    speed += ((goal - angle) * 70 - speed * 13) * dt;
    angle += speed * dt;
    paint();
    if (visible) wake();
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function turn(toBack) {
    turned = toBack;
    back.inert = !toBack;
    front.inert = toBack;
    main.textContent = toBack ? texts.sendIt : texts.sayHello;
    turnBack.hidden = !toBack;
    save.hidden = toBack;
    say("");
    wake();
    if (toBack) {
      setTimeout(() => turned && form.elements.message.focus({ preventScroll: true }), calm.matches ? 0 : 650);
    }
  }

  async function send() {
    if (busy) return;
    const missing = missingField(form, ["message", "name", "email"]);
    if (missing) {
      say({ message: texts.form.noMessage, name: texts.form.noName, email: texts.form.noEmail }[missing]);
      form.elements[missing].focus();
      return;
    }
    busy = true;
    main.disabled = true;
    main.textContent = texts.form.sending;
    say("");
    try {
      const result = await sendMessage(form, { to: section.dataset.email, subject: texts.form.subject });
      if (result === "mail-app") {
        main.textContent = texts.sendIt;
        say(texts.form.mailApp, true);
        return;
      }
      await flyAway();
    } catch {
      main.textContent = texts.sendIt;
      say(texts.form.failed);
    } finally {
      busy = false;
      main.disabled = false;
    }
  }

  async function flyAway() {
    document.activeElement?.blur();
    if (!calm.matches) {
      const away = [
        { transform: "none" },
        { transform: "translate(-40px, 20px) rotate(-4deg)", offset: 0.25 },
        { transform: "translate(115vw, -260px) rotate(50deg)" },
      ];
      await table.animate(away, { duration: 850, easing: "ease-in" }).finished.catch(() => {});
    }
    form.reset();
    turn(false);
    angle = speed = 0;
    say(`${texts.form.sentTitle} ${texts.form.sentBody}`, true);
    if (!calm.matches) {
      table.animate([{ transform: "translateY(70vh) rotate(-14deg)", opacity: 0 }, { transform: "none", opacity: 1 }], {
        duration: 700,
        easing: "cubic-bezier(.2,.8,.3,1)",
      });
    }
  }

  main.addEventListener("click", () => (turned ? send() : turn(true)));
  turnBack.addEventListener("click", () => {
    turn(false);
    main.focus({ preventScroll: true });
  });
  front.addEventListener("click", (event) => {
    if (!event.target.closest("a")) turn(true);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    send();
  });
  form.addEventListener("input", () => say(""));

  // A click outside the card turns it back. What was typed stays.
  document.addEventListener("pointerdown", (event) => {
    if (turned && !busy && !event.target.closest(".card, .main, .turn-back, dialog")) turn(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !turned || busy || document.querySelector("dialog[open]")) return;
    turn(false);
    main.focus({ preventScroll: true });
  });

  table.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const box = table.getBoundingClientRect();
    mouse = {
      x: clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1),
      y: clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1),
    };
  });
  table.addEventListener("pointerleave", () => {
    mouse = null;
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(table);
  calm.addEventListener("change", wake);

  const clock = find("time");
  const showTime = () => {
    clock.textContent = new Intl.DateTimeFormat(document.documentElement.lang || "en", {
      hour: "numeric",
      minute: "2-digit",
      timeZone: "America/Guatemala",
    }).format(new Date());
  };
  showTime();
  setInterval(showTime, 20000);
}
