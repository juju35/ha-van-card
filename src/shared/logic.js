// ── Van and boat ─────────────────────────────────────────────────────────────
// The readings on board: which entity plays which role, the tanks, how fast they empty or fill, and how long one can stay.
// Pure functions, shared by the full and the mini card, and read by the tests.
import { RC_DAY, rcGone, rcLabel, rcNum, rcPlain, rcPool } from "./scene-card.js";

// The names that give a van or a boat away. "van" (a Dutch "of") and "boot" (a computer's) only count as the first word of
// a name, or as the last one of a device's or an area's.
const VN_NAME = /\b(camper|campervan|camping car|motorhome|caravan|wohnmobil|wohnwagen|autocaravana|kamper|boat|bateau|voilier|sailboat|yacht|segelboot|barca|barco)\b|^(van|boot)\b/;
const VN_LAST = /\b(van|boot)$/;
const VN_BOAT = /\b(boat|bateau|voilier|sailboat|yacht|segelboot|barca|barco)\b|^boot\b|\bboot$/;

// The role of a sensor on board: battery, voltage, power, solar, fresh, grey, black, gas, fuel, inside, outside, fridge,
// anchor, wind, depth, speed, bilge; else null.
export const vnRole = (hass, id) => {
  const a = hass.states[id]?.attributes || {};
  const label = rcLabel(hass, id);
  const has = (re) => re.test(label);
  const unit = a.unit_of_measurement || "";
  const kind = a.device_class;
  if (id.startsWith("device_tracker.")) return "place";
  if (id.startsWith("binary_sensor.")) return has(/\b(bilge|cale)\b/) ? "bilge" : null;
  if (has(/\bstarter\b/)) return null;
  if (kind === "battery" || has(/\bstate of charge\b/)) return "battery";
  if (kind === "voltage" || unit === "V") return has(/\b(battery|leisure|house|service)\b/) ? "voltage" : null;
  if (kind === "power" || unit === "W") return has(/\b(solar|pv)\b/) ? "solar" : has(/\bbattery\b/) ? "power" : null;
  if (unit === "%" || unit === "L" || unit === "gal" || kind === "volume_storage" || kind === "weight") {
    if (has(/\b(gr[ae]y|waste)\b/)) return "grey";
    if (has(/\b(black|toilet|cassette)\b/)) return "black";
    if (has(/\b(gas|propane|butane|lpg)\b/)) return "gas";
    if (has(/\b(diesel|fuel|petrol)\b/)) return "fuel";
    return has(/\b(fresh|clean|water)\b/) && !has(/\bhumidity\b/) ? "fresh" : null;
  }
  if (kind === "temperature") return has(/\b(fridge|refrigerator)\b/) ? "fridge" : has(/\b(outside|outdoor|exterior)\b/) ? "outside" : has(/\b(inside|indoor|interior|cabin|living|room)\b/) ? "inside" : null;
  if (has(/\banchor\b/) && (kind === "distance" || ["m", "ft"].includes(unit))) return "anchor";
  if (has(/\bdepth\b/)) return "depth";
  if (kind === "wind_speed" || has(/\bwind speed\b/)) return "wind";
  return kind === "speed" ? "speed" : null;
};

// The keys of the config that name an entity.
const VN_KEYS = ["battery", "voltage", "power", "solar", "fresh", "grey", "black", "gas", "fuel", "inside", "outside", "fridge", "anchor", "wind", "depth", "speed", "bilge", "place", "tilt_side", "tilt_front"];

// { <role>: entity, boat, name } — from the devices or the area given, else from what is named like a van or a boat. The
// config's entities win; `false` hides a role.
export const vnDiscover = (hass, config) => {
  const names = (dev, id) => [id.slice(id.indexOf(".") + 1), dev?.name_by_user || dev?.name, hass.areas?.[hass.entities?.[id]?.area_id || dev?.area_id]?.name].map((s) => rcPlain(s).trim());
  const known = (dev, id) => names(dev, id).some((s, i) => VN_NAME.test(s) || (i > 0 && VN_LAST.test(s)));
  let afloat = false;
  const r = {};
  // A whole area is the vehicle's: its entities need not be named after it.
  for (const id of rcPool(hass, config, ["sensor", "binary_sensor", "device_tracker"], (x, dev) => !!config.area || known(dev, x))) {
    const role = vnRole(hass, id);
    if (!role) continue;
    r[role] ||= id;
    afloat ||= names(hass.devices?.[hass.entities?.[id]?.device_id], id).some((s) => VN_BOAT.test(s));
  }
  for (const k of VN_KEYS) {
    if (config[k] === false) delete r[k];
    else if (typeof config[k] === "string" && config[k]) r[k] = config[k];
  }
  const boat = config.vehicle ? config.vehicle === "boat" : !!(r.anchor || r.depth || r.bilge || afloat);
  return { ...r, boat };
};

// A tank's or a bottle's level: { pct, value, size, unit }; `size` is its capacity, in the entity's unit when it is not
// in %. Null without a reading.
export const vnLevel = (st, size) => {
  const v = rcNum(st);
  if (v == null) return null;
  const unit = st.attributes?.unit_of_measurement || "%";
  const n = Number(size) || null;
  if (unit === "%") return { pct: Math.min(100, Math.max(0, v)), value: n ? (n * v) / 100 : null, size: n, unit: "" };
  return { pct: n ? Math.min(100, Math.max(0, (v / n) * 100)) : null, value: v, size: n, unit };
};

// What a day takes: the sum of the falls over the days recorded (`fills`: of the rises), refills left out, in the
// entity's unit. Under 12 hours of readings, null. Moves under `noise` (a tank that slops) do not count.
export const vnRate = (rows, now, fills, noise) => {
  const list = (rows || []).map(([t, s]) => [t, s === "" ? Number.NaN : Number(s)]).filter((x) => Number.isFinite(x[1]));
  if (!list.length || now - list[0][0] < RC_DAY / 2) return null;
  let used = 0;
  let ref = list[0][1];
  for (const [, v] of list) {
    const d = fills ? v - ref : ref - v;
    if (d >= noise) used += d;
    // The reference follows a move that counts, either way.
    if (Math.abs(v - ref) >= noise) ref = v;
  }
  return used / ((now - list[0][0]) / RC_DAY);
};

// What a battery loses a day once the sun has done its part: the mean level of the last day against the one of two days
// before. Under two days of readings, null; 0 when it holds.
export const vnTrend = (rows, now) => {
  const list = (rows || []).map(([t, s]) => [t, s === "" ? Number.NaN : Number(s)]).filter((x) => Number.isFinite(x[1]));
  if (!list.length || now - list[0][0] < 2 * RC_DAY) return null;
  const mean = (from, to) => {
    let sum = 0;
    let span = 0;
    for (const [i, [t, v]] of list.entries()) {
      const d = Math.min(list[i + 1]?.[0] ?? now, to) - Math.max(t, from);
      if (d > 0) {
        sum += v * d;
        span += d;
      }
    }
    return span ? sum / span : null;
  };
  const before = mean(now - 3 * RC_DAY, now - 2 * RC_DAY);
  return before == null ? null : Math.max(0, (before - mean(now - RC_DAY, now)) / 2);
};

// The days left at `rate` a day: what remains, or the room left in a tank that fills.
export const vnDays = (st, rate, size, fills) => {
  const v = rcNum(st);
  if (v == null || rate == null) return null;
  const top = (st.attributes?.unit_of_measurement || "%") === "%" ? 100 : Number(size) || null;
  const room = fills ? (top == null ? null : Math.max(0, top - v)) : v;
  return room == null ? null : rate <= 0 ? Number.POSITIVE_INFINITY : room / rate;
};

// The list before leaving (`checks`): { name, icon, id, ok } — `ok` is the state wanted (one or several), else what is
// closed, locked, off or stowed.
const VN_OK = ["off", "closed", "locked", "home", "ok", "stowed", "retracted", "docked"];
export const vnChecks = (list, st) =>
  (Array.isArray(list) ? list : [])
    .map((x) => (typeof x === "string" ? { entity: x } : x))
    .filter((x) => x?.entity)
    .map((x) => {
      const s = st(x.entity);
      const wanted = x.ok == null ? VN_OK : [].concat(x.ok).map((o) => (o === true ? "on" : o === false ? "off" : String(o)));
      return { id: x.entity, name: x.name || s?.attributes?.friendly_name || x.entity, icon: x.icon, state: s, ok: rcGone(s) ? null : wanted.includes(s.state) };
    });
