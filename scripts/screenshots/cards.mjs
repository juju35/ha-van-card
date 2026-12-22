// Renders the van cards with mock data, and saves the README screenshots.
// Usage: npm install && npm run build && node scripts/screenshots/cards.mjs
// Renders van-camper, van-boat, van-leaving, van-low, van-dragging, van-narrow, van-mini-camper, van-mini-sailing and
// van-mini-zoom, each with its -dark twin (the GIFs: animations.mjs).
import { pair, shoot } from "./harness.mjs";
import { pageScript, setup } from "./mock.mjs";

// Stills: animations: false stills the header, so a capture only changes when the card does.
const still = (file, s) => pair(file, { ...s, config: { animations: false, ...s.config } });
await shoot({
  prefix: "van",
  tag: "van-card",
  shots: [
    ...still("camper", { scene: "van" }),
    ...still("boat", { scene: "boat" }),
    ...still("leaving", { scene: "van", open: '[data-fold="leave"]' }),
    ...still("low", { scene: "low" }),
    ...still("dragging", { scene: "dragging" }),
    ...still("narrow", { scene: "van", width: 300 }),
  ],
  setup,
  ws: pageScript(),
});
await shoot({
  prefix: "van-mini",
  tag: "van-mini-card",
  shots: [
    ...still("camper", { scene: "van" }),
    ...still("sailing", { scene: "sailing" }),
    ...still("zoom", { scene: "van", open: '.zoom', zoom: true }),
  ],
  setup,
  ws: pageScript(),
});
