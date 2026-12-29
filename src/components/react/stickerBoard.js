// ---------------------------------------------------------------------------
// Moves the stickers, sockets and cables of StickerStack.jsx. React renders the
// elements and decides what is selected; this file only positions them, one
// frame at a time, and stops when nothing is moving.
// ---------------------------------------------------------------------------

const DURATION = 850;
// Below this panel width the cables view turns: stickers left and right,
// sockets in a middle column. StickerStack.module.css uses the same number.
const NARROW = 900;

const noise = (i) => {
  const x = Math.sin(i * 127.1 + 3.7) * 43758.5;
  return x - Math.floor(x);
};
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Where each sticker sits on the laptop, as fractions of its size. It doesn't
 * need the DOM, so the server can draw the same laptop.
 */
export function laptopSpots(items, small) {
  const columns = small ? 4 : 8;
  const rows = Math.max(small ? 8 : 4, Math.ceil((items.length + 3) / columns));
  const order = items.map((_, i) => i).filter((i) => items[i].icon);
  order.sort((a, b) => noise(a + 50) - noise(b + 50));
  // Spread the wide word labels between the logos.
  const slots = small ? [1, 6, 11, 13, 18, 20, 24, 27] : [1, 5, 9, 12, 16, 19, 23, 26];
  items
    .map((_, i) => i)
    .filter((i) => !items[i].icon)
    .forEach((i, n) => order.splice(slots[n] ?? order.length, 0, i));

  const spots = [];
  order.forEach((i, n) => {
    const cell = n + (n > 7) + (n > 17) + (n > 21); // three gaps
    const logo = Boolean(items[i].icon);
    spots[i] = {
      x: ((cell % columns) + 0.5 + (noise(i + 9) - 0.5) * 0.24) / columns,
      y: (Math.floor(cell / columns) + 0.5 + (noise(i + 19) - 0.5) * 0.3) / rows,
      angle: (noise(i + 29) - 0.5) * 34,
      scale: small ? (logo ? 0.5 + noise(i) * 0.1 : 0.5) : logo ? 0.8 + noise(i) * 0.24 : 0.76,
    };
  });
  return spots;
}

/**
 * items: [{ name, icon, side, rank }], ends: number of sockets, cables: [{ item, end }]
 * els: { panel, tip, stickers, names, sockets, cables } (elements, same order)
 */
