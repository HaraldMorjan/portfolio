<script setup>
// Career timeline with one track per kind of work. Each role hangs from its own
// months as a staff badge. Manual mode: drag the line or pick a badge. Play
// mode: the line travels from the first role to today by itself.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
  roles: { type: Array, required: true }, // newest first
  tracks: { type: Array, required: true },
  strings: { type: Object, required: true },
  builtAt: { type: Number, required: true }, // month count: year * 12 + month
});
const t = props.strings;
const MONTHS_PER_SECOND = 14;

// --- dates ------------------------------------------------------------------
const MONTHS = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
  jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  ene: 0, abr: 3, ago: 7, dic: 11,
};
const monthOf = (text) => {
  const [name, year] = text.trim().split(/\s+/);
  return Number(year) * 12 + MONTHS[name.slice(0, 3).toLowerCase()];
};
const logosOf = (skills) => {
  const icons = skills.map((s) => s.icon).filter(Boolean);
  return icons.filter((icon, i) => icons.findIndex((other) => other.path === icon.path) === i);
};
const plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;

const thisMonth = ref(props.builtAt);
const items = computed(() =>
  props.roles.map((role, i) => {
    const [from, to] = role.period.split(/\s*[-\u2013]\s*/);
    const present = /^present/i.test(to);
    const start = monthOf(from);
    const last = present ? thisMonth.value : monthOf(to);
    const months = last - start + 1;
    const years = Math.floor(months / 12);
    // A role lasts on the board until the next one starts.
    const next = props.roles[i - 1];
    const end = next ? monthOf(next.period.split(/\s*[-\u2013]\s*/)[0]) : last + 1;
    return {
      ...role,
      start,
      end,
      dates: `${from} ${t.to} ${to}`,
      years: `${from.split(" ")[1]} ${t.to} ${present ? to : to.split(" ")[1]}`,
      duration: [
        years && plural(years, t.year),
        months % 12 && plural(months % 12, t.month),
      ].filter(Boolean).join(" "),
      place: role.location?.split("·").pop().trim(),
      points: (role.highlights ?? []).map((text) => {
        const cut = text.indexOf(": ");
        return cut > 0 && cut < 40
          ? { label: text.slice(0, cut), text: text.slice(cut + 2) }
          : { label: "", text };
      }),
      logos: logosOf(role.skills),
    };
  }),
);
const first = computed(() => items.value[items.value.length - 1].start);
const total = computed(() => items.value[0].end - first.value);
const percent = (month) => ((month - first.value) / total.value) * 100;
const lastPoint = computed(() => first.value + total.value - 0.01);
const yearMarks = computed(() => {
  const marks = [];
  for (let y = Math.ceil(first.value / 12); y * 12 < lastPoint.value - 12; y += 2) marks.push(y);
  return marks;
});
const clips = (track) =>
  items.value.flatMap((item, i) => {
    const skills = item.skills.filter((s) => s.track === track);
    if (!skills.length) return [];
    return [{
      i,
      item,
      names: skills.map((s) => s.name),
      logos: logosOf(skills).slice(0, 5),
    }];
  });
const board = computed(() => props.tracks.map((track) => ({ track, clips: clips(track) })));
const colors = (item) => ({ "--b": item.look.bg, "--f": item.look.fg });
const span = (item) => ({
  left: `${percent(item.start)}%`,
  width: `${((item.end - item.start) / total.value) * 100}%`,
});

// --- state ------------------------------------------------------------------
const at = ref(lastPoint.value); // opens on the current role
const active = ref(0);
const playing = ref(false);
const skill = ref("");
const ready = ref(false); // no entrance animation on first paint
const label = computed(() => {
  const month = Math.floor(at.value);
  return `${t.months[month % 12]} ${Math.floor(month / 12)}`;
});
const current = computed(() => items.value[active.value]);
const faded = (names) => skill.value && !names.includes(skill.value);
const toggleSkill = (name) => (skill.value = skill.value === name ? "" : name);

const root = ref(null);
const panel = ref(null);
const badges = ref([]);
let calm = false;
let glide = null;
let frame = 0;
let before = 0;
let visible = false;
const swing = props.roles.map(() => ({ angle: 0, speed: 0 }));
const small = () => root.value.clientWidth < 780;