// ── Drawings ─────────────────────────────────────────────────────────────────
// The van and the boat, cut open (712 × 500) and seen from outside, by day and by night. The levels, the labels and their
// wires are drawn over them by the card.
// The camper van, cut open: the bed, the kitchen, the dinette, the cab, the battery under the seat, the gas at the back.
export const vnVanCut = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#111b36" : "#bfe0f6"}"/>
    <stop offset="1" stop-color="${night ? "#33426a" : "#f6efe0"}"/></linearGradient>
    <linearGradient id="${uid}1b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#aab4c1" : "#ffffff"}"/><stop offset="1" stop-color="${night ? "#77828f" : "#d6dde5"}"/>
    </linearGradient><linearGradient id="${uid}1i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6df"/><stop offset="1" stop-color="#f5e3bd"/></linearGradient>
    <linearGradient id="${uid}1w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9ac74"/><stop offset="1" stop-color="#b98850"/></linearGradient>
    <linearGradient id="${uid}1n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#1a2a4a" : "#a9d6f2"}"/><stop offset="1" stop-color="${night ? "#32456e" : "#dff0e4"}"/>
    </linearGradient><clipPath id="${uid}1c"><path d="M56 360V174Q56 160 70 160H436Q460 160 476 173L580 268L592 330L560 360Z"/>
    </clipPath><radialGradient id="${uid}1l"><stop offset="0" stop-color="#ffe9a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient></defs>
    <rect x="0" y="0" width="712" height="500" rx="0" fill="url(#${uid}1s)" />${night ? `<circle cx="324" cy="26.400000000000002" r="1.2800000000000002" fill="#fff" opacity=".8"/><circle cx="369" cy="66" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="417.6" cy="19.8" r="1.4400000000000002" fill="#fff" opacity=".8"/><circle cx="471.6" cy="44" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="532.8000000000001" cy="17.6" r="1.2800000000000002" fill="#fff" opacity=".8"/><circle cx="594" cy="30.800000000000004" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="655.2" cy="57.2" r="1.4400000000000002" fill="#fff" opacity=".8"/><circle cx="270" cy="17.6" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="640" cy="58" r="20" fill="#f3eccb" /><circle cx="632" cy="52" r="4" fill="#ddd4ab" /><rect x="0" y="300" width="712" height="80" rx="0" fill="#1d4a66" /><path d="M0 300L30 262L92 250L130 268L180 300V390H0Z" fill="#31403f" /><path d="M0 264L30 256L92 246L126 262L92 258L30 268L0 276Z" fill="#2f5a3f" /><path d="M560 390Q640 300 712 296V400H560Z" fill="#23483a" />` : `<circle cx="636" cy="62" r="40" fill="#fff3c4" opacity=".6"/><circle cx="636" cy="62" r="24" fill="#ffd96a" /><path d="M70 66q10 -20 32 -12q12 -18 34 -4q22 -2 22 16Z" fill="#fff" opacity=".85"/><path d="M470 92q8 -14 24 -8q10 -14 28 -3q16 -1 17 11Z" fill="#fff" opacity=".7"/><rect x="0" y="300" width="712" height="80" rx="0" fill="#6bb6cf" /><path d="M0 300L30 262L92 250L130 268L180 300V390H0Z" fill="#a9a08a" /><path d="M0 264L30 256L92 246L126 262L92 258L30 268L0 276Z" fill="#7fae58" /><path d="M560 390Q640 300 712 296V400H560Z" fill="#8fc07a" />`}<rect x="15.8" y="389.6" width="8.4" height="14.399999999999999" rx="0" fill="#6d4c33" />
    <path d="M20 317.6L-12.4 392H52.4Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M20 300.8L-6.4 363.2H46.4Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M20 284L0.8 334.4H39.2Z" fill="${night ? "#21523c" : "#5d9f63"}" /><rect x="684.75" y="380" width="10.500000000000002" height="18" rx="0" fill="#6d4c33" />
    <path d="M690 290L649.5 383H730.5Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M690 269L657 347H723Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M690 248L666 311H714Z" fill="${night ? "#21523c" : "#5d9f63"}" /><rect x="636.64" y="380.48" width="6.720000000000001" height="11.52" rx="0" fill="#6d4c33" />
    <path d="M640 322.9L614.1 382.4H665.9Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M640 309.4L618.9 359.4H661.1Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M640 296L624.6 336.3H655.4Z" fill="${night ? "#21523c" : "#5d9f63"}" /><rect x="0" y="392" width="712" height="108" rx="0" fill="${night ? "#2f4a37" : "#86b45f"}" />
    <path d="M0 412H712V430H0Z" fill="${night ? "#4a4f57" : "#c9bfa8"}" /><path d="M6 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M29 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M52 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M75 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M98 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M121 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M144 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M167 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M190 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M213 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M236 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M259 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M282 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M305 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M328 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M351 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M374 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M397 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M420 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M443 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M466 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M489 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M512 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M535 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M558 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M581 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M604 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M627 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M650 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <path d="M673 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" /><path d="M696 412l4 -11l4 11Z" fill="${night ? "#2f4a37" : "#6f9f4b"}" />
    <ellipse cx="358" cy="421" rx="330" ry="8" fill="#000" opacity=".22"/><rect x="88" y="137" width="176" height="8" rx="2" fill="#17408f" />
    <path d="M110 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M132 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M154 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M176 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M198 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M220 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M242 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><rect x="88" y="137" width="176" height="2.5" rx="0" fill="#6f9bea" />
    <rect x="98" y="145" width="8" height="4" rx="0" fill="#5b6472" /><rect x="246" y="145" width="8" height="4" rx="0" fill="#5b6472" /><path d="M284 147L288 134H330L334 147Z" fill="#aeb8c4" />
    <rect x="290" y="131" width="38" height="5" rx="2" fill="#dfe5eb" /><rect x="352" y="137" width="30" height="10" rx="4" fill="#c4ccd6" />
    <path d="M416 147L410 112" fill="none" stroke="#4b5563" stroke-width="2.5" />
    <path d="M42 380V170Q42 148 64 147H436Q466 147 484 161L592 260Q640 268 660 294Q675 314 675 348V374Q675 386 663 386H42Z" fill="url(#${uid}1b)" stroke="#5b6675" stroke-width="3"/>
    <g clip-path="url(#${uid}1c)"><rect x="50" y="150" width="560" height="220" rx="0" fill="url(#${uid}1i)" /><path d="M470 160L600 285V268L500 160Z" fill="url(#${uid}1n)" />
    <path d="M474 176L578 274H474Z" fill="url(#${uid}1n)" /><path d="M474 176V274" fill="none" stroke="#5b6675" stroke-width="4" />
    <path d="M56 212H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" /><path d="M56 224H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" />
    <path d="M56 236H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" /><path d="M56 248H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" />
    <path d="M56 260H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" /><path d="M56 272H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" />
    <path d="M56 284H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" /><path d="M56 296H470" fill="none" stroke="#e3cb9c" stroke-width="1.2" />
    <rect x="56" y="160" width="424" height="5" rx="0" fill="#fff" /><rect x="56" y="165" width="400" height="2.5" rx="0" fill="#ffd76a" />
    <circle cx="270" cy="176" r="95" fill="url(#${uid}1l)" /><circle cx="420" cy="190" r="85" fill="url(#${uid}1l)" />
    <rect x="78" y="212" width="104" height="46" rx="7" fill="url(#${uid}1n)" stroke="#4b5563" stroke-width="3"/>
    <path d="M82 256Q114.4 236 140.4 246T178 240V256Z" fill="${night ? "#2f5a3f" : "#7fae58"}" /><rect x="80" y="214" width="12" height="42" rx="3" fill="#e2703a" />
    <rect x="168" y="214" width="12" height="42" rx="3" fill="#e2703a" /><rect x="228" y="212" width="96" height="46" rx="7" fill="url(#${uid}1n)" stroke="#4b5563" stroke-width="3"/>
    <path d="M232 256Q261.6 236 285.6 246T320 240V256Z" fill="${night ? "#2f5a3f" : "#7fae58"}" /><rect x="230" y="214" width="12" height="42" rx="3" fill="#e2703a" />
    <rect x="310" y="214" width="12" height="42" rx="3" fill="#e2703a" /><rect x="58" y="170" width="72" height="32" rx="4" fill="url(#${uid}1w)" stroke="#94683a" stroke-width="1.5"/>
    <rect x="85" y="194" width="18" height="3.5" rx="1.5" fill="#5f4226" /><rect x="132" y="170" width="72" height="32" rx="4" fill="url(#${uid}1w)" stroke="#94683a" stroke-width="1.5"/>
    <rect x="159" y="194" width="18" height="3.5" rx="1.5" fill="#5f4226" /><rect x="214" y="170" width="66" height="32" rx="4" fill="url(#${uid}1w)" stroke="#94683a" stroke-width="1.5"/>
    <rect x="238" y="194" width="18" height="3.5" rx="1.5" fill="#5f4226" /><rect x="282" y="170" width="66" height="32" rx="4" fill="url(#${uid}1w)" stroke="#94683a" stroke-width="1.5"/>
    <rect x="306" y="194" width="18" height="3.5" rx="1.5" fill="#5f4226" /><rect x="56" y="296" width="148" height="9" rx="0" fill="#94683a" />
    <rect x="56" y="272" width="146" height="25" rx="8" fill="#ffffff" /><path d="M60 287H200" fill="none" stroke="#d5dbe2" stroke-width="1.5" />
    <path d="M96 270Q140 260 200 268Q206 270 205 282V298H96Z" fill="#1f7f95" />
    <path d="M112 272Q118 284 114 297M150 268Q158 282 152 297M182 268Q188 282 184 297" fill="none" stroke="#176477" stroke-width="2" /><path d="M96 270Q104 266 114 266V298H96Z" fill="#eaf3f5" />
    <rect x="58" y="254" width="38" height="20" rx="9" fill="#fff" stroke="#d5dbe2" stroke-width="1.5"/><rect x="62" y="262" width="30" height="16" rx="8" fill="#f2c9a8" />
    <path d="M202 296V360" fill="none" stroke="#94683a" stroke-width="5" /><rect x="168" y="326" width="30" height="32" rx="3" fill="#cfd6de" stroke="#8a95a3" stroke-width="1.5"/>
    <rect x="168" y="320" width="30" height="8" rx="3" fill="#e2703a" /><rect x="66" y="318" width="30" height="42" rx="8" fill="#e2703a" />
    <rect x="66" y="332" width="30" height="9" rx="0" fill="#fff" /><rect x="74" y="308" width="14" height="12" rx="3" fill="#8a95a3" />
    <rect x="78" y="303" width="6" height="7" rx="0" fill="#4b5563" /><path d="M84 306Q108 304 108 318V344Q108 356 124 356H214" fill="none" stroke="#f2a516" stroke-width="2.5" />
    <rect x="214" y="288" width="132" height="72" rx="2" fill="#f3efe6" stroke="#c8b48f" stroke-width="1.5"/><rect x="210" y="280" width="140" height="9" rx="2" fill="#7a5532" />
    <rect x="214" y="258" width="132" height="22" rx="0" fill="#e9f2f3" /><path d="M225 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M236 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" /><path d="M247 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M258 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" /><path d="M269 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M280 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" /><path d="M291 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M302 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" /><path d="M313 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M324 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" /><path d="M335 258V280" fill="none" stroke="#bfd6d9" stroke-width="1" />
    <path d="M214 269H346" fill="none" stroke="#bfd6d9" stroke-width="1" /><rect x="218" y="294" width="38" height="28" rx="2" fill="#fff" stroke="#c8b48f" stroke-width="1.5"/>
    <rect x="218" y="326" width="38" height="30" rx="2" fill="#fff" stroke="#c8b48f" stroke-width="1.5"/>
    <rect x="260" y="294" width="34" height="62" rx="2" fill="#fff" stroke="#c8b48f" stroke-width="1.5"/><rect x="231" y="299" width="12" height="3" rx="0" fill="#8a95a3" />
    <rect x="231" y="331" width="12" height="3" rx="0" fill="#8a95a3" /><rect x="286" y="318" width="3" height="14" rx="0" fill="#8a95a3" />
    <rect x="299" y="292" width="43" height="64" rx="4" fill="#cfd6de" stroke="#8a95a3" stroke-width="2"/><rect x="304" y="297" width="33" height="54" rx="2" fill="#eaf6fb" />
    <path d="M304 314H337M304 332H337" fill="none" stroke="#9fb6c3" stroke-width="2" /><rect x="307" y="304" width="6" height="10" rx="1" fill="#5aa35a" />
    <rect x="315" y="301" width="5" height="13" rx="1" fill="#d6453a" /><rect x="323" y="306" width="10" height="8" rx="1" fill="#f2c14e" />
    <rect x="307" y="322" width="12" height="10" rx="2" fill="#fff" stroke="#9fb6c3" stroke-width="1"/><circle cx="328" cy="327" r="5" fill="#e2703a" />
    <rect x="308" y="340" width="24" height="8" rx="2" fill="#8fc07a" />
    <path d="M232 280V262Q232 254 241 254Q249 254 249 262" fill="none" stroke="#7b8694" stroke-width="4" stroke-linecap="round"/>
    <rect x="296" y="275" width="46" height="5" rx="2" fill="#2b323c" /><path d="M304 262H334V272Q334 275 330 275H308Q304 275 304 272Z" fill="#d6453a" />
    <path d="M334 266H348" fill="none" stroke="#2b323c" stroke-width="4" stroke-linecap="round"/>
    <path d="M312 256q-5 -7 0 -13M324 256q-5 -7 0 -13" fill="none" stroke="#aab4c0" stroke-width="2.5" stroke-linecap="round"/>
    <rect x="356" y="318" width="46" height="42" rx="2" fill="url(#${uid}1w)" stroke="#94683a" stroke-width="1.5"/><rect x="354" y="306" width="50" height="14" rx="5" fill="#1f7f95" />
    <rect x="354" y="254" width="14" height="56" rx="6" fill="#2a93ab" /><rect x="366" y="284" width="20" height="22" rx="5" fill="#f2c14e" transform="rotate(12 376 295)"/>
    <rect x="398" y="294" width="62" height="6" rx="2" fill="#7a5532" /><path d="M429 300V360M414 359H444" fill="none" stroke="#5b6675" stroke-width="5" />
    <path d="M408 280H420V290Q420 294 416 294H412Q408 294 408 290Z" fill="#fff" stroke="#b7c0ca" stroke-width="1"/><path d="M430 292L436 276H456L452 292Z" fill="#4b5563" />
    <path d="M426 293H452" fill="none" stroke="#7b8694" stroke-width="3" /><path d="M412 168V186" fill="none" stroke="#4b5563" stroke-width="2" />
    <path d="M400 200Q402 186 412 186T424 200Z" fill="#e2703a" /><circle cx="412" cy="201" r="5" fill="#fff3c4" />
    <path d="M392 360Q388 344 402 342H420Q426 334 436 338L442 344Q442 350 434 350L430 360Z" fill="#b87b45" /><path d="M424 338Q420 344 424 350L430 344Z" fill="#7d4f28" />
    <circle cx="434" cy="342" r="1.8" fill="#1d2330" /><circle cx="442" cy="345" r="2.2" fill="#1d2330" /><rect x="478" y="326" width="56" height="34" rx="4" fill="#2b323c" />
    <rect x="476" y="308" width="62" height="18" rx="7" fill="#4b5563" /><path d="M520 312Q532 282 526 244Q526 236 534 236T543 246Q548 290 538 318Z" fill="#4b5563" />
    <rect x="524" y="218" width="20" height="22" rx="8" fill="#5b6675" /><path d="M484 304H508" fill="none" stroke="#5b6675" stroke-width="7" stroke-linecap="round"/>
    <rect x="484" y="332" width="44" height="24" rx="2" fill="#12171e" /><rect x="487" y="335" width="38" height="18" rx="1" fill="#26313d" />
    <rect x="490" y="328" width="7" height="5" rx="0" fill="#d6453a" /><rect x="514" y="328" width="7" height="5" rx="0" fill="#8a95a3" />
    <path d="M560 286Q566 270 586 270H620V340H572Z" fill="#39434f" /><path d="M548 300L566 274" fill="none" stroke="#1d2330" stroke-width="6" stroke-linecap="round"/>
    <path d="M558 288L574 300" fill="none" stroke="#39434f" stroke-width="5" /><rect x="576" y="280" width="12" height="7" rx="2" fill="#7db0ff" />
    <rect x="50" y="354" width="560" height="8" rx="0" fill="#a87845" /></g><path d="M592 262L604 340H560V362H600" fill="none" stroke="#5b6675" stroke-width="3"/>
    <path d="M56 360V174Q56 160 70 160H436Q460 160 476 173L582 270" fill="none" stroke="#5b6675" stroke-width="3" />
    <path d="M628 284Q650 286 660 304L664 318Q640 316 630 300Z" fill="${night ? "#fff3c9" : "#eef5fb"}" stroke="#7b8694" stroke-width="2"/>
    <circle cx="648" cy="304" r="6" fill="${night ? "#ffe08a" : "#fff"}" stroke="#9aa5b2" stroke-width="1.5"/><path d="M636 336H675V350H640Z" fill="#2f3742" />
    <path d="M642 343H674" fill="none" stroke="#5b6675" stroke-width="2" /><path d="M600 362H675V374Q675 386 663 386H600Z" fill="#5b6472" /><circle cx="655" cy="370" r="5" fill="#e8edf2" />
    <rect x="40" y="262" width="8" height="40" rx="3" fill="#d6453a" /><rect x="40" y="262" width="8" height="12" rx="3" fill="#f2a516" />
    <rect x="46" y="364" width="628" height="20" rx="0" fill="#7b8694" /><path d="M103 387A47 47 0 0 1 197 387Z" fill="#2b323c" /><path d="M528 387A47 47 0 0 1 622 387Z" fill="#2b323c" />
    <circle cx="150" cy="384" r="37" fill="#20262f" /><circle cx="150" cy="384" r="31" fill="#2f3742" /><circle cx="150" cy="384" r="25" fill="#cfd6de" />
    <circle cx="150" cy="384" r="21" fill="#aab4c0" /><circle cx="163.4" cy="389.4" r="4" fill="#4a5462" /><circle cx="155.7" cy="397.3" r="4" fill="#4a5462" />
    <circle cx="144.6" cy="397.4" r="4" fill="#4a5462" /><circle cx="136.7" cy="389.7" r="4" fill="#4a5462" /><circle cx="136.6" cy="378.6" r="4" fill="#4a5462" />
    <circle cx="144.3" cy="370.7" r="4" fill="#4a5462" /><circle cx="155.4" cy="370.6" r="4" fill="#4a5462" /><circle cx="163.3" cy="378.3" r="4" fill="#4a5462" />
    <circle cx="150" cy="384" r="7" fill="#e8edf2" /><circle cx="150" cy="384" r="3.5" fill="#7b8694" /><circle cx="575" cy="384" r="37" fill="#20262f" />
    <circle cx="575" cy="384" r="31" fill="#2f3742" /><circle cx="575" cy="384" r="25" fill="#cfd6de" /><circle cx="575" cy="384" r="21" fill="#aab4c0" />
    <circle cx="588.4" cy="389.4" r="4" fill="#4a5462" /><circle cx="580.7" cy="397.3" r="4" fill="#4a5462" /><circle cx="569.6" cy="397.4" r="4" fill="#4a5462" />
    <circle cx="561.7" cy="389.7" r="4" fill="#4a5462" /><circle cx="561.6" cy="378.6" r="4" fill="#4a5462" /><circle cx="569.3" cy="370.7" r="4" fill="#4a5462" />
    <circle cx="580.4" cy="370.6" r="4" fill="#4a5462" /><circle cx="588.3" cy="378.3" r="4" fill="#4a5462" /><circle cx="575" cy="384" r="7" fill="#e8edf2" />
    <circle cx="575" cy="384" r="3.5" fill="#7b8694" /><path d="M470 388H526L532 398H476Z" fill="#f2a516" /><path d="M480 386V392M520 386V392" fill="none" stroke="#4b5563" stroke-width="3" />`;
// The sailing boat, cut open: the cockpit, the cabins, the engine, the keel, the anchor on its chain.
export const vnBoatCut = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#111b36" : "#bfe0f6"}"/>
    <stop offset="1" stop-color="${night ? "#33426a" : "#f3efe2"}"/></linearGradient>
    <linearGradient id="${uid}1e" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#1d5674" : "#6cc8dc"}"/><stop offset="1" stop-color="${night ? "#0b2436" : "#1a6f92"}"/>
    </linearGradient><linearGradient id="${uid}1b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#c3cbd6" : "#ffffff"}"/>
    <stop offset="1" stop-color="${night ? "#8d97a5" : "#d6dde5"}"/></linearGradient><linearGradient id="${uid}1i" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6df"/>
    <stop offset="1" stop-color="#f3dfb6"/></linearGradient><linearGradient id="${uid}1w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98f55"/>
    <stop offset="1" stop-color="#9c6636"/></linearGradient><clipPath id="${uid}1h"><path d="M58 230L76 300Q124 342 300 350Q484 350 590 300Q640 268 668 208Q440 226 58 230Z"/>
    </clipPath><clipPath id="${uid}1r"><path d="M230 236V200Q231 191 243 191H402Q442 192 500 220V236Z"/>
    </clipPath><radialGradient id="${uid}1l"><stop offset="0" stop-color="#ffe9a6" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient></defs>
    <rect x="0" y="0" width="712" height="500" rx="0" fill="url(#${uid}1s)" />${night ? `<circle cx="324" cy="26.400000000000002" r="1.2800000000000002" fill="#fff" opacity=".8"/><circle cx="369" cy="66" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="417.6" cy="19.8" r="1.4400000000000002" fill="#fff" opacity=".8"/><circle cx="471.6" cy="44" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="532.8000000000001" cy="17.6" r="1.2800000000000002" fill="#fff" opacity=".8"/><circle cx="594" cy="30.800000000000004" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="655.2" cy="57.2" r="1.4400000000000002" fill="#fff" opacity=".8"/><circle cx="270" cy="17.6" r="1.1199999999999999" fill="#fff" opacity=".8"/><circle cx="610" cy="64" r="20" fill="#f3eccb" /><path d="M470 296L520 250L590 236L712 226V300H470Z" fill="#31403f" /><path d="M520 250L590 236L712 226V240L590 248L540 256Z" fill="#2f5a3f" /><path d="M0 300V270L50 262L110 280L150 300Z" fill="#2b3b45" />` : `<circle cx="600" cy="70" r="40" fill="#fff3c4" opacity=".6"/><circle cx="600" cy="70" r="24" fill="#ffd96a" /><path d="M200 70q10 -18 30 -11q12 -16 32 -4q20 -1 20 15Z" fill="#fff" opacity=".8"/><path d="M470 296L520 250L590 236L712 226V300H470Z" fill="#a9a08a" /><path d="M520 250L590 236L712 226V240L590 248L540 256Z" fill="#7fae58" /><path d="M0 300V270L50 262L110 280L150 300Z" fill="#b9b39f" />`}<g transform="translate(0 212)"><path d="M0 52L4 12H18L22 52Z" fill="#fff" />
    <path d="M2.5 28H19.5L20.5 38H1.5Z" fill="#d6453a" /><rect x="5" y="2" width="12" height="10" rx="0" fill="#ffe27a" /><path d="M2 3L11 -7L20 3Z" fill="#b03329" /></g>
    <rect x="0" y="296" width="712" height="204" rx="0" fill="url(#${uid}1e)" />${night ? `<path d="M0 440Q90 420 210 434T470 428T712 438V500H0Z" fill="#5b5341" /><path d="M0 460Q160 446 340 456T712 454V500H0Z" fill="#4b4435" />` : `<path d="M180 296H230L170 470H90Z" fill="#fff" opacity=".07"/><path d="M420 296H490L430 470H330Z" fill="#fff" opacity=".07"/><path d="M640 296H690L630 470H550Z" fill="#fff" opacity=".07"/><path d="M0 440Q90 420 210 434T470 428T712 438V500H0Z" fill="#dcc592" /><path d="M0 460Q160 446 340 456T712 454V500H0Z" fill="#cdb27c" />`}<path d="M26 440q4 -18 24 -18t26 20Z" fill="#59636b" />
    <path d="M64 442q4 -10 14 -10t16 11Z" fill="#6d7880" /><path d="M98 438q-8 -14 0 -26t0 -24" fill="none" stroke="#3f8a5c" stroke-width="5" stroke-linecap="round" opacity=".85"/>
    <path d="M110 438q-8 -14 0 -26t0 -24" fill="none" stroke="#3f8a5c" stroke-width="5" stroke-linecap="round" opacity=".85"/>
    <path d="M122 438q-8 -14 0 -26t0 -24" fill="none" stroke="#3f8a5c" stroke-width="5" stroke-linecap="round" opacity=".85"/>
    <g transform="translate(500 392) scale(1)"><path d="M0 0Q12 -10 28 0Q12 10 0 0ZM26 0L38 -8V8Z" fill="#f2a516" /><circle cx="8" cy="-2" r="1.6" fill="#1d2330" /></g>
    <g transform="translate(536 412) scale(0.8)"><path d="M0 0Q12 -10 28 0Q12 10 0 0ZM26 0L38 -8V8Z" fill="#f2a516" /><circle cx="8" cy="-2" r="1.6" fill="#1d2330" /></g>
    <g transform="translate(40 366) scale(0.9)"><path d="M0 0Q12 -10 28 0Q12 10 0 0ZM26 0L38 -8V8Z" fill="#cfe6ee" /><circle cx="8" cy="-2" r="1.6" fill="#1d2330" /></g>
    <g transform="translate(84 384) scale(0.7)"><path d="M0 0Q12 -10 28 0Q12 10 0 0ZM26 0L38 -8V8Z" fill="#cfe6ee" /><circle cx="8" cy="-2" r="1.6" fill="#1d2330" /></g>
    <path d="M286 344H392L380 414H300Z" fill="#39434f" /><path d="M276 410H404Q414 410 412 420Q410 430 398 430H284Q268 430 268 420Q268 410 276 410Z" fill="#2b323c" />
    <path d="M84 306L122 326L118 408Q104 412 96 406Z" fill="#39434f" /><path d="M190 344L170 362" fill="none" stroke="#5b6675" stroke-width="5" />
    <ellipse cx="167" cy="364" rx="4" ry="13" fill="#d9a62e" transform="rotate(40 167 364)"/><path d="M380 -30L60 226" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="2" />
    <path d="M380 -30L656 210" fill="none" stroke="${night ? "#aab4c0" : "#e9edf2"}" stroke-width="9" /><path d="M380 -30L656 210" fill="none" stroke="#e2703a" stroke-width="3" />
    <path d="M372 0L330 224M388 0L424 222" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="1.6" />
    <path d="M375 226V-30H385V226Z" fill="${night ? "#c9d0d9" : "#dfe5eb"}" stroke="#6b7685" stroke-width="1.5"/>
    <path d="M352 60H408" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="3" />
    <path d="M368 140Q270 126 176 142Q168 150 176 158H368Z" fill="${night ? "#c2683f" : "#e2703a"}" /><path d="M210 134V158" fill="none" stroke="#fff" stroke-width="3" />
    <path d="M250 134V158" fill="none" stroke="#fff" stroke-width="3" /><path d="M290 134V158" fill="none" stroke="#fff" stroke-width="3" />
    <path d="M330 134V158" fill="none" stroke="#fff" stroke-width="3" /><rect x="172" y="157" width="206" height="7" rx="3" fill="#aab4c0" />
    <path d="M200 227V197" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M450 220V190" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M520 217V187" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M590 213V183" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M96 199H200L450 190L590 183L664 178" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="1.6" />
    <path d="M632 210V178H672L664 206" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3.5" />
    <path d="M66 228V124M150 228V124" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="4.5" /><rect x="48" y="114" width="120" height="10" rx="2" fill="#17408f" />
    <path d="M68 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M88 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M108 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M128 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M148 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><rect x="48" y="114" width="120" height="3" rx="0" fill="#6f9bea" />
    <path d="M52 226V176" fill="none" stroke="#7a5532" stroke-width="3" /><path d="M50 176H28V194H50Z" fill="#fff" /><rect x="43" y="176" width="7" height="18" rx="0" fill="#24428f" />
    <rect x="28" y="176" width="7.5" height="18" rx="0" fill="#d6453a" /><path d="M206 200Q210 164 250 166L272 184H222Z" fill="#24587f" />
    <path d="M232 172L250 171L262 182H234Z" fill="#a9d6f2" opacity=".85"/><path d="M222 228V198Q223 184 240 183H404Q448 184 520 220Z" fill="url(#${uid}1b)" stroke="#5b6675" stroke-width="3"/>
    <path d="M58 230L76 300Q124 342 300 350Q484 350 590 300Q640 268 668 208Q440 226 58 230Z" fill="url(#${uid}1b)" />
    <g clip-path="url(#${uid}1r)"><rect x="226" y="186" width="390" height="160" rx="0" fill="url(#${uid}1i)" /><circle cx="300" cy="206" r="85" fill="url(#${uid}1l)" />
    <circle cx="420" cy="214" r="80" fill="url(#${uid}1l)" /></g><g clip-path="url(#${uid}1h)"><rect x="226" y="205" width="386" height="140" rx="0" fill="url(#${uid}1i)" />
    <circle cx="300" cy="206" r="85" fill="url(#${uid}1l)" /><circle cx="420" cy="214" r="80" fill="url(#${uid}1l)" /><path d="M96 268H216V330H96Z" fill="url(#${uid}1i)" />
    <rect x="40" y="322" width="600" height="40" rx="0" fill="#aab4c0" /><rect x="98" y="290" width="96" height="9" rx="0" fill="#94683a" />
    <rect x="98" y="278" width="94" height="14" rx="5" fill="#fff" /><path d="M128 276H190Q195 276 195 282V294H128Z" fill="#c2683f" />
    <rect x="100" y="270" width="26" height="13" rx="6" fill="#fff" stroke="#d5dbe2" stroke-width="1.5"/></g>
    <g clip-path="url(#${uid}1h)"><rect x="216" y="226" width="8" height="72" rx="0" fill="url(#${uid}1w)" /><rect x="444" y="216" width="8" height="110" rx="0" fill="url(#${uid}1w)" /></g>
    <rect x="108" y="300" width="68" height="21" rx="4" fill="#eef2f6" stroke="#4b5563" stroke-width="2.5"/><rect x="184" y="300" width="46" height="26" rx="4" fill="#4f8a63" />
    <rect x="192" y="291" width="28" height="11" rx="2" fill="#39434f" /><circle cx="186" cy="314" r="8" fill="#2b323c" /><circle cx="186" cy="314" r="3" fill="#aab4c0" />
    <path d="M200 306H224M200 313H224" fill="none" stroke="#2f5f42" stroke-width="2.5" /><path d="M230 316L250 214" fill="none" stroke="#94683a" stroke-width="4" />
    <path d="M244 316L262 214" fill="none" stroke="#94683a" stroke-width="4" /><path d="M233 300H249" fill="none" stroke="#94683a" stroke-width="4" />
    <path d="M236 280H252" fill="none" stroke="#94683a" stroke-width="4" /><path d="M240 260H256" fill="none" stroke="#94683a" stroke-width="4" />
    <path d="M244 240H260" fill="none" stroke="#94683a" stroke-width="4" />
    <rect x="276" y="200" width="36" height="14" rx="6" fill="${night ? "#1a2a4a" : "#a9d6f2"}" stroke="#5b6675" stroke-width="2.5"/>
    <rect x="326" y="200" width="36" height="14" rx="6" fill="${night ? "#1a2a4a" : "#a9d6f2"}" stroke="#5b6675" stroke-width="2.5"/>
    <rect x="404" y="200" width="36" height="14" rx="6" fill="${night ? "#1a2a4a" : "#a9d6f2"}" stroke="#5b6675" stroke-width="2.5"/>
    <rect x="266" y="274" width="82" height="46" rx="2" fill="#f3efe6" stroke="#c8b48f" stroke-width="1.5"/><rect x="263" y="267" width="88" height="8" rx="2" fill="#7a5532" />
    <rect x="308" y="278" width="34" height="34" rx="3" fill="#cfd6de" stroke="#8a95a3" stroke-width="2"/><rect x="312" y="288" width="26" height="18" rx="2" fill="#39434f" />
    <path d="M314 283H336" fill="none" stroke="#4b5563" stroke-width="2.5" /><rect x="271" y="280" width="30" height="34" rx="2" fill="#fff" stroke="#c8b48f" stroke-width="1.5"/>
    <rect x="294" y="292" width="3" height="10" rx="0" fill="#8a95a3" />
    <path d="M278 267V254Q278 247 285 247Q291 247 291 253" fill="none" stroke="#7b8694" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M314 252H336V264Q336 267 333 267H317Q314 267 314 264Z" fill="#1f7f95" /><path d="M336 256H345" fill="none" stroke="#2b323c" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M321 247q-4 -6 0 -11M330 247q-4 -6 0 -11" fill="none" stroke="#aab4c0" stroke-width="2" stroke-linecap="round"/>
    <rect x="268" y="222" width="76" height="18" rx="3" fill="url(#${uid}1w)" /><path d="M306 222V240" fill="none" stroke="#6d4523" stroke-width="1.5" />
    <path d="M376 191H384V320H376Z" fill="#cfd6de" stroke="#8a95a3" stroke-width="1"/><rect x="362" y="282" width="48" height="6" rx="2" fill="#7a5532" />
    <path d="M370 288V320M402 288V320" fill="none" stroke="#7a5532" stroke-width="3" />
    <path d="M364 270H374V278Q374 282 370 282H367Q364 282 364 278Z" fill="#fff" stroke="#b7c0ca" stroke-width="1"/><rect x="390" y="277" width="16" height="5" rx="1" fill="#d6453a" />
    <rect x="414" y="300" width="30" height="20" rx="2" fill="url(#${uid}1w)" /><rect x="408" y="290" width="36" height="12" rx="5" fill="#1f7f95" />
    <rect x="431" y="242" width="13" height="50" rx="6" fill="#2a93ab" /><rect x="416" y="272" width="17" height="18" rx="4" fill="#f2c14e" />
    <path d="M396 193V204" fill="none" stroke="#4b5563" stroke-width="2" /><path d="M387 216Q389 204 396 204T405 216Z" fill="#e2703a" /><circle cx="396" cy="217" r="4" fill="#fff3c4" />
    <g clip-path="url(#${uid}1h)"><rect x="456" y="296" width="150" height="20" rx="0" fill="url(#${uid}1w)" /></g><rect x="456" y="280" width="142" height="17" rx="7" fill="#fff" />
    <path d="M456 278H530Q536 278 536 284V298H456Z" fill="#1f7f95" /><rect x="560" y="268" width="36" height="16" rx="8" fill="#fff" stroke="#d5dbe2" stroke-width="1.5"/>
    <rect x="456" y="232" width="72" height="20" rx="3" fill="url(#${uid}1w)" /><path d="M492 232V252" fill="none" stroke="#6d4523" stroke-width="1.5" />
    <rect x="500" y="206" width="36" height="7" rx="2" fill="#a9d6f2" stroke="#5b6675" stroke-width="2"/><path d="M612 226L648 220Q636 250 612 272Z" fill="#8a95a3" />
    <path d="M622 262q-3 -10 4 -14t-2 -14" fill="none" stroke="#39434f" stroke-width="3" stroke-dasharray="4 2.5"/><rect x="224" y="316" width="340" height="6" rx="0" fill="#94683a" />
    <rect x="400" y="324" width="46" height="20" rx="2" fill="#12171e" /><rect x="403" y="327" width="40" height="14" rx="0" fill="#26313d" /><path d="M94 229H214V264H112Z" fill="#e2d0ac" />
    <rect x="94" y="258" width="122" height="8" rx="0" fill="#b98850" /><path d="M108 258V266" fill="none" stroke="#94683a" stroke-width="1.5" />
    <path d="M120 258V266" fill="none" stroke="#94683a" stroke-width="1.5" /><path d="M132 258V266" fill="none" stroke="#94683a" stroke-width="1.5" />
    <path d="M144 258V266" fill="none" stroke="#94683a" stroke-width="1.5" /><path d="M156 258V266" fill="none" stroke="#94683a" stroke-width="1.5" />
    <path d="M168 258V266" fill="none" stroke="#94683a" stroke-width="1.5" /><path d="M180 258V266" fill="none" stroke="#94683a" stroke-width="1.5" />
    <path d="M192 258V266" fill="none" stroke="#94683a" stroke-width="1.5" /><path d="M204 258V266" fill="none" stroke="#94683a" stroke-width="1.5" />
    <rect x="172" y="242" width="42" height="17" rx="2" fill="url(#${uid}1w)" /><rect x="170" y="238" width="46" height="6" rx="2" fill="#1f7f95" />
    <path d="M126 260L130 226H138L142 260Z" fill="#5b6675" /><circle cx="134" cy="222" r="22" fill="none" stroke="#39434f" stroke-width="4"/>
    <path d="M134 200V244M112 222H156" fill="none" stroke="#39434f" stroke-width="2" /><path d="M94 229V262" fill="none" stroke="#8a95a3" stroke-width="4" />
    <path d="M58 230L76 300Q124 342 300 350Q484 350 590 300Q640 268 668 208" fill="none" stroke="#a53a30" stroke-width="7" />
    <path d="M58 230L76 298" fill="none" stroke="#24587f" stroke-width="7" /><path d="M592 299Q640 268 668 208" fill="none" stroke="#24587f" stroke-width="7" />
    <path d="M54 230H94M214 229L230 228M516 219Q600 214 672 207" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/>
    <path d="M4 302q10 -6 20 0t20 0" fill="none" stroke="${night ? "#7fb7c8" : "#fff"}" stroke-width="2.5" opacity=".75" stroke-linecap="round"/>
    <path d="M26 322q10 -6 20 0t20 0" fill="none" stroke="${night ? "#7fb7c8" : "#fff"}" stroke-width="2.5" opacity=".75" stroke-linecap="round"/>
    <path d="M660 306q10 -6 20 0t20 0" fill="none" stroke="${night ? "#7fb7c8" : "#fff"}" stroke-width="2.5" opacity=".75" stroke-linecap="round"/>
    <path d="M676 330q10 -6 20 0t20 0" fill="none" stroke="${night ? "#7fb7c8" : "#fff"}" stroke-width="2.5" opacity=".75" stroke-linecap="round"/>
    <path d="M620 344q10 -6 20 0t20 0" fill="none" stroke="${night ? "#7fb7c8" : "#fff"}" stroke-width="2.5" opacity=".75" stroke-linecap="round"/>
    <path d="M664 212Q666 330 648 400Q640 424 616 430L572 434" fill="none" stroke="#39434f" stroke-width="5" />
    <path d="M664 212Q666 330 648 400Q640 424 616 430L572 434" fill="none" stroke="#dfe5eb" stroke-width="3" stroke-dasharray="5 3"/>
    <path d="M572 434H540M548 422Q532 434 548 446" fill="none" stroke="#2b323c" stroke-width="6" stroke-linecap="round"/>`;
