// What the Tech Stack section needs besides portfolio.json: where each
// technology is plugged in, and how the ones without a logo look.
//
// A cable end is one of:
//   - the GitHub repo name of a project in portfolio.json
//   - "live": every project with a live page
//   - "role:N": position of the job in portfolio.json (0 is the newest)
//   - "site": this website, "other": work that isn't listed on the page

export const LINKS = {
  Astro: ["sudoku", "toolbox", "site", "role:0"],
  React: ["sudoku", "scrumer", "toolbox", "site", "role:2"],
  ExtJS: ["ops-console", "role:2"],
  Vue: ["focusstudio", "regexlab", "sky-finder", "site", "role:0"],
  JavaScript: ["live", "toolbox", "site", "role:1", "role:2", "role:3"],
  TypeScript: ["toolbox", "site"],
  "Tailwind CSS": ["focusstudio", "scrumer", "regexlab", "toolbox", "site"],
  Markdown: ["toolbox", "site"],
  "Material UI": ["toolbox"],
  "C#": ["role:1"],
  "Express.js": ["toolbox"],
  LINQ: ["role:0", "role:1"],
  ".NET": ["role:0", "role:1"],
  ".NET Core": ["role:0", "role:1"],
  "Node.js": ["toolbox", "site"],
  Firebase: ["other"],
  MongoDB: ["other"],
  MySQL: ["other"],
  "SQL Server": ["role:0", "role:1"],
  "Socket.IO": ["toolbox"],
  SignalR: ["role:0"],
  GitHub: ["live", "toolbox", "site"],
  "Azure DevOps": ["role:0"],
  "GitHub Actions": ["live", "site"],
  Cloudflare: ["live", "site"],
  Hostgator: ["other"],
  Dondominio: ["site"],
  Claude: ["sudoku", "focusstudio", "particle-studio", "site"],
  Cursor: ["role:0"],
};

// Technologies drawn as a word on a colored label instead of a logo.
export const WORD_STICKERS = {
  "C#": "#68217A",
  LINQ: "#512BD4",
  ".NET Core": "#512BD4",
  "SQL Server": "#CC2927",
  SignalR: "#512BD4",
  "Azure DevOps": "#0078D4",
  Hostgator: "#FFCF00",
  Dondominio: "#1D4F91",
};

// Categories (English name) lined up on the first side of the cables view.
// The rest go on the other side.
export const FIRST_SIDE = ["Frontend", "AI tools", "DevOps", "Delivery"];