function moveTo(month, follow = true) {
  const from = percent(at.value);
  at.value = Math.max(first.value, Math.min(lastPoint.value, month));
  const to = percent(at.value);
  // The line brushes the lanyards it passes.
  items.value.forEach((item, i) => {
    const middle = percent((item.start + item.end) / 2);
    if ((from - middle) * (to - middle) < 0) {
      swing[i].speed -= Math.sign(to - from) * Math.min(1.6, 0.5 + Math.abs(to - from) * 0.5);
    }
  });
  if (follow) activate(items.value.findIndex((item) => at.value >= item.start));
  wake();
}
function activate(i) {
  if (i === active.value) return;
  active.value = i;
  swing[i].speed += 0.8;
}
function manual() {
  playing.value = false;
  glide = null;
}
function play() {
  glide = null;
  if (at.value >= lastPoint.value - 0.02) moveTo(first.value);
  playing.value = true;
  wake();
}
function drag(event) {
  manual();
  moveTo(Number(event.target.value));
}
async function pick(i) {
  manual();
  activate(i);
  const item = items.value[i];
  const to = (item.start + item.end) / 2;
  if (calm) moveTo(to, false);
  else glide = { from: at.value, to, start: performance.now() };
  wake();
  await nextTick();
  panel.value.querySelector("h3").focus({ preventScroll: true });
  const fits = panel.value.offsetHeight < innerHeight - 120;
  panel.value.scrollIntoView({ block: fits ? "nearest" : "start", behavior: calm ? "auto" : "smooth" });
}

// --- motion: runs only while something moves and the section is on screen ----
function wake() {
  if (frame || !visible) return;
  before = performance.now();
  frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  const dt = Math.min(0.03, Math.max(0, now - before) / 1000);
  before = now;
  if (playing.value) {
    moveTo(at.value + dt * MONTHS_PER_SECOND);
    if (at.value >= lastPoint.value) manual();
  }
  if (glide) {
    const { from, to, start } = glide;
    const k = Math.max(0, Math.min(1, (now - start) / 700));
    moveTo(from + (to - from) * (1 - (1 - k) ** 3), false);
    if (k === 1) glide = null;
  }
  let moving = false;
  if (!calm) {
    swing.forEach((s, i) => {
      s.speed += (-22 * Math.sin(s.angle) - 1.5 * s.speed) * dt;
      s.angle = Math.max(-0.42, Math.min(0.42, s.angle + s.speed * dt));
      // Neighbors bump instead of passing through each other.
      if (i > 0 && s.angle - swing[i - 1].angle < -0.13) {
        s.speed = swing[i - 1].speed = (s.speed + swing[i - 1].speed) / 2;
      }
      if (Math.abs(s.angle) < 0.002 && Math.abs(s.speed) < 0.01) s.angle = s.speed = 0;
      else moving = true;
      badges.value[i].style.transform = `rotate(${s.angle}rad)`;
    });
  }
  if (visible && !frame && (moving || playing.value || glide)) frame = requestAnimationFrame(tick);
}

let pointerX = null;
function brush(event) {
  if (calm || event.pointerType === "touch") return;
  if (pointerX !== null) {
    const push = Math.max(-40, Math.min(40, event.clientX - pointerX));
    badges.value.forEach((badge, i) => {
      const box = badge.getBoundingClientRect();
      if (Math.abs(event.clientX - box.left - box.width / 2) < box.width * 0.6) swing[i].speed -= push * 0.018;
    });
    wake();
  }
  pointerX = event.clientX;
}

let observer;
onMounted(() => {
  calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const today = new Date();
  thisMonth.value = today.getFullYear() * 12 + today.getMonth();
  at.value = lastPoint.value;
  ready.value = true;
  let greeted = false;
  observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) return;
    if (!greeted && !small()) swing.forEach((s, i) => (s.speed += i % 2 ? 0.7 : -0.7));
    greeted = true;
    wake();
  });
  observer.observe(root.value);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  cancelAnimationFrame(frame);
});
</script>

