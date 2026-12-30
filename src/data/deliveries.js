// ---------------------------------------------------------------------------
// What the Projects section needs to draw one "delivery" per app, keyed by the
// GitHub repo name. Titles, links and ORDER come from portfolio.json: a project
// with an entry here gets a panel, one without goes to the "Also on GitHub" list.
//
// `commit`, `seconds` and `deliveredAt` are the last known deploy. The browser
// refreshes them from GitHub's public API (see scripts/projectLines.js), so they
// only show when that request fails.
// ---------------------------------------------------------------------------

export const DELIVERIES = {
  sudoku: {
    art: "sudoku",
    colors: { bg: "#dc2c27", fg: "#ffffff", line: "#dc2c27" },
    stack: ["React 19", "Astro 7", "JavaScript"],
    commit: "a5ca7ea",
    seconds: 21,
    deliveredAt: "2026-12-29T06:48:44Z",
    summary: {
      en: "Puzzles with exactly one solution, and hints that explain the next move.",
      es: "Sudokus con una única solución y pistas que explican la siguiente jugada.",
    },
  },
  focusstudio: {
    art: "focus",
    colors: { bg: "#ff9d2e", fg: "#2b1300", line: "#f07800" },
    stack: ["Vue 3", "Pinia 3", "VueUse 14", "Tailwind CSS 4", "Vite 8"],
    commit: "b671d65",
    seconds: 17,
    deliveredAt: "2026-12-29T06:48:58Z",
    summary: {
      en: "A Pomodoro timer that counts each session towards the task you picked.",
      es: "Un temporizador Pomodoro que suma cada sesión a la tarea que elegiste.",
    },
  },
  scrumer: {
    art: "scrumer",
    colors: { bg: "#0b6b3a", fg: "#ffffff", line: "#19a65c" },
    stack: ["React 19", "Zustand 5", "dnd-kit 6", "Tailwind CSS 4", "Vite 8"],
    commit: "154d03d",
    seconds: 20,
    deliveredAt: "2026-12-29T06:49:15Z",
    summary: {
      en: "A whole Scrum sprint, from backlog to retrospective, with a drag-and-drop board.",
      es: "Un sprint de Scrum completo, del backlog a la retrospectiva, con un tablero para arrastrar tareas.",
    },
  },
  regexlab: {
    art: "regex",
    colors: { bg: "#4b2a86", fg: "#ffffff", line: "#8a4fe0" },
    stack: ["Vue 3", "Pinia 3", "VueUse 14", "Tailwind CSS 4", "Vite 8"],
    commit: "6a1163a",
    seconds: 25,
    deliveredAt: "2026-12-29T06:49:42Z",
    summary: {
      en: "See what a pattern matches while you type it, with groups and explanations.",
      es: "Mira qué encuentra un patrón mientras lo escribes, con grupos y explicaciones.",
    },
  },
  "ops-console": {
    art: "ops",
    colors: { bg: "#c9e4ff", fg: "#06264a", line: "#1f74dd" },
    stack: ["Ext JS 6.2", "JavaScript", "Vite 6"],
    commit: "ae0f4c4",
    seconds: 23,
    deliveredAt: "2026-12-29T06:49:55Z",
    summary: {
      en: "A service health grid with grouping, filters, incident details and CSV export.",
      es: "Una tabla con el estado de los servicios: grupos, filtros, detalle de incidentes y exportación a CSV.",
    },
  },
  "particle-studio": {
    art: "particle",
    colors: { bg: "#07282b", fg: "#7df0e2", line: "#16b3a4" },
    stack: ["JavaScript", "Canvas", "Tailwind CSS 4", "Vite 8"],
    commit: "ec7b7da",
    seconds: 24,
    deliveredAt: "2026-12-29T06:50:12Z",
    summary: {
      en: "Linked particles that follow or avoid your mouse, saved as a PNG.",
      es: "Partículas enlazadas que siguen o esquivan el ratón y se guardan como PNG.",
    },
  },
  "sky-finder": {
    art: "sky",
    colors: { bg: "#c0dd97", fg: "#04342c", line: "#0f8a69" },
    stack: ["Vue 3", "Canvas", "PWA", "Vitest 5", "Vite 8"],
    branch: "main",
    commit: "13ecb63",
    seconds: 36,
    deliveredAt: "2026-12-16T01:51:40Z",
    summary: {
      en: "Hold your phone up to the sky and it names the constellations in front of you.",
      es: "Apunta el teléfono al cielo y te dice qué constelaciones tienes enfrente.",
    },
  },
};

// Branch that deploys, for the repos that don't say another one above.
export const DEPLOY_BRANCH = "master";

export const repoName = (repoUrl) =>
  repoUrl?.replace(/\/$/, "").split("/").pop() ?? "";

export const formatDelivered = (iso, htmlLang) =>
  new Intl.DateTimeFormat(htmlLang, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "America/Guatemala",
  }).format(new Date(iso));
