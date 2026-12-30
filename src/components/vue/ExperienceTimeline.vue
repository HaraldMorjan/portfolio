<script setup>
// Career timeline played on a mixing console, with one channel per kind of
// work. Each role hangs from its own months as a staff badge. The motorised
// faders show the share of the role's skills in each kind of work.
// Manual mode: drag the line, pick a badge or push a fader. Play mode: the line
// travels from the first role to today by itself.
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps({
  roles: { type: Array, required: true }, // newest first
  tracks: { type: Array, required: true }, // [{ id, color }]
  strings: { type: Object, required: true },
  builtAt: { type: Number, required: true }, // month count: year * 12 + month
});
const t = props.strings;
const MONTHS_PER_SECOND = 14;
const LEDS = 16;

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
    return skills.length ? [{ i, item, skills, key: `${track}-${i}`, names: skills.map((s) => s.name) }] : [];
  });
const board = computed(() => props.tracks.map(({ id, color }) => ({ track: id, color, clips: clips(id) })));
// Share of each role's skills per channel: mix[role][channel], from 0 to 1.
const mix = props.roles.map((role) =>
  props.tracks.map(({ id }) => role.skills.filter((s) => s.track === id).length / role.skills.length),
);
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
const channels = computed(() =>
  props.tracks.map(({ id, color }, i) => {
    const skills = current.value.skills.filter((s) => s.track === id);
    return {
      id,
      color,
      skills,
      share: Math.round(mix[active.value][i] * 100),
      count: skills.length ? `${skills.length} ${t.of} ${plural(current.value.skills.length, t.skill)}` : t.noSkills,
    };
  }),
);
const faded = (names) => skill.value && !names.includes(skill.value);
const toggleSkill = (name) => (skill.value = skill.value === name ? "" : name);

const root = ref(null);
const panel = ref(null);
const badges = ref([]);
const knobs = ref([]);
const meters = ref([]);
const shown = ref({}); // how many skill names fit in each timeline block
let calm = false;
let glide = null;
let frame = 0;
let before = 0;
let visible = false;
const swing = props.roles.map(() => ({ angle: 0, speed: 0 }));
const small = () => root.value.clientWidth < 780;

// Each block on the timeline shows the skill names that fit and counts the rest.
function fitNames() {
  const GAP = 12;
  const MORE = 24;
  const fits = {};
  for (const el of root.value.querySelectorAll(".fit")) {
    const widths = [...el.querySelectorAll(".item")].map((item) => item.offsetWidth);
    const room = el.clientWidth;
    let count = 0;
    let used = 0;
    while (count < widths.length) {
      const next = used + widths[count] + (count ? GAP : 0);
      if (next + (count < widths.length - 1 ? GAP + MORE : 0) > room) break;
      used = next;
      count++;
    }
    fits[el.dataset.clip] = count || (room > 50 ? 1 : 0);
  }
  shown.value = fits;
}

// --- faders -----------------------------------------------------------------
const fader = props.tracks.map((_, i) => ({ at: mix[0][i], speed: 0, level: mix[0][i], lit: -1 }));
let held = null; // the fader in the visitor's hand

function drawFaders(dt, time) {
  fader.forEach((f, i) => {
    const target = mix[active.value][i];
    if (held?.i !== i) {
      if (calm) f.at = target;
      else {
        f.speed += ((target - f.at) * 95 - f.speed * 15) * dt;
        f.at = Math.max(0, Math.min(1, f.at + f.speed * dt));
      }
    }
    const knob = knobs.value[i];
    const travel = knob.parentNode.clientHeight - knob.offsetHeight;
    knob.style.transform = `translateY(${(1 - f.at) * travel}px)`;
    // The meter breathes a little under the fader, like a real one.
    const loud = calm ? 0.95 : 0.88 + 0.12 * Math.sin(time * 7.3 + i * 2) * Math.sin(time * 3.1 + i);
    const level = f.at < 0.02 ? 0 : f.at * loud;
    f.level += (level - f.level) * (calm ? 1 : Math.min(1, dt * 14));
    const lit = Math.round(f.level * LEDS);
    if (lit === f.lit) return;
    f.lit = lit;
    [...meters.value[i].children].forEach((led, n) => led.classList.toggle("lit", n < lit));
  });
}
function hold(event, i) {
  event.currentTarget.setPointerCapture(event.pointerId);
  held = { i, y: event.clientY, from: fader[i].at, travel: event.currentTarget.parentNode.clientHeight - event.currentTarget.offsetHeight };
  wake();
}
function push(event, i) {
  if (held?.i !== i) return;
  fader[i].at = Math.max(0, Math.min(1, held.from - (event.clientY - held.y) / held.travel));
}
// Letting go takes the timeline to the role with the closest mix.
function release(i) {
  if (held?.i !== i) return;
  const { from } = held;
  const { at } = fader[i];
  held = null;
  fader[i].speed = 0;
  if (Math.abs(at - from) <= 0.03) return;
  const off = (role) => Math.abs(mix[role][i] - at);
  let best = active.value;
  mix.forEach((_, role) => {
    if (off(role) < off(best) - 0.02) best = role;
  });
  if (best !== active.value) pick(best, false);
}
function step(event, i) {
  const up = event.key === "ArrowUp" || event.key === "ArrowRight";
  if (!up && event.key !== "ArrowDown" && event.key !== "ArrowLeft") return;
  event.preventDefault();
  const now = mix[active.value][i];
  const next = mix
    .map((channel, role) => ({ role, gap: up ? channel[i] - now : now - channel[i] }))
    .filter(({ gap }) => gap > 0.01)
    .sort((a, b) => a.gap - b.gap)[0];
  if (next) pick(next.role, false);
}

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
async function pick(i, go = true) {
  manual();
  activate(i);
  const item = items.value[i];
  const to = (item.start + item.end) / 2;
  if (calm) moveTo(to, false);
  else glide = { from: at.value, to, start: performance.now() };
  wake();
  if (!go) return;
  await nextTick();
  panel.value.querySelector("h3").focus({ preventScroll: true });
  const fits = panel.value.offsetHeight < innerHeight - 120;
  panel.value.scrollIntoView({ block: fits ? "nearest" : "start", behavior: calm ? "auto" : "smooth" });
}