// The van seen from outside.
export const vnVan = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#cdd4dd" : "#ffffff"}"/>
    <stop offset="1" stop-color="${night ? "#8d97a5" : "#dde3ea"}"/></linearGradient>
    <clipPath id="${uid}1c"><path d="M42 380V170Q42 148 64 147H436Q466 147 484 161L592 260Q640 268 660 294Q675 314 675 348V374Q675 386 663 386H42Z"/></clipPath></defs>
    <rect x="88" y="137" width="176" height="8" rx="2" fill="#17408f" /><path d="M110 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M132 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M154 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M176 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M198 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M220 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M242 137V145" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <rect x="88" y="137" width="176" height="2.5" rx="0" fill="#6f9bea" /><rect x="98" y="145" width="8" height="4" rx="0" fill="#5b6472" />
    <rect x="246" y="145" width="8" height="4" rx="0" fill="#5b6472" /><path d="M284 147L288 134H330L334 147Z" fill="#aeb8c4" />
    <rect x="290" y="131" width="38" height="5" rx="2" fill="#dfe5eb" /><rect x="352" y="137" width="30" height="10" rx="4" fill="#c4ccd6" />
    <path d="M416 147L410 112" fill="none" stroke="#4b5563" stroke-width="2.5" />
    <path d="M42 380V170Q42 148 64 147H436Q466 147 484 161L592 260Q640 268 660 294Q675 314 675 348V374Q675 386 663 386H42Z" fill="url(#${uid}1)" stroke="#6b7685" stroke-width="2.5"/>
    <g clip-path="url(#${uid}1c)"><path d="M42 318H680V332H42Z" fill="#e2703a" /><path d="M42 336H680V342H42Z" fill="#1f7f95" />
    <path d="M180 386L300 318H330L212 386Z" fill="#e2703a" opacity=".85"/><rect x="42" y="364" width="640" height="24" rx="0" fill="#7b8694" /></g>
    <path d="M476 168Q486 172 494 180L582 262H476Z" fill="${night ? "#1f3246" : "#4c7894"}" /><path d="M500 192L566 252" fill="none" stroke="#fff" stroke-width="5" opacity=".3"/>
    <rect x="66" y="196" width="112" height="58" rx="9" fill="${night ? "#ffdc85" : "#6d9cbb"}" stroke="#38434f" stroke-width="4"/>
    <rect x="72" y="202" width="14" height="46" rx="3" fill="#fff" opacity=".55"/><path d="M116.4 200L99.6 250H113.03999999999999L129.84 200Z" fill="#fff" opacity=".25"/>
    <rect x="214" y="196" width="92" height="58" rx="9" fill="${night ? "#ffdc85" : "#6d9cbb"}" stroke="#38434f" stroke-width="4"/>
    <rect x="220" y="202" width="14" height="46" rx="3" fill="#fff" opacity=".55"/><path d="M255.4 200L241.6 250H252.64L266.44 200Z" fill="#fff" opacity=".25"/>
    <rect x="338" y="196" width="104" height="58" rx="9" fill="${night ? "#ffdc85" : "#6d9cbb"}" stroke="#38434f" stroke-width="4"/>
    <path d="M384.8 200L369.2 250H381.68L397.28 200Z" fill="#fff" opacity=".25"/>
    <path d="M200 160V364M326 160V364M200 290H326M460 160V364M592 262V340Q592 356 580 356H526" fill="none" stroke="#8a95a3" stroke-width="2" />
    <path d="M54 276H200" fill="none" stroke="#8a95a3" stroke-width="3" /><rect x="306" y="282" width="16" height="5" rx="2" fill="#38434f" />
    <rect x="472" y="282" width="16" height="5" rx="2" fill="#38434f" /><path d="M560 236Q574 232 578 246V268Q566 270 560 262Z" fill="#2b323c" />
    <rect x="330" y="152" width="126" height="9" rx="4" fill="#38434f" />
    <path d="M628 284Q650 286 660 304L664 318Q640 316 630 300Z" fill="${night ? "#fff3c9" : "#eef5fb"}" stroke="#7b8694" stroke-width="2"/>
    <circle cx="648" cy="304" r="6" fill="${night ? "#ffe08a" : "#fff"}" stroke="#9aa5b2" stroke-width="1.5"/><path d="M636 336H675V350H640Z" fill="#2f3742" />
    <path d="M642 343H674" fill="none" stroke="#5b6675" stroke-width="2" /><path d="M600 362H675V374Q675 386 663 386H600Z" fill="#5b6472" /><circle cx="655" cy="370" r="5" fill="#e8edf2" />
    <rect x="40" y="262" width="8" height="40" rx="3" fill="#d6453a" /><rect x="40" y="262" width="8" height="12" rx="3" fill="#f2a516" />
    <path d="M103 387A47 47 0 0 1 197 387Z" fill="#2b323c" /><path d="M528 387A47 47 0 0 1 622 387Z" fill="#2b323c" /><circle cx="150" cy="384" r="37" fill="#20262f" />
    <circle cx="150" cy="384" r="31" fill="#2f3742" /><circle cx="150" cy="384" r="25" fill="#cfd6de" /><circle cx="150" cy="384" r="21" fill="#aab4c0" />
    <circle cx="163.4" cy="389.4" r="4" fill="#4a5462" /><circle cx="155.7" cy="397.3" r="4" fill="#4a5462" /><circle cx="144.6" cy="397.4" r="4" fill="#4a5462" />
    <circle cx="136.7" cy="389.7" r="4" fill="#4a5462" /><circle cx="136.6" cy="378.6" r="4" fill="#4a5462" /><circle cx="144.3" cy="370.7" r="4" fill="#4a5462" />
    <circle cx="155.4" cy="370.6" r="4" fill="#4a5462" /><circle cx="163.3" cy="378.3" r="4" fill="#4a5462" /><circle cx="150" cy="384" r="7" fill="#e8edf2" />
    <circle cx="150" cy="384" r="3.5" fill="#7b8694" /><circle cx="575" cy="384" r="37" fill="#20262f" /><circle cx="575" cy="384" r="31" fill="#2f3742" />
    <circle cx="575" cy="384" r="25" fill="#cfd6de" /><circle cx="575" cy="384" r="21" fill="#aab4c0" /><circle cx="588.4" cy="389.4" r="4" fill="#4a5462" />
    <circle cx="580.7" cy="397.3" r="4" fill="#4a5462" /><circle cx="569.6" cy="397.4" r="4" fill="#4a5462" /><circle cx="561.7" cy="389.7" r="4" fill="#4a5462" />
    <circle cx="561.6" cy="378.6" r="4" fill="#4a5462" /><circle cx="569.3" cy="370.7" r="4" fill="#4a5462" /><circle cx="580.4" cy="370.6" r="4" fill="#4a5462" />
    <circle cx="588.3" cy="378.3" r="4" fill="#4a5462" /><circle cx="575" cy="384" r="7" fill="#e8edf2" /><circle cx="575" cy="384" r="3.5" fill="#7b8694" />`;
// The boat seen from outside, its sails stowed.
export const vnBoat = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#c3cbd6" : "#ffffff"}"/>
    <stop offset="1" stop-color="${night ? "#8d97a5" : "#d6dde5"}"/></linearGradient></defs><path d="M380 20L60 226" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="2" />
    <path d="M380 20L656 210" fill="none" stroke="${night ? "#aab4c0" : "#e9edf2"}" stroke-width="9" /><path d="M380 20L656 210" fill="none" stroke="#e2703a" stroke-width="3" />
    <path d="M372 50L330 224M388 50L424 222" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="1.6" />
    <path d="M375 226V20H385V226Z" fill="${night ? "#c9d0d9" : "#dfe5eb"}" stroke="#6b7685" stroke-width="1.5"/>
    <path d="M352 110H408" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="3" />
    <path d="M368 140Q270 126 176 142Q168 150 176 158H368Z" fill="${night ? "#c2683f" : "#e2703a"}" /><path d="M210 134V158" fill="none" stroke="#fff" stroke-width="3" />
    <path d="M250 134V158" fill="none" stroke="#fff" stroke-width="3" /><path d="M290 134V158" fill="none" stroke="#fff" stroke-width="3" />
    <path d="M330 134V158" fill="none" stroke="#fff" stroke-width="3" /><rect x="172" y="157" width="206" height="7" rx="3" fill="#aab4c0" />
    <path d="M200 227V197" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M450 220V190" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M520 217V187" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M590 213V183" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M96 199H200L450 190L590 183L664 178" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="1.6" />
    <path d="M632 210V178H672L664 206" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3.5" />
    <path d="M66 228V124M150 228V124" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="4.5" /><rect x="48" y="114" width="120" height="10" rx="2" fill="#17408f" />
    <path d="M68 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M88 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M108 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M128 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M148 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><rect x="48" y="114" width="120" height="3" rx="0" fill="#6f9bea" />
    <path d="M52 226V176" fill="none" stroke="#7a5532" stroke-width="3" /><path d="M50 176H28V194H50Z" fill="#fff" /><rect x="43" y="176" width="7" height="18" rx="0" fill="#24428f" />
    <rect x="28" y="176" width="7.5" height="18" rx="0" fill="#d6453a" /><path d="M206 200Q210 164 250 166L272 184H222Z" fill="#24587f" />
    <path d="M232 172L250 171L262 182H234Z" fill="#a9d6f2" opacity=".85"/><path d="M222 228V198Q223 184 240 183H404Q448 184 520 220Z" fill="url(#${uid}1)" stroke="#6b7685" stroke-width="2"/>
    <rect x="252" y="196" width="40" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" /><rect x="306" y="196" width="40" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" />
    <rect x="412" y="196" width="34" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" />
    <path d="M58 230L76 300Q124 342 300 350Q484 350 590 300Q640 268 668 208Q440 226 58 230Z" fill="url(#${uid}1)" stroke="#6b7685" stroke-width="2.5"/>
    <path d="M62 244L66 258Q440 254 648 238L655 226Q440 242 62 244Z" fill="#24587f" /><rect x="250" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" />
    <rect x="330" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" /><rect x="440" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" />
    <path d="M68 270L76 300Q124 342 300 350Q484 350 590 300L610 286Q440 296 72 288Z" fill="#a53a30" />`;
