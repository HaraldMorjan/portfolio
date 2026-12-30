// What the business card, its QR code and the contact file share.
import QRCode from "qrcode";
import { getPortfolio } from "./portfolio.js";
import { DEFAULT_LANG } from "./i18n.js";

const { profile, socials } = getPortfolio(DEFAULT_LANG);
const link = (label) => socials.find((social) => social.label === label)?.href ?? "";
const [firstName, ...lastNames] = profile.name.split(" ");
const lastName = lastNames.join(" ");

export const SITE = "https://hmorjan.dev";
export const email = link("Email").replace(/^mailto:/, "");
export const github = link("GitHub");
export const linkedin = link("LinkedIn");

export const vcard = [
  "BEGIN:VCARD",
  "VERSION:3.0",
  `N:${lastName};${firstName};;;`,
  `FN:${profile.name}`,
  `TITLE:${profile.role}`,
  `EMAIL;TYPE=INTERNET:${email}`,
  `URL:${SITE}`,
  `URL:${linkedin}`,
  "END:VCARD",
  "",
].join("\r\n");

// MECARD is a shorter format than vCard, so the squares of the code are bigger.
export function contactQr() {
  const text = `MECARD:N:${lastName},${firstName};EMAIL:${email};URL:${SITE};;`;
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: "L" }).modules;
  let path = "";
  data.forEach((dark, i) => {
    if (dark) path += `M${i % size} ${Math.floor(i / size)}h1v1h-1z`;
  });
  return { size, path };
}
