// The mock vehicles of the screenshots and animations: a camper van and a sailing boat, their tanks, battery and gas, and
// the recorder's last week. The clock is fixed, so that a capture only changes when the card does.
export const MIN = 60 * 1000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;
export const NOW = new Date(2026, 6, 14, 15, 0).getTime();
const st = (entity_id, state, attributes = {}) => ({ entity_id, state: String(state), attributes, last_changed: new Date(NOW).toISOString() });

export const pageScript = () => `(() => {
  const N = ${NOW};
  const R = Date;
  window.Date = class extends R {
    constructor(...a) { super(...(a.length ? a : [N])); }
    static now() { return N; }
  };
  window.__ws = async function (msg) {
    return msg.type === "history/history_during_period" ? (this.__ws?.history ?? {}) : {};
  };
})();`;

// A level through the last days, `rate` a day (negative: it falls), ending at `now`; filled or emptied at `reset` days ago.
const week = (now, rate, reset = 2.5) =>
  Array.from({ length: 6 * 8 + 1 }, (_, i) => 6 - i / 8).map((d) => ({ s: String(Math.round((d >= reset ? now - rate * (d - reset) * 0.6 - rate * reset * 0.2 : now - rate * d) * 10) / 10), lu: (NOW - d * DAY) / 1000 }));

const VAN = (low) => ({
  "sensor.van_battery": [low ? 61 : 82, "Van Battery", { device_class: "battery", unit_of_measurement: "%" }, 0.4],
  "sensor.van_battery_voltage": [13.4, "Van Battery voltage", { device_class: "voltage", unit_of_measurement: "V" }],
  "sensor.van_battery_power": [low ? -42 : 178, "Van Battery power", { device_class: "power", unit_of_measurement: "W" }],
  "sensor.van_solar_power": [low ? 0 : 240, "Van Solar power", { device_class: "power", unit_of_measurement: "W" }],
  "sensor.van_fresh_water": [low ? 9 : 64, "Van Fresh water", { unit_of_measurement: "%" }, -20],
  "sensor.van_grey_water": [low ? 78 : 42, "Van Grey water", { unit_of_measurement: "%" }, 14],
  "sensor.van_gas": [low ? 3.9 : 5.1, "Van Gas", { device_class: "weight", unit_of_measurement: "kg" }, -0.8],
  "sensor.van_inside_temperature": [low ? 17 : 19, "Van Inside temperature", { device_class: "temperature", unit_of_measurement: "°C" }],
  "sensor.van_fridge_temperature": [4, "Van Fridge temperature", { device_class: "temperature", unit_of_measurement: "°C" }],
  "sensor.van_diesel": [58, "Van Diesel", { unit_of_measurement: "%" }],
  "sensor.van_side_angle": [1.8, "Van Side angle", { unit_of_measurement: "°" }],
  "sensor.van_front_angle": [0.9, "Van Front angle", { unit_of_measurement: "°" }],
  "device_tracker.van": ["Crozon", "Van", {}],
  "switch.water_pump": ["on", "Pump", { icon: "mdi:water-pump" }],
  "light.awning": ["off", "Lights", { icon: "mdi:lightbulb-group" }],
  "climate.heater": ["heat", "Heating", { icon: "mdi:fire" }],
  "binary_sensor.step": ["on", "Step", {}],
  "binary_sensor.shore_power": ["on", "Shore power", {}],
  "binary_sensor.windows": ["off", "Windows", {}],
  "lock.garage": ["locked", "Garage", {}],
});
const BOAT = (scene) => ({
  "sensor.boat_battery": [scene === "sailing" ? 88 : 74, "Boat Battery", { device_class: "battery", unit_of_measurement: "%" }, 0.3],
  "sensor.boat_battery_voltage": [13.2, "Boat Battery voltage", { device_class: "voltage", unit_of_measurement: "V" }],
  "sensor.boat_battery_power": [64, "Boat Battery power", { device_class: "power", unit_of_measurement: "W" }],
  "sensor.boat_solar_power": [130, "Boat Solar power", { device_class: "power", unit_of_measurement: "W" }],
  "sensor.boat_fresh_water": [120, "Boat Fresh water", { device_class: "volume_storage", unit_of_measurement: "L" }, -31],
  "sensor.boat_gas": [2.1, "Boat Gas", { device_class: "weight", unit_of_measurement: "kg" }, -0.23],
  "sensor.boat_diesel": [58, "Boat Diesel", { unit_of_measurement: "%" }],
  "sensor.boat_cabin_temperature": [21, "Boat Cabin temperature", { device_class: "temperature", unit_of_measurement: "°C" }],
  ...(scene === "sailing" ? {} : { "sensor.boat_anchor_distance": [scene === "dragging" ? 62 : 14, "Boat Anchor distance", { device_class: "distance", unit_of_measurement: "m" }] }),
  "sensor.boat_speed": [scene === "sailing" ? 6.2 : 0.1, "Boat Speed", { device_class: "speed", unit_of_measurement: "kn" }],
  "sensor.boat_wind_speed": [scene === "dragging" ? 24 : 14, "Boat Wind speed", { device_class: "wind_speed", unit_of_measurement: "kn" }],
  "sensor.boat_depth": [scene === "sailing" ? 18 : 4.2, "Boat Depth", { device_class: "distance", unit_of_measurement: "m" }],
  "binary_sensor.boat_bilge": ["off", "Boat Bilge", { device_class: "moisture" }],
  "binary_sensor.hatches": ["on", "Hatches", {}],
  "binary_sensor.seacocks": ["off", "Seacocks", {}],
});
const WORDS = { "binary_sensor.step": "Still out", "binary_sensor.shore_power": "Plugged in", "binary_sensor.windows": "Closed", "lock.garage": "Locked", "binary_sensor.hatches": "1 open", "binary_sensor.seacocks": "Closed" };

// `scene`: van, low (the water almost out), boat (at anchor), sailing, dragging.
export const setup = (s) => {
  const boat = ["boat", "sailing", "dragging"].includes(s.scene);
  const list = boat ? BOAT(s.scene) : VAN(s.scene === "low");
  const states = {};
  const history = {};
  for (const [id, [state, friendly_name, a, rate]] of Object.entries(list)) {
    states[id] = st(id, state, { friendly_name, ...a });
    if (rate != null) history[id] = week(Number(state), rate);
  }
  const config = boat
    ? { fresh_size: 200, gas_size: 2.8, checks: ["binary_sensor.hatches", "binary_sensor.seacocks"] }
    : { fresh_size: 100, grey_size: 90, gas_size: 13, tilt_side: "sensor.van_side_angle", tilt_front: "sensor.van_front_angle", controls: ["switch.water_pump", "light.awning", "climate.heater"], checks: ["binary_sensor.step", "binary_sensor.shore_power", "binary_sensor.windows", "lock.garage"] };
  return {
    hass: {
      language: "en",
      locale: { language: "en", time_format: "24" },
      config: { unit_system: { temperature: "°C", volume: "L" } },
      areas: {},
      devices: {},
      entities: Object.fromEntries(Object.keys(states).map((id) => [id, { entity_id: id, platform: "mqtt" }])),
      states,
      __ws: { history },
      __words: WORDS,
    },
    config: { ...config, ...s.config },
    open: s.open,
  };
};