// --- motion: runs only while the section is on screen --------------------------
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
  drawFaders(dt, now / 1000);
  if (!calm) {
    swing.forEach((s, i) => {
      s.speed += (-22 * Math.sin(s.angle) - 1.5 * s.speed) * dt;
      s.angle = Math.max(-0.42, Math.min(0.42, s.angle + s.speed * dt));
      // Neighbors bump instead of passing through each other.
      if (i > 0 && s.angle - swing[i - 1].angle < -0.13) {
        s.speed = swing[i - 1].speed = (s.speed + swing[i - 1].speed) / 2;
      }
      if (Math.abs(s.angle) < 0.002 && Math.abs(s.speed) < 0.01) s.angle = s.speed = 0;
      badges.value[i].style.transform = `rotate(${s.angle}rad)`;
    });
  }
  if (visible && !frame && (!calm || playing.value || held)) frame = requestAnimationFrame(tick);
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
let resizer;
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
  resizer = new ResizeObserver(fitNames);
  resizer.observe(root.value);
  document.fonts?.ready.then(() => root.value && fitNames());
});
onBeforeUnmount(() => {
  observer?.disconnect();
  resizer?.disconnect();
  cancelAnimationFrame(frame);
});
</script>

<template>
  <div ref="root" class="board">
    <div class="deck">
      <div class="console">
        <div class="desk">
          <div class="screen">
            <div class="now">{{ label }}</div>
            <p><b>{{ current.role }}</b>{{ current.dates }}<br />{{ current.duration }}</p>
          </div>
          <div class="modes" role="group" :aria-label="t.modes">
            <button type="button" :aria-pressed="!playing" @click="manual">{{ t.manual }}</button>
            <button type="button" :aria-pressed="playing" @click="play">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3l16 9-16 9z" /></svg>{{ t.play }}
            </button>
          </div>
        </div>
        <div class="channels">
          <div v-for="(channel, i) in channels" :key="channel.id" class="channel" :style="{ '--c': channel.color }">
            <div class="slot">
              <i class="scale" />
              <i
                :ref="(el) => (knobs[i] = el)"
                class="knob"
                role="slider"
                tabindex="0"
                aria-orientation="vertical"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-label="t.tracks[channel.id]"
                :aria-valuenow="channel.share"
                :aria-valuetext="channel.count"
                @pointerdown.prevent="hold($event, i)"
                @pointermove="push($event, i)"
                @pointerup="release(i)"
                @pointercancel="held = null"
                @keydown="step($event, i)"
              />
              <span :ref="(el) => (meters[i] = el)" class="meter"><i v-for="n in LEDS" :key="n" /></span>
            </div>
            <div>{{ t.tracks[channel.id] }}<small>{{ channel.count }}</small></div>
            <div :key="active" class="names">
              <button
                v-for="s in channel.skills"
                :key="s.name"
                type="button"
                :title="s.name"
                :aria-label="s.name"
                :aria-pressed="skill === s.name"
                @click="toggleSkill(s.name)"
              >
                <svg v-if="s.icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="s.icon.path" /></svg>{{ s.short }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <div class="tracks">
        <div class="row years">
          <span />
          <div>
            <span v-for="y in yearMarks" :key="y" :style="{ left: `${percent(y * 12)}%` }">{{ y }}</span>
          </div>
        </div>
        <div v-for="row in board" :key="row.track" class="row">
          <span class="name" :style="{ '--c': row.color }">{{ t.tracks[row.track] }}</span>
          <div class="lane">
            <div
              v-for="clip in row.clips"
              :key="clip.i"
              :class="['clip', { on: clip.i === active, off: faded(clip.names) }]"
              :style="{ ...colors(clip.item), ...span(clip.item) }"
            >
              <div class="fit" :data-clip="clip.key">
                <span v-for="(s, n) in clip.skills" :key="s.name" :class="['item', { logo: s.icon, cut: n >= (shown[clip.key] ?? 99) }]">
                  <svg v-if="s.icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="s.icon.path" /></svg><b>{{ s.short }}</b>
                </span>
                <span v-if="shown[clip.key] && shown[clip.key] < clip.skills.length" class="more">+{{ clip.skills.length - shown[clip.key] }}</span>
              </div>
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
        <div class="groups">
          <div v-for="channel in channels.filter((c) => c.skills.length)" :key="channel.id">
            <h4>{{ t.tracks[channel.id] }}</h4>
            <ul class="skills">
              <li v-for="s in channel.skills" :key="s.name">
                <button type="button" :aria-pressed="skill === s.name" @click="toggleSkill(s.name)">
                  <span v-if="s.icon" class="tile">
                    <svg :style="{ fill: s.icon.color, background: s.icon.back }" viewBox="0 0 24 24" aria-hidden="true"><path :d="s.icon.path" /></svg>
                  </span>{{ s.name }}
                </button>
              </li>
            </ul>
          </div>
        </div>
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
  --labels: 112px;
  container-type: inline-size;
  color: var(--text);
  font: 500 17px/1.45 Barlow, "Helvetica Neue", Arial, sans-serif;
}
.board svg { width: 17px; height: 17px; flex: none; fill: currentColor; }
.board :focus-visible { outline: 3px solid currentColor; outline-offset: 3px; }
.board h3:focus { outline: 0; }

