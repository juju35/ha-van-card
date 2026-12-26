import assert from "node:assert/strict";
import { test } from "node:test";
import { DAY, HOUR, NOW, setup } from "../scripts/screenshots/mock.mjs";
import { fakeNode, load } from "./load.mjs";

const x = load({ now: NOW });
const { cards } = x;
const json = (v) => JSON.parse(JSON.stringify(v));
const settle = () => new Promise((r) => setTimeout(r, 0));
const st = (entity_id, state, attributes = {}) => ({ entity_id, state: String(state), attributes, last_changed: new Date(NOW).toISOString() });

// The mock home of a scene, its recorder answering, its calls recorded.
const home = (scene, over = {}) => {
  const { hass, config } = setup({ scene });
  const calls = [];
  const h = { ...hass, themes: { darkMode: false }, calls, callService: async (...a) => calls.push(a), ...over };
  h.callWS = async (msg) => (msg.type === "history/history_during_period" ? hass.__ws.history : {});
  return { hass: h, config };
};
// A card whose shadow root answers every selector with a node; the recorder's answers in.
const make = async (tag, scene, over = {}, more = {}) => {
  const { hass, config } = home(scene, more);
  const card = new cards[tag]();
  card.attachShadow();
  const nodes = {};
  // No <ha-card> yet at each draw: the whole card is written, for the tests to read.
  card.shadowRoot.querySelector = (s) => (s === "ha-card" ? null : (nodes[s] ||= fakeNode()));
  card.setConfig({ type: `custom:${tag}`, ...config, ...over });
  card.hass = hass;
  for (let i = 0; i < 4; i++) await settle();
  return card;
};
const html = (card) => card.shadowRoot.innerHTML;
const open = (card, key) => {
  card._open = { [key]: true };
  card._render();
  return html(card);
};

test("both cards are registered, with their editors and a picker entry", () => {
  for (const tag of ["van-card", "van-mini-card"]) {
    assert.ok(x.customElements.get(tag), tag);
    assert.ok(x.customElements.get(`${tag}-editor`), `${tag}-editor`);
  }
  assert.deepEqual(json(x.window.customCards.map((c) => c.type)), ["van-card", "van-mini-card"]);
});

test("translations: every language has every English key and placeholder", () => {
  const en = x.CD_I18N.en;
  const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  for (const [lang, table] of Object.entries(x.CD_I18N))
    for (const k of Object.keys(en)) {
      assert.ok(table[k], `${lang}.${k}`);
      assert.equal(holes(table[k]), holes(en[k]), `${lang}.${k}`);
    }
  assert.equal(Object.keys(x.CD_I18N).length, 22);
});

test("every editor field has its label", () => {
  for (const tag of ["van-card", "van-mini-card"]) {
    const ed = new (x.customElements.get(`${tag}-editor`))();
    ed.setConfig({ type: `custom:${tag}` });
    ed.hass = home("van").hass;
    const names = ed.children[0].schema.flatMap((s) => (s.schema ? s.schema.map((y) => y.name) : [s.name]));
    for (const n of names) assert.ok(x.CD_I18N.en[`ed_${n}`] || x.RC_I18N.en[`ed_${n}`], n);
    assert.equal(new Set(names).size, names.length);
  }
});

test("charter: no filled button, tiles with a 10 px radius, a 90 px header", async () => {
  const css = html(await make("van-card", "van"));
  const rule = (sel) => css.match(new RegExp(`(?:^|[}\\s])${sel.replace(/[.()]/g, "\\$&")} \\{([^}]*)\\}`))?.[1] ?? "";
  assert.match(rule(".btn"), /background: transparent/);
  assert.match(rule(".btn"), /border: 1px solid/);
  assert.match(rule(".ct"), /border-radius: 10px/);
  assert.match(rule(".banner"), /height: 90px/);
});

