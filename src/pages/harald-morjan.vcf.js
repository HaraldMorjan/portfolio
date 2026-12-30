import { vcard } from "../data/contactDetails.js";

export const GET = () => new Response(vcard, { headers: { "Content-Type": "text/vcard; charset=utf-8" } });
