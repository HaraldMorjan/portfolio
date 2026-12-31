// The glass layers behind the photo in the hero. Layer 0 is the photo, layers
// 1 to 5 belong to the badges in portfolio.json (same order), and layer 6 to
// the "technologies" number.
import { careerStart } from "./careerYears.js";

export const ROLES_LAYER = 1;
export const STACK_LAYER = 6;

const monthOf = (text, today) => {
  const date = /present/i.test(text) ? today : new Date(Date.parse(`${text.trim()} 1`));
  return date.getFullYear() * 12 + date.getMonth();
};

// Where each role starts and how long it lasts, in % of the whole career.
// Needs the English periods, such as "Jan 2019 - Dec 2021".
export function roleBars(experience, today = new Date()) {
  const whole = today.getFullYear() * 12 + today.getMonth() - careerStart;
  return experience.map(({ period }) => {
    const [from, to] = period.split(/\s*[-\u2013]\s*/).map((text) => monthOf(text, today));
    return {
      left: ((from - careerStart) / whole) * 100,
      width: Math.max(3, ((to - from) / whole) * 100),
    };
  });
}

// The first two categories by name, and everything else as "tools".
export function stackGroups(techStack, toolsLabel) {
  const [front, back, ...rest] = techStack;
  return [
    { name: front.category, items: front.items },
    { name: back.category, items: back.items },
    { name: toolsLabel, items: rest.flatMap((group) => group.items) },
  ];
}

export const PAGE_TREE = ["Nav", "Hero", "About", "TechStack", "Projects", "Experience", "Contact", "Footer"];

export const REACT_CODE = `function Hero({ me }) {
  return (
    <section>
      <Line />
      <Photo of={me} />
      <h1>{me.name}</h1>
      <Badges of={me} />
      <Stats of={me} />
    </section>
  );
}`;

export const SQL_CODE = `var roles = await db.Roles
  .Where(r => r.Person
    == "Harald Morjan")
  .OrderByDescending(
    r => r.Start)
  .Select(r => new {
    r.Title,
    r.Start,
    r.End
  })
  .ToListAsync();`;

// Splits code into plain text, strings and keywords, to color them.
export function codeParts(code) {
  return code
    .split(/("[^"]*"|\b(?:function|return|var|await|new)\b)/)
    .filter(Boolean)
    .map((text) => ({
      text,
      kind: text.startsWith('"') ? "string" : /^(function|return|var|await|new)$/.test(text) ? "keyword" : undefined,
    }));
}