test("the dark theme: a night scene; `illustration_theme: day` keeps the day; no animation when asked", async () => {
  const dark = { themes: { darkMode: true } };
  assert.match(html(await make("van-card", "van", {}, dark)), /class="banner night"/);
  assert.doesNotMatch(html(await make("van-card", "van", { illustration_theme: "day" }, dark)), /class="banner night"/);
  assert.match(html(await make("van-card", "boat")), /<animate/);
  assert.doesNotMatch(html(await make("van-card", "boat", { animations: false })), /<animate/);
  assert.doesNotMatch(html(await make("van-card", "van", { illustration: false })), /class="banner/);
});

test("nothing new, no redraw", async () => {
  const card = await make("van-card", "van");
  let draws = 0;
  const paint = card._paint;
  card._paint = function (...a) {
    draws++;
    return paint.apply(this, a);
  };
  for (let i = 0; i < 5; i++) card.hass = { ...card._hass };
  assert.equal(draws, 0);
  card.connectedCallback();
  x.window.tick();
  assert.equal(draws, 0);
  card.disconnectedCallback();
});

test("every scene in every language and both sizes: no undefined, NaN or missing text", async () => {
  for (const scene of ["van", "low", "boat", "sailing", "dragging"])
    for (const tag of ["van-card", "van-mini-card"])
      for (const language of ["en", "fr", "de", "ru", "el"]) {
        const out = html(await make(tag, scene, { language }));
        assert.doesNotMatch(out.replace(/<style>[\s\S]*?<\/style>/, ""), /undefined|NaN|\[object|\{[a-z]\}/, `${tag} ${scene} ${language}`);
      }
});

test("mini card: three figures at most, and the zoom to the full card", async () => {
  const card = await make("van-mini-card", "van");
  assert.ok((html(card).match(/class="fg"/g) || []).length <= 3);
  card._zoomed = true;
  card._sig = null;
  card._render();
  assert.match(html(card), /class="fold"/);
});

test("nothing found: the hint, never an error", async () => {
  const card = await make("van-card", "van", { tilt_side: undefined, tilt_front: undefined }, { states: {}, entities: {}, devices: {} });
  assert.match(html(card), /class="hint"/);
});

const days = (...points) => points.map(([d, v]) => [NOW - d * DAY, String(v)]);

test("the roles, from the class, the unit and the name", () => {
  const role = (id, a) => x.vnRole({ states: { [id]: st(id, 1, a) }, entities: {}, devices: {} }, id);
  for (const [id, a, want] of [
    ["sensor.van_battery", { device_class: "battery", unit_of_measurement: "%" }, "battery"],
    ["sensor.van_starter_battery", { device_class: "battery", unit_of_measurement: "%" }, null],
    ["sensor.van_house_battery_voltage", { device_class: "voltage", unit_of_measurement: "V" }, "voltage"],
    ["sensor.van_solar_power", { device_class: "power", unit_of_measurement: "W" }, "solar"],
    ["sensor.van_grey_water", { unit_of_measurement: "%" }, "grey"],
    ["sensor.van_fresh_water", { unit_of_measurement: "L" }, "fresh"],
    ["sensor.van_humidity", { device_class: "humidity", unit_of_measurement: "%" }, null],
    ["sensor.van_gas_bottle", { device_class: "weight", unit_of_measurement: "kg" }, "gas"],
    ["sensor.van_fridge", { device_class: "temperature" }, "fridge"],
    ["sensor.boat_anchor_distance", { device_class: "distance", unit_of_measurement: "m" }, "anchor"],
    ["sensor.boat_depth", { device_class: "distance", unit_of_measurement: "m" }, "depth"],
    ["binary_sensor.boat_bilge", {}, "bilge"],
  ]) assert.equal(role(id, a), want, id);
});

test("discovery: a van, a boat, the config's own entities, a role hidden", () => {
  const van = x.vnDiscover(home("van").hass, {});
  assert.equal(van.boat, false);
  assert.equal(van.fresh, "sensor.van_fresh_water");
  assert.equal(x.vnDiscover(home("boat").hass, {}).boat, true);
  assert.equal(x.vnDiscover(home("boat").hass, { vehicle: "van" }).boat, false);
  assert.equal(x.vnDiscover(home("van").hass, { gas: false, fresh: "sensor.x" }).gas, undefined);
  assert.equal(x.vnDiscover(home("van").hass, { fresh: "sensor.x" }).fresh, "sensor.x");
});

test("a level: in %, in litres against its size, none without a reading", () => {
  assert.deepEqual(json(x.vnLevel(st("s", 64, { unit_of_measurement: "%" }), 100)), { pct: 64, value: 64, size: 100, unit: "" });
  assert.deepEqual(json(x.vnLevel(st("s", 120, { unit_of_measurement: "L" }), 200)), { pct: 60, value: 120, size: 200, unit: "L" });
  assert.equal(x.vnLevel(st("s", 120, { unit_of_measurement: "L" })).pct, null);
  assert.equal(x.vnLevel(st("s", "unknown"), 100), null);
});

test("what a day takes: the falls, the refills left out, no noise; the rises of a tank that fills", () => {
  assert.equal(x.vnRate(days([4, 100], [3, 80], [2, 60], [1.5, 100], [0, 70]), NOW, false, 2), 70 / 4);
  assert.equal(x.vnRate(days([4, 50], [3, 51], [2, 50], [1, 51], [0, 50]), NOW, false, 2), 0);
  assert.equal(x.vnRate(days([4, 10], [2, 50], [1.9, 0], [0, 40]), NOW, true, 2), 20);
  assert.equal(x.vnRate(days([0.2, 50], [0, 40]), NOW, false, 2), null, "too little history");
  assert.equal(x.vnRate([], NOW, false, 2), null);
  assert.equal(x.vnRate(days([4, "unavailable"], [3, 60], [0, 30]), NOW, false, 2), 10);
});

test("the battery: the sun gives back what the night takes", () => {
  const cycle = (loss) => Array.from({ length: 41 }, (_, i) => 5 - i / 8).map((d) => [NOW - d * DAY, String(70 + 15 * Math.sin(d * 2 * Math.PI) + d * loss)]);
  assert.ok(x.vnTrend(cycle(0), NOW) < 0.2);
  assert.ok(Math.abs(x.vnTrend(cycle(8), NOW) - 8) < 0.6);
  assert.equal(x.vnTrend(days([1, 80], [0, 60]), NOW), null, "too little history");
});

test("names: a Dutch « van » or a computer's « boot » is neither a van nor a boat", () => {
  const one = (id, name) => ({ states: { [id]: st(id, 20, { device_class: "temperature", unit_of_measurement: "°C" }) }, entities: { [id]: { device_id: "d" } }, devices: { d: { id: "d", name } } });
  assert.equal(x.vnDiscover(one("sensor.temperatuur_van_de_living", "Sensor van de living"), {}).inside, undefined);
  assert.equal(x.vnDiscover(one("sensor.nas_boot_room", "NAS boot disk"), {}).inside, undefined);
  assert.ok(x.vnDiscover(one("sensor.x_inside", "My Van"), {}).inside);
  assert.equal(x.vnDiscover(one("sensor.x_inside", "Unser Boot"), {}).boat, true);
});

test("the days left: what remains, or the room in a tank that fills", () => {
  const pct = (v) => st("s", v, { unit_of_measurement: "%" });
  assert.equal(x.vnDays(pct(60), 20), 3);
  assert.equal(x.vnDays(pct(60), 20, null, true), 2);
  assert.equal(x.vnDays(st("s", 30, { unit_of_measurement: "L" }), 20, 90, true), 3);
  assert.equal(x.vnDays(st("s", 30, { unit_of_measurement: "L" }), 20, null, true), null);
  assert.equal(x.vnDays(pct(60), 0), Number.POSITIVE_INFINITY);
  assert.equal(x.vnDays(pct(60), null), null);
});

test("the list before leaving: closed, locked or off is right; a state of one's own", () => {
  const states = { a: st("a", "on"), b: st("b", "locked"), c: st("c", "open"), d: st("d", "unavailable"), e: st("e", "on") };
  assert.deepEqual(json(x.vnChecks(["a", "b", { entity: "c", ok: ["open"] }, "d", { entity: "e", ok: true }], (id) => states[id]).map((y) => y.ok)), [false, true, true, null, true]);
});

test("the van: the cutaway with its readings, the day to leave, the days left", async () => {
  const card = await make("van-card", "van");
  const h = html(card);
  assert.match(h, /class="cut"/);
  assert.match(h, /You can stay until/);
  assert.match(h, /Limited by<\/span><b class="t-blue">Fresh water/);
  assert.match(h, /64 L of 100 L/);
  assert.match(h, /10 days or more/);
  assert.match(h, /To do: 2/);
  assert.match(open(card, "leave"), /right 1\.8°/);
});

test("the water low: the state, the tone and the first figure", async () => {
  assert.match(html(await make("van-card", "low")), /class="bpt">Water low</);
  assert.match(html(await make("van-mini-card", "low")), /class="mut">Fresh water<\/span><b class="t-red">9/);
});

test("the boat: at anchor, dragging beyond the radius, under way, the bilge first", async () => {
  assert.match(html(await make("van-card", "boat")), /Anchor holding/);
  assert.match(html(await make("van-card", "dragging")), /class="bpt">Anchor dragging</);
  assert.match(html(await make("van-card", "dragging", { anchor_radius: 80 })), /class="bpt">At anchor</);
  assert.match(html(await make("van-card", "sailing")), /class="bpt">Under way</);
  const { hass } = home("dragging");
  const states = { ...hass.states, "binary_sensor.boat_bilge": st("binary_sensor.boat_bilge", "on") };
  assert.match(html(await make("van-card", "dragging", {}, { states })), /class="bpt">Water in the bilge</);
});

test("a button toggles its entity; names are escaped", async () => {
  const card = await make("van-card", "van", { controls: [{ entity: "switch.water_pump", name: "<img src=x>" }] });
  assert.doesNotMatch(html(card), /<img src=x>/);
  card._act("toggle", "switch.water_pump");
  card._act("toggle", "button.horn");
  assert.deepEqual(json(card._hass.calls), [["homeassistant", "toggle", { entity_id: "switch.water_pump" }], ["button", "press", { entity_id: "button.horn" }]]);
});

test("everything unavailable: offline", async () => {
  const { hass } = home("van");
  const states = Object.fromEntries(Object.keys(hass.states).map((id) => [id, st(id, "unavailable", hass.states[id].attributes)]));
  assert.match(html(await make("van-card", "van", {}, { states })), /Nothing answers on board/);
  assert.ok(HOUR);
});
