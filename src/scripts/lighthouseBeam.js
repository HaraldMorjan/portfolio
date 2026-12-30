// The lamp in the footer: a beam that follows the pointer, or sweeps by itself,
// and lights up the Lighthouse scores it passes over.
const SMALL = 640;
const DUST = 150;
const SWEEP = {
  wide: { middle: -0.24, swing: 0.2, speed: 0.55, halfWidth: 0.2 },
  small: { middle: -0.85, swing: 0.55, speed: 0.5, halfWidth: 0.3 },
};
const degrees = (radians) => (radians * 180) / Math.PI;

export function startLighthouseBeam(root) {
  const canvas = root.querySelector("canvas");
  const lit = root.querySelector(".lit");
  const lamp = root.querySelector(".lamp");
  const ctx = canvas.getContext("2d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const dust = Array.from({ length: DUST }, () => [Math.random(), Math.random(), Math.random()]);

  let width = 0;
  let height = 0;
  let origin = [0, 0];
  let accent = "#43a047";
  let angle = SWEEP.wide.middle;
  let pointer = null;
  let last = 0;
  let frame = 0;

  function resize() {
    const density = Math.min(devicePixelRatio || 1, 2);
    width = root.clientWidth;
    height = root.clientHeight;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    const [box, spot] = [root.getBoundingClientRect(), lamp.getBoundingClientRect()];
    origin = [spot.left - box.left, spot.top - box.top];
  }

  // The accent can change at any moment from the theme panel.
  function readAccent() {
    accent = getComputedStyle(root).getPropertyValue("--accent").trim() || accent;
  }

  function draw(seconds, elapsed) {
    if (!width) return;
    const [x, y] = origin;
    const sweep = width < SMALL ? SWEEP.small : SWEEP.wide;
    const half = sweep.halfWidth;
    const target = pointer
      ? Math.atan2(pointer[1] - y, pointer[0] - x)
      : sweep.middle - sweep.swing * Math.cos(seconds * sweep.speed);
    angle += (target - angle) * (elapsed ? Math.min(1, elapsed * 5) : 1);

    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, width, height);

    // The beam, brightest along its middle and fading with distance.
    const spread = half * 3;
    const part = spread / (Math.PI * 2);
    const beam = ctx.createConicGradient(angle - spread / 2, x, y);
    beam.addColorStop(0, "rgb(230 255 222 / 0)");
    beam.addColorStop(part * 0.3, "rgb(230 255 222 / 0.27)");
    beam.addColorStop(part * 0.5, "rgb(246 255 240 / 0.8)");
    beam.addColorStop(part * 0.7, "rgb(230 255 222 / 0.27)");
    beam.addColorStop(part, "rgb(230 255 222 / 0)");
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = beam;
    ctx.fillRect(0, 0, width, height);
    const fade = ctx.createRadialGradient(x, y, 0, x, y, width * 0.95);
    fade.addColorStop(0, "rgb(0 0 0 / 1)");
    fade.addColorStop(0.5, "rgb(0 0 0 / 0.73)");
    fade.addColorStop(1, "rgb(0 0 0 / 0.27)");
    ctx.globalCompositeOperation = "destination-in";
    ctx.globalAlpha = 1;
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, width, height);

    // Dust only shows where the light touches it.
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = "#eaffdf";
    for (const [a, b, c] of dust) {
      const px = ((a + seconds * 0.006 * (1 + c)) % 1) * width;
      const py = ((b + Math.sin(seconds * 0.2 + c * 9) * 0.03 + 1) % 1) * height;
      const away = Math.abs(Math.atan2(py - y, px - x) - angle);
      if (away >= half) continue;
      ctx.globalAlpha = (1 - away / half) * 0.75;
      ctx.beginPath();
      ctx.arc(px, py, 0.6 + c * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // The lamp.
    const glow = ctx.createRadialGradient(x, y, 0, x, y, 120);
    glow.addColorStop(0, accent);
    glow.addColorStop(1, "rgb(0 0 0 / 0)");
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = glow;
    ctx.fillRect(x - 120, y - 120, 240, 240);
    const core = ctx.createRadialGradient(x, y, 0, x, y, 22);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.4, "rgb(246 255 235 / 0.95)");
    core.addColorStop(1, "rgb(246 255 235 / 0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = core;
    ctx.fillRect(x - 22, y - 22, 44, 44);

    // The bright copy of the text is only visible inside the beam.
    const wide = degrees(half * 2);
    lit.style.maskImage = `conic-gradient(from ${degrees(angle - half) + 90}deg at ${x}px ${y}px, transparent, #000 ${wide * 0.28}deg, #000 ${wide * 0.72}deg, transparent ${wide}deg)`;
  }

  const still = () => draw(2, 0);
  function loop(now) {
    const elapsed = Math.min(0.05, (now - last) / 1000);
    last = now;
    draw(now / 1000, elapsed);
    frame = requestAnimationFrame(loop);
  }

  new ResizeObserver(() => {
    resize();
    if (calm) still();
  }).observe(root);
  new MutationObserver(() => {
    readAccent();
    if (calm) still();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
  readAccent();

  root.addEventListener("pointermove", (event) => {
    const box = root.getBoundingClientRect();
    pointer = [event.clientX - box.left, event.clientY - box.top];
    if (calm) still();
  });
  const release = () => (pointer = null);
  root.addEventListener("pointerleave", release);
  root.addEventListener("pointercancel", release);

  if (calm) return;
  new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    if (!entry.isIntersecting) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }).observe(root);
}
