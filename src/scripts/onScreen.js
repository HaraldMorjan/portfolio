// Calls draw(seconds since the last frame, time in seconds) on every frame
// while the element is on screen.
export function onEachFrame(element, draw) {
  let frame = 0;
  let last = 0;
  let visible = false;
  const tick = (now) => {
    const elapsed = Math.min(0.033, (now - last) / 1000);
    last = now;
    draw(elapsed, now / 1000);
    frame = visible ? requestAnimationFrame(tick) : 0;
  };
  new IntersectionObserver((entries) => {
    visible = entries.at(-1).isIntersecting;
    if (!visible || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }).observe(element);
}

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