<template>
  <div ref="root" class="board">
    <div class="deck">
      <div class="bar">
        <div class="modes" role="group" :aria-label="t.modes">
          <button type="button" :aria-pressed="!playing" @click="manual">{{ t.manual }}</button>
          <button type="button" :aria-pressed="playing" @click="play">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l16 9-16 9z" /></svg>{{ t.play }}
          </button>
        </div>
        <div class="now">{{ label }}</div>
        <p>{{ current.role }}, {{ current.duration }}</p>
      </div>

      <div class="tracks">
        <div class="row years">
          <span />
          <div>
            <span v-for="y in yearMarks" :key="y" :style="{ left: `${percent(y * 12)}%` }">{{ y }}</span>
          </div>
        </div>
        <div v-for="row in board" :key="row.track" class="row">
          <span class="name">{{ t.tracks[row.track] }}</span>
          <div class="lane">
            <div
              v-for="clip in row.clips"
              :key="clip.i"
              :class="['clip', { on: clip.i === active, off: faded(clip.names) }]"
              :style="{ ...colors(clip.item), ...span(clip.item) }"
            >
              <svg v-for="logo in clip.logos" :key="logo.path" viewBox="0 0 24 24" aria-hidden="true"><path :d="logo.path" /></svg>
              <span v-if="clip.item.end - clip.item.start > (clip.logos.length ? 40 : 12)">{{ plural(clip.names.length, t.skill) }}</span>
            </div>
          </div>
        </div>
        <div class="rail">
          <i
            v-for="item in items"
            :key="item.start"
            :style="{ ...colors(item), ...span(item), '--m': item.end - item.start }"
          />
        </div>
        <div class="scrub">
          <div class="line" :style="{ left: `${percent(at)}%` }" />
          <input
            type="range"
            :min="first"
            :max="lastPoint"
            step="0.01"
            :value="at"
            :aria-label="t.monthLabel"
            :aria-valuetext="`${label}, ${current.role}`"
            @input="drag"
          />
        </div>
      </div>
    </div>

    <div class="badges" @pointermove="brush" @pointerleave="pointerX = null">
      <div
        v-for="i in items.map((_, n) => items.length - 1 - n)"
        :key="i"
        :ref="(el) => (badges[i] = el)"
        :class="['badge', { on: i === active, off: faded(items[i].skills.map((s) => s.name)) }]"
        :style="{
          ...colors(items[i]),
          '--x': `${items[i].look.x}%`,
          '--xs': `${items[i].look.xSmall}%`,
          '--h': `${items[i].look.drop}px`,
        }"
      >
        <span class="strap" />
        <span class="clasp" />
        <button type="button" :aria-pressed="i === active" @click="pick(i)">
          <b aria-hidden="true">HM</b>
          <span>
            <strong>{{ items[i].role }}</strong>
            <span class="when">{{ items[i].years }}</span>
            <span class="logos">
              <svg
                v-for="logo in items[i].logos.slice(0, 5)"
                :key="logo.path"
                :style="{ fill: logo.color, background: logo.back }"
                viewBox="0 0 24 24"
                aria-hidden="true"
              ><path :d="logo.path" /></svg>
            </span>
          </span>
        </button>
      </div>
    </div>

    <article ref="panel" class="panel" :style="colors(current)">
      <div :key="active" :class="{ enter: ready }">
        <h3 tabindex="-1">{{ current.role }}</h3>
        <p class="where">{{ current.company }}</p>
        <p class="where">{{ current.dates }}, {{ current.duration }}. {{ current.place }}.</p>
        <p class="about">{{ current.description }}</p>
        <ul class="points">
          <li v-for="point in current.points" :key="point.text">
            <strong v-if="point.label">{{ point.label }}</strong>{{ point.text }}
          </li>
        </ul>
        <ul class="skills">
          <li v-for="s in current.skills" :key="s.name">
            <button type="button" :aria-pressed="skill === s.name" @click="toggleSkill(s.name)">
              <span v-if="s.icon" class="tile">
                <svg :style="{ fill: s.icon.color, background: s.icon.back }" viewBox="0 0 24 24" aria-hidden="true"><path :d="s.icon.path" /></svg>
              </span>{{ s.name }}
            </button>
          </li>
        </ul>
      </div>
      <p class="vue">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M24 1.61h-9.94L12 5.16 9.94 1.61H0l12 20.78L24 1.61ZM12 14.08 5.16 2.27h4.43L12 6.41l2.41-4.14h4.43L12 14.08Z" /></svg>{{ t.builtWith }}
      </p>
    </article>
  </div>