export function createBoard({ items, ends, cables, els }) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const { panel, tip } = els;
  const sides = [0, 1].map((side) =>
    items
      .map((_, i) => i)
      .filter((i) => items[i].side === side)
      .sort((a, b) => items[a].rank - items[b].rank),
  );
  const ropes = cables.map((c) => ({ ...c, sway: 0, speed: 0, drawn: 0, opacity: 0, k: (c.item * 7 + c.end * 13) % 9 }));

  let W = 0;
  let H = 0;
  let narrow = false;
  let sizes = [];
  let spots = [];
  let view = "laptop";
  let selected = null;
  let frame = 0;
  let last = 0;
  let drag = null;
  let moved = false; // the current press became a drag
  let rearranged = false;
  let hovered = -1;
  let pointerX = null;
  let top = 2;
  const lift = items.map(() => 0);
  const now = [];
  const from = [];
  const startedAt = items.map(() => -1e9);

  const lit = (c) =>
    !selected || (selected.type === "item" ? c.item === selected.index : c.end === selected.index);

  function measure() {
    W = panel.clientWidth;
    H = panel.clientHeight;
    narrow = W < NARROW;
    sizes = els.stickers.map((e) => ({ w: e.offsetWidth, h: e.offsetHeight }));
    const small = W < 660;
    const shrink = small ? 1 : clamp(Math.min(W / 976, H / 720), 0.7, 1);
    spots = laptopSpots(items, small).map((s, i) => {
      const scale = s.scale * shrink;
      const half = (sizes[i].w * scale) / 2 + 10;
      return { ...s, scale, x: clamp(s.x * W, half, W - half), y: s.y * H, angle: (s.angle * Math.PI) / 180, z: items[i].icon ? 1 : 0 };
    });
    const nameWidth = narrow ? 70 : W / Math.max(...sides.map((s) => s.length)) - 3;
    panel.style.setProperty("--name-width", `${nameWidth}px`);
    els.sockets.forEach((e, j) => {
      const [x, y] = socketAt(j);
      e.style.transform = `translate(${x}px,${y}px)`;
      e.style.width = `${narrow ? 122 : W / ends - 4}px`;
      e.style.height = `${narrow ? H / ends - 4 : 112}px`;
    });
  }

  const socketAt = (j) => (narrow ? [W / 2, ((j + 0.5) * H) / ends] : [((j + 0.5) * W) / ends, H / 2]);
  const fit = (i, w, h) => Math.min(w / sizes[i].w, h / sizes[i].h);

  // x, y, the four numbers of the matrix, and opacity.
  function target(i) {
    if (view === "laptop") {
      const s = spots[i];
      const c = Math.cos(s.angle) * s.scale;
      const n = Math.sin(s.angle) * s.scale;
      return [s.x, s.y, c, n, -n, c, 1];
    }
    const { side, icon } = items[i];
    const row = sides[side];
    const at = row.indexOf(i) + 0.5;
    const opacity = ropes.some((c) => c.item === i && lit(c)) ? 1 : 0.35;
    const grow = 1 + 0.1 * lift[i];
    if (narrow) {
      const s = fit(i, icon ? 28 : 64, 28) * grow;
      return [side ? W - 37 : 37, (at * H) / row.length - (icon ? 7 : 0), s, 0, 0, s, opacity];
    }
    const cell = W / row.length;
    const s = fit(i, icon ? 42 : cell - 8, 42) * grow;
    return [at * cell, side ? H - 40 : 40, s, 0, 0, s, opacity];
  }

  function tick(time) {
    frame = 0;
    const dt = clamp((time - last) / 1000, 0.001, 0.025);
    last = time;
    let moving = Boolean(drag);
    const toward = (k) => (calm ? 1 : 1 - Math.exp(-dt * k));

    els.stickers.forEach((el, i) => {
      const goal = view === "cables" && selected?.type === "item" && selected.index === i ? 1 : 0;
      lift[i] += (goal - lift[i]) * toward(12);
      if (Math.abs(goal - lift[i]) > 0.004) moving = true;
      else lift[i] = goal;

      const to = target(i);
      const k = clamp((time - startedAt[i]) / DURATION, 0, 1);
      if (k < 1) {
        moving = true;
        const bump = 1 + Math.sin(Math.PI * k) * 0.22;
        now[i] = to.map((v, n) => mix(from[i][n], v, ease(k)) * (n > 1 && n < 6 ? bump : 1));
        now[i][1] -= Math.sin(Math.PI * k) * 46;
      } else now[i] = to;

      const m = now[i];
      el.style.transform = `matrix(${m[2].toFixed(4)},${m[3].toFixed(4)},${m[4].toFixed(4)},${m[5].toFixed(4)},${m[0].toFixed(2)},${m[1].toFixed(2)}) translate(-50%,-50%)`;
      el.style.opacity = m[6];
      el.style.zIndex = k > 0 && k < 0.75 ? 72 : view === "laptop" ? spots[i].z : 60;
      if (view === "cables") {
        els.names[i].style.transform = narrow
          ? `translate(${m[0]}px,${m[1] + 16}px) translateX(-50%)`
          : items[i].side
            ? `translate(${m[0]}px,${H - 70}px) translate(-50%,-100%)`
            : `translate(${m[0]}px,70px) translateX(-50%)`;
      }
    });

    ropes.forEach((c, n) => {
      const goal = view === "cables" ? 1 : 0;
      const opacity = lit(c) ? 1 : 0.07;
      const landing = goal && time - startedAt[c.item] < DURATION * 0.8;
      if (!landing) c.drawn += (goal - c.drawn) * toward(goal ? 5 : 12);
      c.opacity += (opacity - c.opacity) * toward(9);
      if (Math.abs(goal - c.drawn) > 0.004 || Math.abs(opacity - c.opacity) > 0.004) moving = true;
      else {
        c.drawn = goal;
        c.opacity = opacity;
      }
      if (!calm) {
        c.speed += (-c.sway * 150 - c.speed * 3.6) * dt;
        c.sway += c.speed * dt;
        if (Math.abs(c.sway) > 0.2 || Math.abs(c.speed) > 2) moving = true;
      }

      const el = els.cables[n];
      el.style.display = c.drawn < 0.01 ? "none" : "";
      if (c.drawn < 0.01) return;
      el.style.opacity = c.opacity;

      const { side, icon } = items[c.item];
      const [sx, sy] = socketAt(c.end);
      const dir = side ? -1 : 1;
      let x, y, ex, ey, curve;
      if (narrow) {
        x = side ? W - 74 : 74;
        y = now[c.item][1] + (icon ? 7 : 0);
        ex = sx - dir * 61;
        ey = sy;
        const bend = dir * Math.max(26, Math.abs(ex - x) * 0.5);
        curve = `C${x + bend} ${y + c.sway * 0.3} ${ex - bend} ${ey + c.sway * 0.3} `;
      } else {
        x = now[c.item][0];
        y = side ? H - 108 : 108;
        ex = sx;
        ey = sy - dir * 56;
        const bend = (ey - y) * (0.45 + c.k * 0.036);
        curve = `C${x + c.sway} ${y + bend} ${ex + c.sway} ${ey - bend} `;
      }
      const [edge, core, plug] = el.children;
      for (const path of [edge, core]) {
        path.setAttribute("d", `M${x} ${y}${curve}${ex} ${ey}`);
        path.style.strokeDasharray = c.drawn < 1 ? `${c.drawn} 2` : "none";
      }
      plug.setAttribute("cx", x);
      plug.setAttribute("cy", y);
    });

    if (hovered >= 0) {
      const s = els.stickers[hovered].getBoundingClientRect();
      const p = panel.getBoundingClientRect();
      tip.style.transform = `translate(${clamp(s.x - p.x + s.width / 2, 60, W - 60)}px,${Math.max(4, s.y - p.y - 28)}px) translateX(-50%)`;
    }
    if (moving) frame = requestAnimationFrame(tick);
  }

  function run() {
    if (frame || !W) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function hover(i) {
    hovered = i;
    if (i >= 0) tip.textContent = items[i].name;
    tip.toggleAttribute("data-on", i >= 0);
    run();
  }

  function show(nextView, nextSelected) {
    const changed = nextView !== view;
    const picked = nextSelected && nextSelected !== selected;
    selected = nextSelected;
    if (changed) {
      const time = performance.now();
      items.forEach((_, i) => {
        from[i] = (now[i] ?? target(i)).slice();
        startedAt[i] = calm ? -1e9 : time + noise(i + 70) * 260;
      });
      view = nextView;
      hover(-1);
    } else if (picked) {
      ropes.forEach((c, n) => {
        if (lit(c)) c.speed += (n % 2 ? 1 : -1) * (240 + c.k * 30);
      });
    }
    run();
  }

  const listeners = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: listeners.signal });

  els.stickers.forEach((el, i) => {
    listen(el, "pointerenter", (e) => {
      if (e.pointerType !== "touch" && items[i].icon && view === "laptop") hover(i);
    });
    listen(el, "pointerleave", () => hover(-1));
    listen(el, "pointerdown", (e) => {
      if (view !== "laptop" || e.button) return;
      const s = spots[i];
      drag = { i, x: e.clientX, y: e.clientY, sx: s.x, sy: s.y, last: e.clientX };
      s.z = ++top;
      el.toggleAttribute("data-held", true);
      run();
    });
  });
  listen(window, "pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) moved = true;
    if (!moved) return;
    rearranged = true;
    const s = spots[drag.i];
    s.x = clamp(drag.sx + dx, 20, W - 20);
    s.y = clamp(drag.sy + dy, 20, H - 20);
    s.angle += (clamp((e.clientX - drag.last) * 0.03, -0.45, 0.45) - s.angle) * 0.12;
    drag.last = e.clientX;
  });
  const drop = () => {
    if (!drag) return;
    els.stickers[drag.i].removeAttribute("data-held");
    drag = null;
    // The click of this press comes right after, and has to be ignored.
    setTimeout(() => (moved = false));
    run();
  };
  listen(window, "pointerup", drop);
  listen(window, "pointercancel", drop);

  // Cables swing when the mouse passes through them.
  listen(panel, "pointerleave", () => (pointerX = null));
  listen(panel, "pointermove", (e) => {
    if (e.pointerType === "touch" || view === "laptop" || calm || narrow) return;
    const box = panel.getBoundingClientRect();
    const x = e.clientX - box.x;
    const y = e.clientY - box.y;
    if (pointerX !== null) {
      for (const c of ropes) {
        const { side } = items[c.item];
        const [sx, sy] = socketAt(c.end);
        const y0 = side ? H - 108 : 108;
        const k = (y - y0) / (sy + (side ? 56 : -56) - y0);
        const cx = now[c.item][0] + (sx - now[c.item][0]) * k * k * (3 - 2 * k) + c.sway * 0.75;
        if (k > 0.05 && k < 0.95 && Math.abs(cx - x) < 14) c.speed += clamp(x - pointerX, -30, 30) * 9;
      }
    }
    pointerX = x;
    run();
  });

  // Also covers a panel that starts hidden (dev view tabs), whose size is 0.
  const resized = () => {
    if (!panel.clientWidth) return;
    if (panel.clientWidth !== W || panel.clientHeight !== H) measure();
    run();
  };
  const observer = new ResizeObserver(resized);
  observer.observe(panel);
  resized();
  // Word labels change size once their font arrives.
  document.fonts.ready.then(() => {
    if (listeners.signal.aborted || !W || rearranged) return;
    measure();
    run();
  });

  return {
    show,
    wasDragged: () => moved,
    destroy() {
      cancelAnimationFrame(frame);
      frame = 0;
      observer.disconnect();
      listeners.abort();
    },
  };
}
