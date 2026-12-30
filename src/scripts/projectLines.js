// Projects section: panels that open one at a time, one metro-style line per
// app, and a package that rides the open line from GitHub to the live page.
import { formatDelivered } from "../data/deliveries.js";
import { barcode } from "./barcode.js";
import { paint } from "./projectArt.js";

const STACKED_BELOW = 940; // keep in sync with the container queries
const REPLAY_SPEED = 5;
const LANES_HEIGHT = 82.5; // room for the lines inside the Cloudflare stop

/** SVG path through right-angled points, with rounded corners. */
function roundedPath(points, radius) {
  const towards = (from, to) => {
    const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
    const k = Math.min(radius, length / 2) / length;
    return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
  };
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length; i++) {
    const [before, here, after] = [points[i - 1], points[i], points[i + 1]];
    d += after
      ? `L${towards(here, before)}Q${here} ${towards(here, after)}`
      : `L${here}`;
  }
  return d;
}

/** Latest successful Cloudflare deploy of a public repo, or null. */
async function latestDeploy(repo, branch) {
  const key = `deploy:${repo}`;
  try {
    const saved = sessionStorage.getItem(key);
    if (saved) return JSON.parse(saved);
    const api = `https://api.github.com/repos/${repo}/commits/${branch}`;
    const [commit, checks] = await Promise.all(
      [api, `${api}/check-runs`].map(async (url) => {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
        return response.json();
      }),
    );
    const check = checks.check_runs.find(
      (c) =>
        // Cloudflare builds most repos itself. The others deploy from a "deploy" job.
        (c.app?.slug === "cloudflare-workers-and-pages" || c.name === "deploy") &&
        c.conclusion === "success" &&
        c.head_sha === commit.sha,
    );
    if (!check) return null;
    // A job is timed on its own, because it can start long after the commit.
    const start = check.name === "deploy" ? check.started_at : commit.commit.committer.date;
    const seconds = Math.round((Date.parse(check.completed_at) - Date.parse(start)) / 1000);
    const deploy = {
      commit: commit.sha.slice(0, 7),
      deliveredAt: check.completed_at,
      // A commit pushed long after it was made says nothing about the deploy.
      seconds: seconds > 0 && seconds < 300 ? seconds : null,
    };
    sessionStorage.setItem(key, JSON.stringify(deploy));
    return deploy;
  } catch {
    return null;
  }
}

