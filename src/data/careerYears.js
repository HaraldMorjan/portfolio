// Whole years since the first role in portfolio.json. The page is built once, so
// ExperienceContent.astro refreshes every [data-years-since] with today's date.
import { getPortfolio } from "./portfolio.js";
import { DEFAULT_LANG } from "./i18n.js";

const [firstMonth] = getPortfolio(DEFAULT_LANG).experience.at(-1).period.split(/\s*[-\u2013]\s*/);
const start = new Date(Date.parse(`${firstMonth} 1`));

export const careerStart = start.getFullYear() * 12 + start.getMonth();

export function careerYears(today = new Date()) {
  return Math.floor((today.getFullYear() * 12 + today.getMonth() - careerStart + 1) / 12);
}

// Fills in "{years}" in texts such as "{years}+ yrs experience".
export const withYears = (text) => text.replace("{years}", String(careerYears()));