// The boat under sail.
export const vnBoatSailing = ({ night, uid }) =>
  `<defs><linearGradient id="${uid}1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${night ? "#c3cbd6" : "#ffffff"}"/>
    <stop offset="1" stop-color="${night ? "#8d97a5" : "#d6dde5"}"/></linearGradient></defs><path d="M380 20L60 226" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="2" />
    <path d="M372 50L330 224M388 50L424 222" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="1.6" />
    <path d="M375 226V20H385V226Z" fill="${night ? "#c9d0d9" : "#dfe5eb"}" stroke="#6b7685" stroke-width="1.5"/>
    <path d="M352 110H408" fill="none" stroke="${night ? "#aab4c0" : "#7b8694"}" stroke-width="3" />
    <path d="M386 28L652 206Q520 208 402 196Q438 110 386 28Z" fill="${night ? "#c8d0dc" : "#ffffff"}" stroke="#aab4c0" stroke-width="2"/>
    <path d="M370 26Q262 74 178 158H370Z" fill="${night ? "#b9c2cf" : "#f4f7fa"}" stroke="#aab4c0" stroke-width="2"/>
    <path d="M312 64L370 70M250 110L370 118" fill="none" stroke="#aab4c0" stroke-width="2" /><rect x="172" y="157" width="206" height="7" rx="3" fill="#aab4c0" />
    <path d="M200 227V197" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M450 220V190" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M520 217V187" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M590 213V183" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3" />
    <path d="M96 199H200L450 190L590 183L664 178" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="1.6" />
    <path d="M632 210V178H672L664 206" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="3.5" />
    <path d="M66 228V124M150 228V124" fill="none" stroke="${night ? "#c9d0d9" : "#8a95a3"}" stroke-width="4.5" /><rect x="48" y="114" width="120" height="10" rx="2" fill="#17408f" />
    <path d="M68 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M88 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M108 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><path d="M128 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" />
    <path d="M148 114V124" fill="none" stroke="#7fa6ea" stroke-width="1.5" /><rect x="48" y="114" width="120" height="3" rx="0" fill="#6f9bea" />
    <path d="M52 226V176" fill="none" stroke="#7a5532" stroke-width="3" /><path d="M50 176H28V194H50Z" fill="#fff" /><rect x="43" y="176" width="7" height="18" rx="0" fill="#24428f" />
    <rect x="28" y="176" width="7.5" height="18" rx="0" fill="#d6453a" /><path d="M206 200Q210 164 250 166L272 184H222Z" fill="#24587f" />
    <path d="M232 172L250 171L262 182H234Z" fill="#a9d6f2" opacity=".85"/><path d="M222 228V198Q223 184 240 183H404Q448 184 520 220Z" fill="url(#${uid}1)" stroke="#6b7685" stroke-width="2"/>
    <rect x="252" y="196" width="40" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" /><rect x="306" y="196" width="40" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" />
    <rect x="412" y="196" width="34" height="13" rx="5" fill="${night ? "#ffdc85" : "#28415a"}" />
    <path d="M58 230L76 300Q124 342 300 350Q484 350 590 300Q640 268 668 208Q440 226 58 230Z" fill="url(#${uid}1)" stroke="#6b7685" stroke-width="2.5"/>
    <path d="M62 244L66 258Q440 254 648 238L655 226Q440 242 62 244Z" fill="#24587f" /><rect x="250" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" />
    <rect x="330" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" /><rect x="440" y="266" width="34" height="9" rx="4" fill="${night ? "#ffdc85" : "#28415a"}" />
    <path d="M68 270L76 300Q124 342 300 350Q484 350 590 300L610 286Q440 296 72 288Z" fill="#a53a30" />`;