export function startProjectLines(root) {
  const $ = (selector, from = root) => from.querySelector(selector);
  const $$ = (selector, from = root) => [...from.querySelectorAll(selector)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const board = $(".pn");
  const net = $(".net");
  const box = $(".pk");
  const panels = $$(".pl");
  const lines = $$("g", net);
  const artState = panels.map(() => ({}));

  let open = 0;
  let ride = null;
  let marks = { at: [], length: 0 };
  let layoutKey = "";
  let hovered = -1;
  let pointer = null;

  const stacked = () => root.clientWidth < STACKED_BELOW;
  const secondsOf = (panel) => Number(panel.dataset.seconds) || 0;
  const showTime = (panel, seconds) => {
    $(".hd strong", panel).textContent =
      seconds === undefined
        ? secondsOf(panel)
          ? `${secondsOf(panel)} s`
          : root.dataset.live
        : `${seconds} s`;
  };

  function layout() {
    const origin = board.getBoundingClientRect();
    if (!origin.width) return;
    const rect = (el) => {
      const r = el.getBoundingClientRect();
      return {
        left: r.left - origin.left,
        right: r.right - origin.left,
        top: r.top - origin.top,
        bottom: r.bottom - origin.top,
        x: r.left - origin.left + r.width / 2,
        y: r.top - origin.top + r.height / 2,
      };
    };
    const small = stacked();
    const panel = panels[open];
    const panelBox = rect(panel);
    const route = rect($(".rt", panel));
    // The parcel is measured by its frame, because the box inside it animates.
    const parcel = rect($(".pc", panel));

    // Cloudflare sits halfway between the end of the stack and the parcel.
    if (small) panel.style.removeProperty("--cx");
    else panel.style.setProperty("--cx", `${(route.right + parcel.x) / 2 + 18 - panelBox.left}px`);

    const hub = $(".cf", panel);
    const hubBox = rect(hub);
    const hubY = small ? hubBox.y : hub.offsetTop + hub.offsetHeight / 2;
    const stops = $$(".sp", panel).map((el) => rect(el));

    const key = [origin.width, origin.height, panelBox.left, panelBox.right, panelBox.top, hubBox.x, hubY, open, stops[0].x, stops[0].y].join();
    if (key === layoutKey) return;
    layoutKey = key;

    net.setAttribute("viewBox", `0 0 ${origin.width} ${origin.height}`);
    const lane = (n) => hubY - 41 + (n * LANES_HEIGHT) / (panels.length - 1);

    lines.forEach((line, i) => {
      const terminus = $("circle", line);
      let d;
      if (i === open) {
        const start = [stops[0].x, stops[0].y];
        const turn = route.right + 30;
        d = small
          ? roundedPath([start, [start[0], parcel.top + 8]], 0)
          : roundedPath([start, [turn, start[1]], [turn, lane(0)], [parcel.x, lane(0)], [parcel.x, parcel.bottom - 10]], 38);
      } else {
        const p = rect(panels[i]);
        const x = small ? origin.width - 38 : p.x;
        const y = small ? p.top + 38 : 510;
        d = small
          ? `M${x} ${y}V${y + (i < open - 1 ? 76 : i < open ? 38 : 0)}`
          : roundedPath([[x, y], [x, lane(Math.abs(i - open))], [hubBox.x, lane(Math.abs(i - open))]], 26);
        terminus.setAttribute("cx", x);
        terminus.setAttribute("cy", y);
      }
      terminus.style.display = i === open ? "none" : "";
      $$("path", line).forEach((path) => path.setAttribute("d", d));
    });
    net.append(lines[open]);

    // How far along the line each stop is, so it can react as the box passes.
    const track = $(".c", lines[open]);
    const length = track.getTotalLength();
    const distanceTo = (x, y) => {
      let best = 0;
      let shortest = Infinity;
      for (let s = 0; s <= length; s += 6) {
        const p = track.getPointAtLength(s);
        const gap = Math.hypot(p.x - x, p.y - y);
        if (gap < shortest) [shortest, best] = [gap, s];
      }
      return best;
    };
    marks = {
      at: [...stops.map((s) => distanceTo(s.x, s.y)), distanceTo(hubBox.x, small ? hubY : lane(0))],
      length,
    };
  }

  function draw(time) {
    const density = Math.min(devicePixelRatio || 1, 2);
    panels.forEach((panel, i) => {
      const canvas = $("canvas", panel);
      const { clientWidth: w, clientHeight: h } = panel;
      const [cw, ch] = [Math.round(w * density), Math.round(h * density)];
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext("2d");
      ctx.setTransform(density, 0, 0, density, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = ctx.strokeStyle = panel.style.getPropertyValue("--f");
      paint[panel.dataset.art](ctx, w, h, time / 1000, hovered === i ? pointer : null, artState[i]);
    });
    layout();
  }

  function send() {
    if (calm) return;
    const panel = panels[open];
    setParcel(panel, "go");
    showTime(panel, 0);
    ride = { start: performance.now() + 650, passed: 0 };
  }

  function setParcel(panel, ...states) {
    const parcel = $(".pc", panel);
    parcel.classList.remove("go", "ar", "dn");
    parcel.classList.add(...states);
    return parcel;
  }

  function drive(now) {
    if (!ride) return;
    const panel = panels[open];
    const seconds = secondsOf(panel) || 20;
    const progress = Math.min(1, (now - ride.start) / ((seconds * 1000) / REPLAY_SPEED));
    if (progress < 0) return;

    const distance = progress * marks.length;
    const point = $(".c", lines[open]).getPointAtLength(distance);
    box.style.visibility = "visible";
    box.style.transform = `translate(${point.x}px,${point.y}px) rotate(${Math.sin(now / 90) * 3}deg)`;

    const stops = [...$$(".sp", panel), $(".cf", panel)];
    while (ride.passed < stops.length && distance >= marks.at[ride.passed] - 6) {
      const stop = stops[ride.passed++];
      stop.classList.remove("got");
      void stop.offsetWidth; // restart the animation
      stop.classList.add("got");
    }
    showTime(panel, Math.floor(progress * seconds));

    if (progress === 1) {
      ride = null;
      box.style.visibility = "hidden";
      showTime(panel);
      const parcel = setParcel(panel, "ar");
      setTimeout(() => {
        if (!parcel.classList.contains("go")) parcel.classList.add("dn");
      }, 420);
    }
  }

  async function refresh(panel) {
    if (panel.dataset.checked) return;
    panel.dataset.checked = "true";
    const deploy = await latestDeploy(panel.dataset.repo, panel.dataset.branch);
    if (!deploy || deploy.commit === panel.dataset.commit) return;
    panel.dataset.commit = deploy.commit;
    panel.dataset.seconds = deploy.seconds ?? "";
    $(".br", panel).innerHTML = barcode(deploy.commit);
    $(".cm", panel).textContent = deploy.commit;
    $(".sm span", panel).textContent = formatDelivered(deploy.deliveredAt, root.dataset.lang);
    if (!ride || panels[open] !== panel) showTime(panel);
  }

  function show(index) {
    const next = panels[index];
    const topBefore = next.getBoundingClientRect().top;
    setParcel(panels[open], "dn");
    showTime(panels[open]);
    ride = null;
    box.style.visibility = "hidden";
    open = index;
    panels.forEach((panel, i) => panel.classList.toggle("on", i === index));
    layoutKey = "";
    $("h3", next).focus({ preventScroll: true });
    if (stacked()) {
      // The panel above just closed: keep the tapped one where it was.
      let scroller = root.parentElement;
      while (scroller && !/auto|scroll/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
      (scroller ?? window).scrollBy({
        top: next.getBoundingClientRect().top - Math.min(topBefore, 90),
        behavior: "instant",
      });
    }
    refresh(next);
    send();
    if (calm) requestAnimationFrame(() => draw(4000));
  }

  board.addEventListener("click", (event) => {
    const button = event.target.closest(".op");
    if (button) show(panels.indexOf(button.closest(".pl")));
    else if (event.target.closest(".ag")) send();
  });
  board.addEventListener("pointermove", (event) => {
    const panel = event.target.closest(".pl");
    hovered = panels.indexOf(panel);
    if (!panel) return;
    const r = panel.getBoundingClientRect();
    pointer = [event.clientX - r.left, event.clientY - r.top];
  });
  board.addEventListener("pointerleave", () => (hovered = -1));

  let frame = 0;
  let sent = false;
  const loop = (now) => {
    draw(now);
    drive(now);
    frame = requestAnimationFrame(loop);
  };
  new IntersectionObserver(
    ([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting) return;
      refresh(panels[open]);
      if (calm) return draw(4000);
      frame = requestAnimationFrame(loop);
      if (!sent && (entry.intersectionRatio > 0.25 || entry.intersectionRect.height > innerHeight * 0.5)) {
        sent = true;
        send();
      }
    },
    { threshold: [0, 0.1, 0.2, 0.3, 0.5] },
  ).observe(board);

  if (calm) {
    const still = new ResizeObserver(() => draw(4000));
    panels.forEach((panel) => still.observe(panel));
  }
  document.fonts?.ready.then(() => {
    layoutKey = "";
    if (calm) draw(4000);
  });
}