</template>

<style scoped>
.board {
  --big: "Big Shoulders Display", Impact, sans-serif;
  --labels: 84px;
  container-type: inline-size;
  color: var(--text);
  font: 500 17px/1.45 Barlow, "Helvetica Neue", Arial, sans-serif;
}
.board svg { width: 17px; height: 17px; flex: none; fill: currentColor; }
.board :focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.board h3:focus { outline: 0; }

.deck { background: #17201a; color: #e9f2ea; }
.bar { display: flex; align-items: center; gap: 10px 24px; padding: 16px 20px; }
.modes { display: flex; border: 2px solid #fff; flex: none; }
.modes button { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px; font-weight: 700; }
.modes button:hover { text-decoration: underline; text-underline-offset: 4px; }
.modes [aria-pressed="true"] { background: #fff; color: #111; }
.modes svg { width: 14px; height: 14px; }
.modes :focus-visible { outline-color: #ffd23e; }
.now { font: 900 44px/1 var(--big); min-width: 178px; }
.bar p { font-weight: 600; }

.tracks { position: relative; }
.row { display: grid; grid-template-columns: var(--labels) minmax(0, 1fr); }
.row > .name { display: flex; align-items: center; padding: 0 6px 0 12px; font-weight: 700; font-size: 14.5px; line-height: 1.12; border-top: 1px solid #34423a; }
.years { height: 28px; font-size: 14px; font-weight: 600; }
.years > div { position: relative; }
.years div span { position: absolute; top: 3px; padding-left: 5px; border-left: 1px solid #7b8d80; line-height: 1.3; }
.lane { position: relative; height: 58px; border-top: 1px solid #34423a; }
.clip { position: absolute; top: 5px; bottom: 5px; display: flex; gap: 8px; align-items: center; padding-left: 8px; overflow: hidden; white-space: nowrap; border-right: 2px solid #17201a; background: var(--b); color: var(--f); font-weight: 700; font-size: 15px; filter: saturate(0.5) brightness(0.66); transition: filter 0.35s, opacity 0.3s; }
.clip.on { filter: none; }
.off { opacity: 0.38; }

.rail { position: relative; height: 22px; margin-left: var(--labels); }
.rail::before { content: ""; position: absolute; inset: 0 0 0 calc(var(--labels) * -1); background: #0d130f; }
.rail i { position: absolute; top: 0; bottom: 0; background: var(--b); color: var(--f); }
.rail i::after { content: ""; position: absolute; inset: auto 0 0; height: 9px; opacity: 0.55; background: repeating-linear-gradient(90deg, currentColor 0 1px, transparent 1px calc(100% / var(--m))); }

.scrub { position: absolute; inset: 0 0 0 var(--labels); z-index: 4; }
.scrub:has(:focus-visible) { outline: 3px solid #ffd23e; }
.line { position: absolute; top: 0; bottom: 0; width: 3px; margin-left: -1.5px; background: #ffd23e; pointer-events: none; }
.line::before { content: ""; position: absolute; left: -8px; top: 0; border: 9.5px solid transparent; border-top: 13px solid #ffd23e; }
.scrub input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: ew-resize; touch-action: pan-y; appearance: none; }
.scrub input::-webkit-slider-thumb { appearance: none; width: 1px; height: 200px; }
.scrub input::-moz-range-thumb { width: 1px; border: 0; }

.badges { --w: min(170px, 18.6cqi); position: relative; height: 410px; }
.badge { position: absolute; top: 0; left: calc(var(--x) - var(--w) / 2); width: var(--w); display: flex; flex-direction: column; align-items: center; transform-origin: 50% 0; transition: opacity 0.3s; }
.badge.on { z-index: 2; }
.strap { width: 20px; height: var(--h); background: var(--b); border-inline: 1px solid color-mix(in srgb, var(--text) 45%, transparent); transition: height 0.55s cubic-bezier(0.3, 1.3, 0.5, 1); }
.on > .strap { height: 104px; }
.clasp { z-index: 1; flex: none; width: 30px; height: 16px; margin: -3px 0 -8px; border: 4px solid var(--muted); }
.badge button { display: block; width: 100%; text-align: left; background: #fff; color: #161616; box-shadow: 0 10px 22px -12px rgba(0, 0, 0, 0.6); }
.badge button:focus-visible { outline-color: var(--text); }
.badge b { position: relative; display: block; height: 84px; background: var(--b); color: var(--f); font: 900 58px/88px var(--big); text-align: center; }
.badge b::before { content: ""; position: absolute; left: 50%; top: 8px; width: 40px; height: 8px; margin-left: -20px; border-radius: 4px; background: var(--bg); }
.badge button > span { display: flex; flex-direction: column; height: 162px; padding: 11px 12px; font-size: 15px; font-weight: 600; line-height: 1.2; }
.badge strong { font: 900 22px/0.98 var(--big); }
.badge button:hover strong { text-decoration: underline; text-underline-offset: 3px; }
.when { margin-top: 5px; }
.logos { display: flex; gap: 7px; margin-top: auto; }
.logos svg { width: 21px; height: 21px; }

.panel { min-height: 500px; padding: 32px 34px; display: flex; flex-direction: column; background: var(--b); color: var(--f); scroll-margin: 88px 0 24px; transition: background-color 0.35s, color 0.35s; }
.enter { animation: enter 0.45s cubic-bezier(0.2, 0.8, 0.2, 1); }
@keyframes enter { from { transform: translateY(22px); opacity: 0; } }
h3 { font: 900 46px/0.92 var(--big); text-wrap: balance; }
.where { font-weight: 700; margin-top: 2px; }
h3 + .where { margin-top: 10px; }
.about { margin-top: 14px; font-size: 18px; max-width: 60ch; }
.points { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px 28px; margin-top: 20px; font-size: 16px; line-height: 1.4; }
.points strong { display: block; font-size: 17px; font-weight: 800; }
.skills { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 22px; }
.skills button { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding: 3px 10px; text-align: left; font-weight: 700; font-size: 15px; line-height: 1.2; background: color-mix(in srgb, currentColor 13%, transparent); }
.tile { display: grid; place-items: center; flex: none; width: 24px; height: 24px; margin-left: -6px; background: #fff; }
.skills button:hover { background: color-mix(in srgb, currentColor 26%, transparent); }
.skills [aria-pressed="true"] { outline: 3px solid currentColor; outline-offset: -3px; }
.vue { display: flex; align-items: center; gap: 7px; margin-top: auto; padding-top: 22px; font-size: 15px; font-weight: 600; }

@container (max-width: 960px) {
  .badge strong { font-size: 20px; }
}
@container (max-width: 779px) {
  .bar { flex-wrap: wrap; padding: 14px; }
  .now { min-width: 0; }
  .bar p { width: 100%; min-height: 2.9em; }
  .row { grid-template-columns: 70px minmax(0, 1fr); }
  .row > .name { padding: 0 4px 0 6px; font-size: 13px; }
  .lane { height: 48px; }
  .clip { gap: 5px; padding-left: 5px; }
  .clip span, .clip svg:nth-child(n + 3) { display: none; }
  .rail { margin-left: 70px; }
  .rail::before { left: -70px; }
  .scrub { left: 70px; }
  /* All five badges stay in view; the panel below carries the full title. */
  .badges { --w: 18.4cqi; height: 216px; }
  .badge { left: calc(var(--xs) - var(--w) / 2); }
  .strap { width: 14px; height: calc(var(--h) * 0.6); }
  .on > .strap { height: 62px; }
  .clasp { width: 22px; height: 13px; border-width: 3px; }
  .badge b { height: 54px; font-size: 32px; line-height: 60px; }
  .badge b::before { width: 24px; height: 6px; margin-left: -12px; top: 6px; }
  .badge button > span { height: 54px; padding: 7px 4px; font-size: 13px; text-align: center; }
  .badge strong { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .logos { display: none; }
  .when { margin-top: 0; }
  .panel { min-height: 0; padding: 26px 20px; }
  h3 { font-size: 38px; }
  .points { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .enter { animation: none; }
}
</style>
