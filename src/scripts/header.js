// The header: shows the current section, opens the menu on phones and changes
// the language without losing the place on the page.
const IDS = ["about", "stack", "projects", "experience", "contact"];

export function startHeader(bar) {
  const root = document.documentElement;
  const $ = (s) => bar.querySelector(s);
  const links = [...bar.querySelectorAll(".stops a")];
  const rows = [...bar.querySelectorAll(".panel a")];
  const mark = $(".mark"),
    where = $(".where"),
    tile = $(".tile"),
    canvas = $(".rope");
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tops = [];
  let now = -2; // the current section, -1 in the hero
  let over = -1; // the link under the mouse

  function measure() {
    const max = root.scrollHeight - innerHeight;
    tops = IDS.map((id) =>
      Math.min(max, document.getElementById(id).getBoundingClientRect().top + scrollY - 90),
    );
    // The line of the hero starts at the HM.
    const box = tile.getBoundingClientRect();
    const stack = document.querySelector("#top .stack");
    const x =
      innerWidth > 900
        ? document.querySelector("#top .scene").getBoundingClientRect().left + stack.offsetLeft - 12.4
        : box.left + 16;
    const from = box.bottom - 3,
      h = bar.clientHeight + 1,
      ratio = Math.min(2, devicePixelRatio || 1);
    canvas.style.left = Math.floor(x) - 15 + "px";
    canvas.width = 30 * ratio;
    canvas.height = h * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const s = getComputedStyle(canvas);
    const dark = root.classList.contains("dark");
    // The same four strokes as in cable.js, so both parts look like one.
    [
      ["#04200a", 9, 6, dark ? 0.6 : 0.2],
      [s.color, 9, 0, 1],
      [s.borderTopColor, 6.4, -0.6, 1],
      [s.borderBottomColor, 1.7, -2.1, 1],
    ].forEach(([color, wide, shift, alpha]) => {
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = wide;
      ctx.beginPath();
      ctx.moveTo(15 + (x % 1) + shift * 0.55, from);
      ctx.lineTo(15 + (x % 1) + shift * 0.55, h);
      ctx.stroke();
    });
    pick();
    move();
  }
  function move() {
    const a = links[over >= 0 ? over : now];
    const hidden = mark.style.opacity !== "1";
    if (a) {
      // The first time it appears in place, afterwards it glides.
      if (hidden) mark.style.transition = "opacity 0.4s";
      mark.style.width = a.firstElementChild.offsetWidth + "px";
      mark.style.transform = `translateX(${a.firstElementChild.offsetLeft}px)`;
      if (hidden) {
        mark.offsetWidth;
        mark.style.transition = "";
      }
    }
    mark.style.opacity = a ? 1 : 0;
  }
  function pick() {
    const y = scrollY + 2;
    root.classList.toggle("scrolled", scrollY > 24);
    const p = tops.filter((t) => y >= t).length - 1;
    if (p === now) return;
    now = p;
    [links, rows].forEach((set) =>
      set.forEach((a, i) =>
        i === p ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"),
      ),
    );
    where.textContent = links[p]?.textContent.trim() ?? "";
    if (!calm) where.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 350, easing: "ease-out" });
    move();
  }
  links.forEach((a, i) => {
    a.addEventListener("pointerenter", () => ((over = i), move()));
    a.addEventListener("focus", () => a.matches(":focus-visible") && ((over = i), move()));
    a.addEventListener("blur", () => ((over = -1), move()));
  });
  $(".stops").addEventListener("pointerleave", () => ((over = -1), move()));

  // --- menu on phones ----------------------------------------------------------
  const toggle = $(".toggle"),
    panel = $(".panel");
  const setOpen = (open) => {
    panel.inert = !open;
    root.classList.toggle("menu-open", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.setAttribute("aria-label", open ? toggle.dataset.closeLabel : toggle.dataset.openLabel);
  };
  toggle.addEventListener("click", () => setOpen(panel.inert));
  rows.forEach((a) => a.addEventListener("click", () => setOpen(false)));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || panel.inert) return;
    setOpen(false);
    toggle.focus();
  });
  document.addEventListener("pointerdown", (e) => bar.contains(e.target) || panel.inert || setOpen(false));
  matchMedia("(min-width: 768px)").addEventListener("change", () => setOpen(false));

  // --- run ----------------------------------------------------------------------
  addEventListener("scroll", pick, { passive: true });
  new ResizeObserver(measure).observe(document.body);
  let look = "";
  new MutationObserver(() => {
    const key = root.className.replace(/scrolled|menu-open/g, "").trim() + root.style.cssText;
    if (key !== look) setTimeout(measure, look ? 380 : 0);
    look = key;
  }).observe(root, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
  addEventListener("resize", measure);
  document.fonts.ready.then(measure);
  measure();

  // --- language ---------------------------------------------------------------
  const group = $(".lang");
  const place = () => {
    const all = [...document.querySelectorAll("main section[id]")];
    const at = all.findLastIndex((e) => e.getBoundingClientRect().top < 120);
    if (at < 0) return null;
    const box = all[at].getBoundingClientRect();
    return [all[at].id, (box.top - 120) / box.height];
  };
  // The switch moves first, then the page changes and opens at the same place.
  let ready = false;
  group.querySelectorAll("a").forEach((a) =>
    a.addEventListener("click", (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || ready) return;
      e.preventDefault();
      if (a.getAttribute("aria-current") || group.classList.contains("going")) return;
      try {
        localStorage.setItem("lang", a.dataset.langSwitch);
        sessionStorage.setItem("lang-place", JSON.stringify(place()));
      } catch (e) {
        /* ignore */
      }
      group.classList.add("going");
      setTimeout(() => ((ready = true), a.click(), (ready = false)), 380);
    }),
  );
  addEventListener("pageshow", () => group.classList.remove("going"));
  try {
    const last = JSON.parse(sessionStorage.getItem("lang-place"));
    sessionStorage.removeItem("lang-place");
    if (last) {
      // The page still grows while its parts load, so keep the place until then.
      const section = document.getElementById(last[0]);
      const back = () => {
        const box = section.getBoundingClientRect();
        scrollTo({ top: box.top + scrollY - 120 - last[1] * box.height, behavior: "instant" });
      };
      const watch = new ResizeObserver(back);
      const stop = () => watch.disconnect();
      watch.observe(document.body);
      ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) =>
        addEventListener(type, stop, { once: true, passive: true }),
      );
      setTimeout(stop, 2000);
      back();
    }
  } catch (e) {
    /* ignore */
  }
}