// Behind the boat: the headlands and the lighthouse.
export const vnShore = ({ night }) =>
  `<path d="M150 66L176 54L214 50L236 60L250 66Z" fill="${night ? "#31403f" : "#a9a08a"}" /><path d="M176 54L214 50L236 60L212 55L180 58Z" fill="${night ? "#2f5a3f" : "#7fae58"}" />
    <path d="M336 66L346 50L380 46V66Z" fill="${night ? "#31403f" : "#a9a08a"}" /><path d="M346 50L380 46V52L350 55Z" fill="${night ? "#2f5a3f" : "#7fae58"}" />
    <path d="M362 47L363.5 34H368.5L370 47Z" fill="#fff" /><rect x="362.6" y="39" width="6.8" height="3" rx="0" fill="#d6453a" />
    <rect x="363.7" y="30.5" width="4.6" height="3.6" rx="0" fill="#ffe27a" /><path d="M362.5 31L366 27.5L369.5 31Z" fill="#b03329" />`;
// Behind the van: the sea, the headland and the pines.
export const vnCamp = ({ night }) =>
  `<rect x="210" y="54" width="170" height="24" rx="0" fill="${night ? "#1d4a66" : "#7cc3d6"}" />
    <path d="M118 78L142 60L176 44L206 48L228 66L250 84H118Z" fill="${night ? "#31403f" : "#a9a08a"}" />
    <path d="M132 67L150 54L176 44L206 48L222 60L204 53L176 51L154 60Z" fill="${night ? "#2f5a3f" : "#7fae58"}" />
    <path d="M100 84Q180 66 250 74T380 68V84Z" fill="${night ? "#23483a" : "#a5cd7d"}" /><rect x="180.81" y="78.92" width="2.3800000000000003" height="4.08" rx="0" fill="#6d4c33" />
    <path d="M182 58.5L172.8 79.6H191.2Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M182 53.8L174.5 71.4H189.5Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M182 49L176.6 63.3H187.4Z" fill="${night ? "#21523c" : "#5d9f63"}" /><rect x="195.09" y="80.88" width="1.8200000000000003" height="3.12" rx="0" fill="#6d4c33" />
    <path d="M196 65.3L189 81.4H203Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M196 61.6L190.3 75.2H201.7Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M196 58L191.8 68.9H200.2Z" fill="${night ? "#21523c" : "#5d9f63"}" /><rect x="370.39" y="78.48" width="3.22" height="5.52" rx="0" fill="#6d4c33" />
    <path d="M372 50.9L359.6 79.4H384.4Z" fill="${night ? "#183f2f" : "#43814c"}" /><path d="M372 44.4L361.9 68.4H382.1Z" fill="${night ? "#21523c" : "#5d9f63"}" />
    <path d="M372 38L364.6 57.3H379.4Z" fill="${night ? "#21523c" : "#5d9f63"}" />`;
