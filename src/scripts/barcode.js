// Code 39 barcode of a commit hash, drawn as SVG bars. Used at build time and
// in the browser when a newer deploy is found.
const CODE39 = {
  0: "nnnwwnwnn",
  1: "wnnwnnnnw",
  2: "nnwwnnnnw",
  3: "wnwwnnnnn",
  4: "nnnwwnnnw",
  5: "wnnwwnnnn",
  6: "nnwwwnnnn",
  7: "nnnwnnwnw",
  8: "wnnwnnwnn",
  9: "nnwwnnwnn",
  A: "wnnnnwnnw",
  B: "nnwnnwnnw",
  C: "wnwnnwnnn",
  D: "nnnnwwnnw",
  E: "wnnnwwnnn",
  F: "nnwnwwnnn",
  "*": "nwnnwnwnn",
};

export function barcode(text) {
  let x = 0;
  let bars = "";
  for (const char of `*${text.toUpperCase()}*`) {
    [...CODE39[char]].forEach((size, i) => {
      const width = size === "w" ? 3 : 1;
      if (i % 2 === 0) bars += `<rect x="${x}" width="${width}" height="40"/>`;
      x += width;
    });
    x++;
  }
  return `<svg viewBox="0 0 ${x - 1} 40" preserveAspectRatio="none" fill="#111" aria-hidden="true">${bars}</svg>`;
}