.deck { background: #17201a; color: #e9f2ea; border-radius: 10px 10px 0 0; overflow: hidden; }
.console { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 26px; padding: 22px 26px 18px 24px; background: linear-gradient(#323934, #1f2521); box-shadow: inset 0 1px #ffffff2b, inset 0 -2px #0009; }
.console :focus-visible { outline-color: #ffd23e; }
.desk { display: flex; flex-direction: column; }
.screen { flex: 1; padding: 16px 18px; background: #08170d; color: #a8f0b4; border-radius: 5px; box-shadow: inset 0 3px 12px #000, 0 1px #ffffff1f; font-size: 17px; font-weight: 600; line-height: 1.4; }
.now { margin-bottom: 14px; font: 900 52px/0.95 var(--big); color: #d5ffd8; white-space: nowrap; }
.screen b { display: block; margin-bottom: 10px; font-size: 21px; font-weight: 700; line-height: 1.2; color: #d5ffd8; }
.modes { display: flex; gap: 10px; margin-top: 16px; }
.modes button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 50px; font-weight: 700; color: #fff; border-radius: 6px; background: linear-gradient(#4b534e, #363d39); box-shadow: 0 4px 0 #0c0f0d, inset 0 1px #ffffff33; }
.modes button:hover { background: #59625c; }
.modes button[aria-pressed="true"] { translate: 0 3px; background: #ffd23e; color: #1a1500; box-shadow: 0 1px 0 #0c0f0d, 0 0 22px #ffd23e44; }
.modes svg { width: 14px; height: 14px; }

.channels { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
.channel { text-align: center; font-size: 15.5px; font-weight: 700; line-height: 1.2; }
.channel small { display: block; font-size: 14px; font-weight: 500; color: #b9c4bc; }
.slot { position: relative; height: 150px; margin-bottom: 9px; }
.slot::before { content: ""; position: absolute; left: calc(50% - 13px); top: 4px; bottom: 4px; width: 8px; border-radius: 4px; background: #060807; box-shadow: 0 1px #ffffff26; }
.scale { position: absolute; left: calc(50% - 50px); top: 24px; bottom: 24px; width: 28px; background: repeating-linear-gradient(#7b857e 0 1px, transparent 1px 10.1px); }
.knob { position: absolute; left: calc(50% - 38px); top: 0; width: 58px; height: 48px; border-radius: 5px; background: linear-gradient(#565e59, #3b423e 18%, #2b312d 46%, #f4f7f4 47% 53%, #2b312d 54%, #414844 82%, #20251f); box-shadow: 0 9px 12px #000a, inset 0 1px #ffffff40; cursor: grab; touch-action: none; will-change: transform; }
.knob:active { cursor: grabbing; }
.meter { position: absolute; right: calc(50% - 54px); top: 5px; bottom: 5px; width: 13px; display: flex; flex-direction: column-reverse; gap: 3px; }
.meter i { flex: 1; border-radius: 1px; background: #101511; transition: none; }
.meter .lit { background: var(--c); }
.names { display: flex; flex-wrap: wrap; justify-content: center; align-content: flex-start; gap: 4px; height: 136px; margin-top: 10px; animation: names 0.3s; }
.names button { display: inline-flex; align-items: center; gap: 5px; height: 24px; padding: 0 6px; font-size: 13.5px; font-weight: 600; white-space: nowrap; border-radius: 4px; background: #0d130f; color: #eef5ef; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 55%, transparent); }
.names button:hover { box-shadow: inset 0 0 0 2px var(--c); }
.names button[aria-pressed="true"] { background: var(--c); color: #111; }
.names svg { width: 14px; height: 14px; }
@keyframes names { from { transform: translateY(-6px); opacity: 0; } }

.tracks { position: relative; }
.row { display: grid; grid-template-columns: var(--labels) minmax(0, 1fr); }
.row > .name { display: flex; align-items: center; padding: 0 6px 0 12px; font-weight: 700; font-size: 14.5px; line-height: 1.12; border-top: 1px solid #34423a; }
.row > .name::before { content: ""; flex: none; width: 9px; height: 9px; margin-right: 8px; border-radius: 50%; background: var(--c); }
.years { height: 28px; font-size: 14px; font-weight: 600; }
.years > div { position: relative; }
.years div span { position: absolute; top: 3px; padding-left: 5px; border-left: 1px solid #7b8d80; line-height: 1.3; }
.lane { position: relative; height: 36px; border-top: 1px solid #34423a; }
.clip { position: absolute; top: 3px; bottom: 3px; overflow: hidden; border-right: 2px solid #17201a; background: var(--b); color: var(--f); font-weight: 700; font-size: 13.5px; filter: saturate(0.5) brightness(0.66); transition: filter 0.35s, opacity 0.3s; }
.fit { display: flex; align-items: center; gap: 12px; height: 100%; margin: 0 4px 0 8px; overflow: hidden; white-space: nowrap; }
.item { display: flex; align-items: center; gap: 5px; flex: none; }
.item b { font-weight: inherit; }
.item svg { width: 15px; height: 15px; }
.cut { order: 2; visibility: hidden; }
.more { order: 1; }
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
.groups { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px 28px; margin-top: 24px; }
.groups h4 { font-size: 17px; font-weight: 800; }
.skills { display: flex; flex-wrap: wrap; gap: 7px; margin-top: 8px; }
.skills button { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding: 3px 10px; text-align: left; font-weight: 700; font-size: 15px; line-height: 1.2; background: color-mix(in srgb, currentColor 13%, transparent); }
.tile { display: grid; place-items: center; flex: none; width: 24px; height: 24px; margin-left: -6px; background: #fff; }
.skills button:hover { background: color-mix(in srgb, currentColor 26%, transparent); }
.skills [aria-pressed="true"] { outline: 3px solid currentColor; outline-offset: -3px; }
.vue { display: flex; align-items: center; gap: 7px; margin-top: auto; padding-top: 22px; font-size: 15px; font-weight: 600; }

@container (max-width: 960px) {
  .badge strong { font-size: 20px; }
  /* No room for the names under the faders: the role text lists them all. */
  .names { display: none; }
  .screen { min-height: 230px; }
}
@container (max-width: 779px) {
  .console { grid-template-columns: minmax(0, 1fr); gap: 20px; padding: 16px 12px; }
  .screen { min-height: 190px; }
  .now { margin-bottom: 8px; font-size: 50px; }
  .screen b { margin-bottom: 3px; font-size: 18px; }
  .channels { gap: 4px; }
  .channel { font-size: 14px; }
  .channel small { font-size: 13px; }
  .slot { height: 170px; }
  .scale { display: none; }
  .knob { left: calc(50% - 34px); width: 50px; }
  .meter { right: calc(50% - 40px); width: 11px; }
  .row { grid-template-columns: 92px minmax(0, 1fr); }
  .row > .name { padding: 0 4px 0 8px; font-size: 13px; }
  .row > .name::before { margin-right: 6px; }
  .lane { height: 38px; }
  .fit { gap: 5px; margin: 0 0 0 5px; }
  .item b, .item:not(.logo), .more { display: none; }
  .cut { order: 0; visibility: visible; }
  .rail { margin-left: 92px; }
  .rail::before { left: -92px; }
  .scrub { left: 92px; }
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
  .points, .groups { grid-template-columns: minmax(0, 1fr); }
}
@media (prefers-reduced-motion: reduce) {
  .enter, .names { animation: none; }
}
</style>
