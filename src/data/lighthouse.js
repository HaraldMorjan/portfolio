// ---------------------------------------------------------------------------
// Lighthouse scores shown in the footer and in the developer view's terminal.
//
// These are REAL numbers from Google's PageSpeed Insights, desktop tab. To
// refresh them, open the link that reportUrl() returns and copy the four scores
// and the date below.
// ---------------------------------------------------------------------------

export const lighthouse = {
  scores: {
    performance: 100,
    accessibility: 100,
    bestPractices: 100,
    seo: 100,
  },
  // Where/when/how it was measured (shown as a caption).
  formFactor: "desktop",
  measuredAt: "2026-12-30",
  // The deployed URL audited (used to build the live report link).
  siteUrl: "https://hmorjan.dev",
  // Optional hard override for the report link. When empty, a live PageSpeed
  // Insights analysis link is generated from siteUrl + formFactor.
  reportUrl: "",
};

// Live PageSpeed Insights analysis link for the audited URL — lets visitors
// re-run the audit themselves against the deployed site.
export function reportUrl() {
  if (lighthouse.reportUrl) return lighthouse.reportUrl;
  const params = new URLSearchParams({
    url: lighthouse.siteUrl,
    form_factor: lighthouse.formFactor || "desktop",
  });
  return `https://pagespeed.web.dev/analysis?${params.toString()}`;
}

// Lighthouse's own threshold colors: ≥90 green, 50–89 orange, <50 red.
export function scoreColor(score) {
  if (score >= 90) return "#0cce6b";
  if (score >= 50) return "#ffa400";
  return "#ff4e42";
}
