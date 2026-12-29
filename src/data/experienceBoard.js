// How the Experience section draws each role from portfolio.json (same order:
// newest first). Texts, dates and skills all come from portfolio.json.

// Panel color, text color, where the badge hangs (% of the board: wide / phone)
// and how long its lanyard is.
export const ROLE_LOOKS = [
  { bg: "#0b6b3a", fg: "#ffffff", x: 89.5, xSmall: 90, drop: 44 },
  { bg: "#4b2a86", fg: "#ffffff", x: 69.9, xSmall: 70, drop: 62 },
  { bg: "#d42a25", fg: "#ffffff", x: 50.2, xSmall: 50, drop: 36 },
  { bg: "#ff9d2e", fg: "#2b1300", x: 29.7, xSmall: 30, drop: 56 },
  { bg: "#c9e4ff", fg: "#06264a", x: 10.4, xSmall: 10, drop: 42 },
];

// Track of each skill, by its English name. Unlisted skills go to "frontend".
export const TRACKS = {
  leadership: [
    "Agile Methodologies",
    "Software Architecture",
    "Technical Leadership",
    "Scrum",
    "Team Mentoring",
    "Systems Engineering",
  ],
  backend: [
    "SignalR",
    ".NET Framework",
    "Azure DevOps Services",
    "Microsoft SQL Server",
    "RESTful Architecture",
    "C#",
  ],
  frontend: [],
  mobile: [
    "Mobile User Experience",
    "Mobile Application Development",
    "Usability Engineering",
  ],
};

export const trackOf = (skill) =>
  Object.keys(TRACKS).find((track) => TRACKS[track].includes(skill)) ?? "frontend";
