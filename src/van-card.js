/**
 * van-card / van-mini-card: a camper van or a boat, cut open: the tanks, the gas, the battery and the sun where they are on
 * board, how many days one can stay, and the list before leaving.
 * https://github.com/juju35/ha-van-card
 */

// The usage of a day is worked out from the last week.
const VN_PAST = 7 * RC_DAY;
// Beyond this many days a tank or the battery does not limit the stay.
const VN_FAR = 10;

// What is pressed or run, and has no state of its own.
const VN_PRESS = /^(button|input_button|scene|script)\./;

// ── Banner ───────────────────────────────────────────────────────────────────
// The scene: the van by the sea, or the boat at anchor, under sail, or dragging its anchor in a chop.
const vnScene = ({ boat, sailing, rough }) => ({ night, animate, uid }) => {
  const [r, g] = [night ? "#101a34" : rough ? "#9fb0c4" : "#c4e2f7", night ? "#3a3f66" : rough ? "#d6dee7" : "#fdeedb"];
  const stars = night ? rcStars([[20, 12, 0.8], [96, 8, 0.7], [150, 10, 0.7], [180, 12, 0.8], [232, 9, 0.9], [262, 20, 0.7], [296, 8, 0.8], [330, 14, 0.7]]) : "";
  const sun = night ? '<circle cx="204" cy="15" r="7" fill="#f3eccb"/>' : rough ? "" : '<circle cx="204" cy="16" r="9" fill="#ffd96a"/>';
  const base = { sky: `linear-gradient(${r},${g})`, box: "150 4 230 80" };
  if (!boat) {
    const ground = night ? "#33453a" : "#7fa757";
    const smoke = animate ? `<g transform="translate(200 -12.500) scale(.23)">${rcMove("200 -12.500;200 -12.900;200 -12.500", RC_LOOP)}` : '<g transform="translate(200 -12.500) scale(.23)">';
    return { ...base, back: `${stars}<path d="M0 80Q80 62 170 70T380 64V80Z" fill="${night ? "#23483a" : "#a5cd7d"}"/>`, room: `${sun}${vnCamp({ night })}<ellipse cx="282" cy="84" rx="76" ry="2.5" opacity=".25"/>${smoke}${vnVan({ night, uid })}</g>`, ground };
  }
  const line = night ? "#7fb7c8" : "#fff";
  const a = rough ? -5 : -2.4;
  const ripples = [[10, 68], [66, 72], [118, 67], [160, 74], [196, 66], [232, 72], [268, 67], [304, 73], [340, 68], [30, 77], [92, 78], [214, 77], [286, 78], [350, 77]].map(([x, y]) => `<path d="M${x} ${y}q5 ${a} 10 0t10 0t10 0" stroke="${line}" stroke-width="1.1" fill="none" opacity=".75"/>`).join("");
  const tilt = rough ? -6 : sailing ? 3 : 0;
  const swing = rough ? 4 : 1.2;
  const rock = animate ? rcMove(`${tilt - swing} 60 60;${tilt + swing} 60 60;${tilt - swing} 60 60`, rough ? RC_LOOP / 2 : RC_LOOP, 0, "rotate") : "";
  const swell = `<path d="M100 69${"q8 -3 16 0t16 0".repeat(10)}V84H100Z" fill="${night ? "#174058" : "#3f9dba"}" opacity=".96"/>`;
  return {
    ...base,
    back: `${stars}<defs>${rcLg(`${uid}e`, night ? "#1d4a66" : "#6cc1d6", night ? "#123247" : "#2b8bab")}</defs><rect y="60" width="380" height="20" fill="url(#${uid}e)"/><g>${animate ? rcMove("0 0;6 0;0 0", RC_LOOP) : ""}${ripples}</g>`,
    room: `${sun}${vnShore({ night })}<g transform="translate(212 7)"><g transform="rotate(${tilt} 60 60)">${rock}<g transform="scale(.205)">${sailing ? vnBoatSailing({ night, uid }) : vnBoat({ night, uid })}</g></g></g>${swell}${sailing ? "" : `<path d="M349 50L358 70" stroke="${line}" stroke-width="1.2" stroke-dasharray="2 1.5"/>`}`,
    ground: night ? "#0c2636" : "#1c6b88",
  };
};

// ── Cutaway ──────────────────────────────────────────────────────────────────
// The labels over the cutaway: an icon and a value, wired to the thing they read. By vehicle: the tank or the battery it
// fills ([x, y, width, height]), the wire, and where the label sits.
const VN_ICONS = {
  fresh: "M12,20A6,6 0 0,1 6,14C6,10 12,3.25 12,3.25C12,3.25 18,10 18,14A6,6 0 0,1 12,20Z",
  grey: "M12,3.77L11.25,4.61C11.25,4.61 9.97,6.06 8.68,7.94C7.39,9.82 6,12.07 6,14.23A6,6 0 0,0 12,20.23A6,6 0 0,0 18,14.23C18,12.07 16.61,9.82 15.32,7.94C14.03,6.06 12.75,4.61 12.75,4.61L12,3.77M12,6.9C12.44,7.42 12.84,7.85 13.68,9.07C14.89,10.83 16,13.07 16,14.23C16,16.45 14.22,18.23 12,18.23C9.78,18.23 8,16.45 8,14.23C8,13.07 9.11,10.83 10.32,9.07C11.16,7.85 11.56,7.42 12,6.9Z",
  black: "M20.84 22.73L16.29 18.18C15.2 19.3 13.69 20 12 20C8.69 20 6 17.31 6 14C6 12.67 6.67 11.03 7.55 9.44L1.11 3L2.39 1.73L22.11 21.46L20.84 22.73M18 14C18 10 12 3.25 12 3.25S10.84 4.55 9.55 6.35L17.95 14.75C18 14.5 18 14.25 18 14Z",
  gas: "M16,9V14L16,20A2,2 0 0,1 14,22H10A2,2 0 0,1 8,20V14L8,9C8,7.14 9.27,5.57 11,5.13V4H9V2H15V4H13V5.13C14.73,5.57 16,7.14 16,9Z",
  battery: "M4,3V6H1V20H23V6H20V3H14V6H10V3H4M3,8H21V18H3V8M15,10V12H13V14H15V16H17V14H19V12H17V10H15M5,12V14H11V12H5Z",
  solar: "M12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9M12,2L14.39,5.42C13.65,5.15 12.84,5 12,5C11.16,5 10.35,5.15 9.61,5.42L12,2M3.34,7L7.5,6.65C6.9,7.16 6.36,7.78 5.94,8.5C5.5,9.24 5.25,10 5.11,10.79L3.34,7M3.36,17L5.12,13.23C5.26,14 5.53,14.78 5.95,15.5C6.37,16.24 6.91,16.86 7.5,17.37L3.36,17M20.65,7L18.88,10.79C18.74,10 18.47,9.23 18.05,8.5C17.63,7.78 17.1,7.15 16.5,6.64L20.65,7M20.64,17L16.5,17.36C17.09,16.85 17.62,16.22 18.04,15.5C18.46,14.77 18.73,14 18.87,13.21L20.64,17M12,22L9.59,18.56C10.33,18.83 11.14,19 12,19C12.82,19 13.63,18.83 14.37,18.56L12,22Z",
  inside: "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",
  fuel: "M3,2H6C6.28,2 6.53,2.11 6.71,2.29L8.79,4.38L9.59,3.59C10,3.2 10.5,3 11,3H17C17.5,3 18,3.2 18.41,3.59L19.41,4.59C19.8,5 20,5.5 20,6V19A2,2 0 0,1 18,21H8A2,2 0 0,1 6,19V13L6,12V8C6,7.5 6.2,7 6.59,6.59L7.38,5.79L5.59,4H3V2M11,5V7H17V5H11M11.41,11L9.41,9H8V10.41L10,12.41V15.59L8,17.59V19H9.41L11.41,17H14.59L16.59,19H18V17.59L16,15.59V12.41L18,10.41V9H16.59L14.59,11H11.41M12,13H14V15H12V13Z",
  anchor: "M12 2A3 3 0 0 0 9 5A3 3 0 0 0 11 7.83V9H8V11H11V19.92C10.26 19.79 9.5 19.58 8.79 19.27C8.05 18.95 7.4 18.56 6.82 18.09C6.24 17.62 5.78 17.11 5.44 16.55L7 15L3 12V15C3 15.97 3.27 16.88 3.82 17.72C4.37 18.56 5.09 19.31 6 19.95C6.87 20.59 7.84 21.09 8.88 21.45C9.93 21.81 10.97 22 12 22C13.03 22 14.07 21.8 15.12 21.44C16.16 21.08 17.13 20.58 18 19.95C18.92 19.31 19.63 18.57 20.18 17.72C20.73 16.88 21 15.97 21 15V12L17 15L18.56 16.55C18.22 17.11 17.76 17.62 17.18 18.09C16.6 18.56 15.95 18.95 15.21 19.27C14.5 19.58 13.74 19.79 13 19.92V11H16V9H13V7.82A3 3 0 0 0 15 5A3 3 0 0 0 12 2M12 4A1 1 0 0 1 13 5A1 1 0 0 1 12 6A1 1 0 0 1 11 5A1 1 0 0 1 12 4Z",
};
const VN_COLORS = { fresh: "#3f8fe0", grey: "#929ead", black: "#6b5a4a", fuel: "#d9a62e", gas: "#c96f00", battery: "#2f9e5f", solar: "#f2a516", inside: "#d6453a", anchor: "#1f62c4" };
const VN_SPOTS = {
  van: {
    solar: { wire: "M180 124V136", at: [114, 84] },
    inside: { at: [566, 150] },
    gas: { wire: "M81 350V446", at: [12, 446] },
    fresh: { tank: [206, 366, 120, 42], wire: "M266 408V446", at: [186, 446] },
    grey: { tank: [340, 366, 120, 42], wire: "M400 408V430H430V446", at: [362, 446] },
    battery: { cell: [487, 335, 38, 18], wire: "M506 356V428H610V446", at: [540, 446] },
  },
  boat: {
    solar: { wire: "M108 102V113", at: [40, 62] },
    inside: { at: [566, 120] },
    fuel: { tank: [108, 300, 68, 21], wire: "M142 324V430H90V452", at: [12, 452] },
    fresh: { tank: [262, 324, 104, 24], wire: "M300 348V452", at: [234, 452] },
    battery: { cell: [403, 327, 40, 14], wire: "M424 344V452", at: [400, 452] },
    anchor: { wire: "M612 432V452", at: [562, 452] },
  },
};
const vnTank = ([x, y, w, h], pct, color) => {
  const f = ((h - 6) * Math.min(100, Math.max(0, pct))) / 100;
  const t = (y + h - 3 - f).toFixed(1);
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#eef2f6" stroke="#4b5563" stroke-width="2.5"/><path d="M${x + 3} ${t}q${w / 8} -4 ${w / 4} 0t${w / 4} 0t${w / 4} 0t${w / 4 - 6} 0V${y + h - 3}H${x + 3}Z" fill="${color}"/><rect x="${x + w * 0.42}" y="${y - 5}" width="18" height="6" rx="2" fill="${color}"/>`;
};
// `values`: { <role>: { text, pct } }.
const vnCutaway = ({ boat, night, uid, values, label }) => {
  const spots = VN_SPOTS[boat ? "boat" : "van"];
  const tanks = [];
  const wires = [];
  const chips = [];
  for (const [role, s] of Object.entries(spots)) {
    const v = values[role];
    // A volume without its tank's size: half full, its label gives it.
    if (s.tank) tanks.push(vnTank(s.tank, v ? (v.pct ?? 50) : 0, VN_COLORS[role]));
    if (s.cell && v?.pct != null) tanks.push(`<rect x="${s.cell[0]}" y="${s.cell[1]}" width="${((s.cell[2] * v.pct) / 100).toFixed(1)}" height="${s.cell[3]}" rx="1" fill="${v.pct <= 15 ? "#e0584a" : "#4fbf82"}"/>`);
    if (!v) continue;
    const w = 50 + v.text.length * 12.5;
    if (s.wire) wires.push(`<path d="${s.wire}" fill="none" stroke="#fff" stroke-width="5" opacity=".9"/><path d="${s.wire}" fill="none" stroke="${VN_COLORS[role]}" stroke-width="2.5"/>`);
    const x = Math.min(s.at[0], 706 - w);
    chips.push(`<g transform="translate(${x.toFixed(1)} ${s.at[1]})"><rect width="${w.toFixed(1)}" height="40" rx="20" fill="#fff"/><path transform="translate(12 8)" d="${VN_ICONS[role]}" fill="${VN_COLORS[role]}"/><text x="41" y="27.500">${rcEsc(v.text)}</text></g>`);
  }
  return `<svg class="cut" viewBox="0 0 712 500" role="img" aria-label="${rcEsc(label)}">${boat ? vnBoatCut({ night, uid }) : vnVanCut({ night, uid })}${tanks.join("")}${wires.join("")}${chips.join("")}</svg>`;
};

// ── Card ─────────────────────────────────────────────────────────────────────
// What limits the stay: { tone, icon, fills }.
const VN_STOCK = { fresh: ["blue", "mdi:water"], grey: ["grey", "mdi:water-outline", true], black: ["grey", "mdi:toilet", true], gas: ["amber", "mdi:gas-cylinder"], battery: ["green", "mdi:car-battery"] };

class VanCard extends RcSceneCard {
  static tag = "van-card";
  static i18n = CD_I18N;
  static defaults = { low: 15, anchor_radius: 40, illustration: true, illustration_theme: "auto", show_subtitle: true, animations: true };

  static getStubConfig() {
    return {};
  }

  _roles() {
    return this._find(() => vnDiscover(this._hass, this._config));
  }

  _controls() {
    return (Array.isArray(this._config.controls) ? this._config.controls : []).map((x) => (typeof x === "string" ? { entity: x } : x)).filter((x) => x?.entity);
  }

  _used(r) {
    const checks = (Array.isArray(this._config.checks) ? this._config.checks : []).map((x) => x?.entity || x);
    return [...Object.values(r), ...checks, ...this._controls().map((x) => x.entity)].filter((id) => typeof id === "string");
  }

  _model(r, now) {
    const c = this._config;
    const st = (id) => this._st(id);
    const boat = r.boat;
    const base = { none: false, name: c.title || this._t(boat ? "title_boat" : "title_van"), icon: boat ? "mdi:sail-boat" : "mdi:van-utility", r, now, boat };
    const ids = Object.values(r).filter((id) => typeof id === "string");
    if (!ids.length) return { ...base, none: true, state: "none", hint: this._t("none"), scene: vnScene({ boat }) };
    if (ids.every((id) => rcGone(st(id)))) return { ...base, state: "offline", hint: this._t("offline_hint"), scene: vnScene({ boat }) };

    const past = this._history(Object.keys(VN_STOCK).map((k) => r[k]), VN_PAST, RC_HOUR);
    const stock = [];
    for (const [k, [tone, icon, fills]] of Object.entries(VN_STOCK)) {
      const s = st(r[k]);
      const size = c[`${k}_size`];
      const level = vnLevel(s, size);
      if (!level) continue;
      // Two percent of a tank slopping about, or of the battery's gauge, is no usage.
      const noise = level.unit ? (Number(size) || 50) * 0.02 : 2;
      const rate = k === "battery" ? vnTrend(past?.[r[k]], now) : vnRate(past?.[r[k]], now, !!fills, noise);
      const days = vnDays(s, rate, size, !!fills);
      const bad = level.pct != null && (fills ? level.pct >= 100 - c.low : level.pct <= c.low);
      stock.push({ k, tone, icon, fills, id: r[k], ...level, days, bad });
    }
    const first = stock.filter((x) => x.days != null && x.days < VN_FAR).sort((a, b) => a.days - b.days)[0];
    const checks = vnChecks(c.checks, st);

    const speed = rcNum(st(r.speed));
    const anchor = rcNum(st(r.anchor));
    const moving = speed != null && speed > (boat ? 1 : 5);
    const low = stock.find((x) => x.bad);
    let state = "ok";
    if (boat && st(r.bilge)?.state === "on") state = "bilge";
    else if (boat && !moving && anchor != null && anchor > c.anchor_radius) state = "dragging";
    else if (low) state = `low_${low.k}`;
    else if (moving) state = boat ? "sailing" : "driving";
    else if (boat && anchor != null) state = "anchored";
    const level = state.startsWith("low_") || state === "bilge" || state === "dragging" ? "bad" : ["sailing", "driving", "anchored"].includes(state) ? "info" : "ok";
    return { ...base, state: level, word: state, stock, first, checks, speed, anchor, moving, scene: vnScene({ boat, sailing: moving, rough: state === "dragging" }) };
  }

  _status(m) {
    return m.word ? this._t(`st_${m.word}`) : this._t("st_offline");
  }

  // A reading with its unit: "13.4 V", "14 m".
  _read(id, digits) {
    const s = this._st(id);
    const v = rcNum(s);
    return v == null ? "" : `${this._fmt(v, digits ?? (Math.abs(v) < 10 && v % 1 ? 1 : 0))} ${s.attributes?.unit_of_measurement || ""}`.trim();
  }

  // Where it is: the zone or the place's name.
  _place(m) {
    const s = this._st(m.r.place);
    if (rcGone(s) || s.state === "not_home") return "";
    return this._hass.formatEntityState?.(s) || s.state;
  }

  _sub(m) {
    if (m.hint) return "";
    if (m.moving) return this._read(m.r.speed);
    if (m.boat && m.anchor != null) return this._t("from_pin", { d: this._read(m.r.anchor) });
    const place = this._place(m);
    if (place) return this._t("parked", { p: place });
    return m.first ? this._t("limited", { n: this._t(m.first.k) }) : "";
  }

  // "64 L of 100 L", or the level alone.
  _amount(x) {
    const unit = x.unit || (this._hass.config?.unit_system?.volume === "gal" ? "gal" : x.k === "gas" ? "kg" : "L");
    if (x.k === "battery") {
      const w = this._read(this._roles().power, 0);
      return [w && !w.startsWith("-") ? `+${w}` : w, this._read(this._roles().voltage, 1)].filter(Boolean).join(" · ") || `${this._fmt(x.pct)} %`;
    }
    const f = (v) => `${this._fmt(v, v < 10 && v % 1 ? 1 : 0)} ${unit}`;
    if (x.value == null) return `${this._fmt(x.pct)} %`;
    return x.size ? this._t("of", { a: f(x.value), b: f(x.size) }) : f(x.value);
  }

  _daysText(days) {
    if (days == null) return "";
    return days >= VN_FAR ? this._t("more", { d: this._dur(VN_FAR * RC_DAY) }) : this._dur(days >= 0.1 ? Math.round(days * 24) * RC_HOUR : days * RC_DAY);
  }

  _body(m) {
    const { r, stock, first } = m;
    const values = {};
    for (const role of ["fresh", "grey", "gas", "battery"]) {
      const x = stock.find((y) => y.k === role);
      if (x) values[role] = { pct: x.pct, text: x.pct == null || (role === "gas" && x.unit) ? this._read(x.id) : `${this._fmt(x.pct)} %` };
    }
    const fuel = vnLevel(this._st(r.fuel), this._config.fuel_size);
    if (fuel) values.fuel = { pct: fuel.pct, text: fuel.pct == null ? this._read(r.fuel) : `${this._fmt(fuel.pct)} %` };
    if (!rcGone(this._st(r.solar))) values.solar = { text: this._read(r.solar, 0) };
    if (!rcGone(this._st(r.inside))) values.inside = { text: this._read(r.inside, 0) };
    if (m.anchor != null) values.anchor = { text: this._read(r.anchor) };
    const cut = vnCutaway({ boat: m.boat, night: this._night(), uid: `${this._id()}c`, values, label: this._t("cut_label") });

    // How long one can stay, and what ends it.
    const until = first ? m.now + first.days * RC_DAY : 0;
    const stay = first ? `<div class="stay"><div><span class="mut">${rcEsc(this._t("until"))}</span><b>${rcEsc(this._day(until, m.now))} <small>${rcEsc(this._clock(Math.round(until / RC_HOUR) * RC_HOUR))}</small></b></div><div class="lim"><span class="mut">${rcEsc(this._t("limit"))}</span><b class="t-${first.tone}">${rcEsc(this._t(first.k))}</b></div></div>` : "";
    const rows = stock
      .map((x) => {
        const tone = x.bad ? "red" : x.tone;
        const note = x.days == null ? (x.pct == null ? "" : `${this._fmt(x.pct)} %`) : this._daysText(x.days);
        const pct = x.days == null ? (x.pct ?? 0) : Math.min(100, (x.days / VN_FAR) * 100);
        return `<button class="row t-${tone}" data-id="${rcEsc(x.id)}"><span class="ci"><ha-icon icon="${x.icon}"></ha-icon></span><span class="cx"><span class="rl"><span class="cn">${rcEsc(this._t(x.k))}</span><b>${rcEsc(note)}</b></span>${this._bar(pct, tone)}<span class="mut">${rcEsc(this._amount(x))}</span></span></button>`;
      })
      .join("");
    return `${cut}${stay}<div class="rows">${rows}</div>${this._extras(m)}${this._buttons()}${this._leave(m)}`;
  }

  // The rest on board: the anchor and the bilge of a boat, the temperatures.
  _extras(m) {
    const { r } = m;
    const st = (id) => this._st(id);
    const tiles = [];
    if (m.anchor != null) tiles.push(this._tile("mdi:anchor", this._t(m.word === "dragging" ? "st_dragging" : "anchor_ok"), this._t("from_pin", { d: this._read(r.anchor) }), m.word === "dragging" ? "red" : "blue", r.anchor));
    if (!rcGone(st(r.bilge))) tiles.push(this._tile("mdi:water-pump", this._t("bilge"), this._t(st(r.bilge).state === "on" ? "wet" : "dry"), st(r.bilge).state === "on" ? "red" : "green", r.bilge));
    if (!m.boat && rcNum(st(r.fuel)) != null) tiles.push(this._tile("mdi:gas-station", this._t("fuel"), this._read(r.fuel), "amber", r.fuel));
    if (rcNum(st(r.depth)) != null) tiles.push(this._tile("mdi:waves-arrow-up", this._t("depth"), this._read(r.depth), "cyan", r.depth));
    if (rcNum(st(r.wind)) != null) tiles.push(this._tile("mdi:weather-windy", this._t("wind"), this._read(r.wind), "blue", r.wind));
    if (rcNum(st(r.fridge)) != null) tiles.push(this._tile("mdi:fridge", this._t("fridge"), this._read(r.fridge), rcNum(st(r.fridge)) > (/F/.test(st(r.fridge).attributes?.unit_of_measurement || "") ? 46 : 8) ? "amber" : "cyan", r.fridge));
    if (rcNum(st(r.outside)) != null) tiles.push(this._tile("mdi:thermometer", this._t("outside"), this._read(r.outside), "blue", r.outside));
    return this._grid(tiles);
  }

  _buttons() {
    const list = this._controls().filter((x) => !rcGone(this._st(x.entity)));
    if (!list.length) return "";
    return `<div class="ctl">${list
      .map((x) => {
        const s = this._st(x.entity);
        const on = !VN_PRESS.test(x.entity) && !["off", "closed", "locked", "idle"].includes(s.state);
        return `<button class="btn${on ? " on" : ""}" data-do="toggle" data-arg="${rcEsc(x.entity)}" data-k="toggle-${rcEsc(x.entity)}" aria-pressed="${on}"><ha-icon icon="${rcEsc(x.icon || s.attributes?.icon || "mdi:power")}"></ha-icon><span>${rcEsc(x.name || s.attributes?.friendly_name || x.entity)}</span></button>`;
      })
      .join("")}</div>`;
  }

  // Before leaving: what is not as it should be first; the level of the van when it is measured.
  _leave(m) {
    const side = rcNum(this._st(m.r.tilt_side));
    const front = rcNum(this._st(m.r.tilt_front));
    const flat = side == null && front == null;
    if (!m.checks.length && flat) return "";
    const left = m.checks.filter((x) => x.ok === false).length;
    const word = !m.checks.length ? "" : left ? this._t("left", { n: this._fmt(left) }) : this._t("ready");
    return this._fold("leave", this._t(m.boat ? "leave_boat" : "leave_van"), word, () => {
      const level = flat ? "" : this._level(side ?? 0, front ?? 0, m);
      const tiles = [...m.checks]
        .sort((a, b) => (a.ok === false ? 0 : 1) - (b.ok === false ? 0 : 1))
        .map((x) => this._tile(x.icon || (x.ok ? "mdi:check" : x.ok === false ? "mdi:alert" : "mdi:help"), x.name, rcGone(x.state) ? this._t("st_offline") : this._hass.formatEntityState?.(x.state) || x.state.state, x.ok ? "green" : x.ok === false ? "amber" : "grey", x.id));
      return `${level}${this._grid(tiles)}`;
    });
  }

  // The van's level, a bubble in its ring: `side` positive when it leans right, `front` when it leans forward (°).
  _level(side, front, m) {
    const ok = Math.max(Math.abs(side), Math.abs(front)) < 1;
    const lim = (v) => Math.max(-34, Math.min(34, v * 8));
    const deg = (v) => `${this._fmt(Math.abs(v), 1)}°`;
    const text = ok ? this._t("level_ok") : [Math.abs(side) >= 0.5 ? `${this._t(side > 0 ? "right" : "left_side")} ${deg(side)}` : "", Math.abs(front) >= 0.5 ? `${this._t(front > 0 ? "front" : "back")} ${deg(front)}` : ""].filter(Boolean).join(" · ");
    const tone = ok ? "green" : "amber";
    // The bubble goes to the high side.
    return `<div class="ct lv t-${tone}"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" class="r0"/><path d="M50 4V96M4 50H96" class="ax"/><circle cx="50" cy="50" r="16" class="r1"/><circle cx="${(50 - lim(side)).toFixed(1)}" cy="${(50 + lim(front)).toFixed(1)}" r="10" class="bb"/></svg><span class="cx"><span class="cn">${rcEsc(this._t("level"))}</span><span class="cs">${rcEsc(text)}</span></span>${m.r.tilt_side ? `<button class="btn" data-id="${rcEsc(m.r.tilt_side)}" aria-label="${rcEsc(this._t("level"))}"><ha-icon icon="mdi:information-outline"></ha-icon></button>` : ""}</div>`;
  }

  _figures(m) {
    if (m.hint) return [];
    const { r } = m;
    const list = [...m.stock].sort((a, b) => (b.bad ? 1 : 0) - (a.bad ? 1 : 0)).map((x) => this._fig(this._t(x.k), x.pct == null ? this._read(x.id) : this._fmt(x.pct), x.pct == null ? "" : "%", x.bad ? "red" : x.tone === "grey" ? "" : x.tone, "", x.id));
    // On a boat under way or dragging, the wind and the depth matter first.
    const sea = m.moving || m.word === "dragging" ? ["wind", "depth"].filter((k) => rcNum(this._st(r[k])) != null).map((k) => this._fig(this._t(k), this._read(r[k]), "", "", "", r[k])) : [];
    return [...sea, ...list].slice(0, 3);
  }

  _act(_action, id) {
    if (VN_PRESS.test(id)) this._press(id);
    else rcCall(this._hass, "homeassistant", "toggle", { entity_id: id });
  }

  static styles = `${RcSceneCard.base}
    ha-card.lvl-ok { --c: var(--green); } ha-card.lvl-info { --c: var(--blue); } ha-card.lvl-bad { --c: var(--red); }
    .cut { display: block; width: 100%; height: auto; margin-top: 12px; border-radius: 10px; } .cut text { font-size: 22px; font-weight: 700; fill: #1d2330; }
    .stay { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; margin: 12px 2px 0; } .stay b { display: block; font-size: 24px; letter-spacing: -.02em; line-height: 1.2; color: var(--primary-text-color); } .stay b::first-letter { text-transform: uppercase; } .stay small { font-size: 14px; font-weight: 500; }
    .lim { text-align: right; } .stay .lim b { font-size: 15px; letter-spacing: 0; color: color-mix(in srgb, var(--t) 72%, var(--primary-text-color)); }
    .rows { display: flex; flex-direction: column; gap: 10px; margin-top: 12px; } .row { all: unset; cursor: pointer; display: flex; align-items: center; gap: 10px; border-radius: 6px; } .row:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    .rl { display: flex; justify-content: space-between; gap: 8px; } .rl b { font-size: 14px; color: var(--primary-text-color); white-space: nowrap; } .row .br { margin: 4px 0 3px; }
    .ctl { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; } .ctl .btn { flex: 1 1 auto; justify-content: center; } .btn.on { border-color: color-mix(in srgb, var(--blue) 70%, transparent); color: color-mix(in srgb, var(--blue) 75%, var(--primary-text-color)); } .btn.on ha-icon { color: inherit; }
    .lv { display: flex; align-items: center; gap: 14px; } .lv svg { flex: none; width: 76px; height: 76px; } .r0 { fill: color-mix(in srgb, var(--t) 14%, transparent); } .r1 { fill: none; stroke: var(--t); stroke-width: 2; } .ax { stroke: color-mix(in srgb, var(--primary-text-color) 18%, transparent); } .bb { fill: var(--t); opacity: .85; }
  `;
}

// ── Editor ───────────────────────────────────────────────────────────────────
const vnEntity = (name, domain, device_class) => ({ name, selector: { entity: { domain, ...(device_class ? { device_class } : {}) } } });
const vnNumber = (name, max, unit) => ({ name, selector: { number: { min: 0, max, step: 1, mode: "box", ...(unit ? { unit_of_measurement: unit } : {}) } } });
const vnSelect = (lang, name, values) => ({ name, selector: { select: { mode: "dropdown", options: values.map((value) => ({ value, label: rcT(CD_I18N, lang, `ed_${name}_${value}`) })) } } });
const vnSchema = (booleans) => (lang) => [
  vnSelect(lang, "vehicle", ["van", "boat"]),
  { name: "device", selector: { device: { multiple: true } } },
  { name: "area", selector: { area: {} } },
  vnEntity("battery", ["sensor"], "battery"),
  vnEntity("solar", ["sensor"], "power"),
  vnEntity("fresh", ["sensor", "input_number"]),
  vnNumber("fresh_size", 5000),
  vnEntity("grey", ["sensor", "input_number"]),
  vnNumber("grey_size", 5000),
  vnEntity("gas", ["sensor", "input_number"]),
  vnNumber("gas_size", 500),
  vnEntity("inside", ["sensor"], "temperature"),
  vnEntity("place", ["device_tracker", "person", "sensor"]),
  vnEntity("anchor", ["sensor"]),
  vnNumber("anchor_radius", 500, "m"),
  vnNumber("low", 50, "%"),
  { name: "controls", selector: { entity: { multiple: true, filter: [{ domain: ["switch", "light", "climate", "fan", "input_boolean"] }] } } },
  { name: "checks", selector: { entity: { multiple: true, filter: [{ domain: ["binary_sensor", "cover", "lock", "switch", "sensor"] }] } } },
  { name: "title", selector: { text: {} } },
  { name: "navigation_path", selector: { navigation: {} } },
  ...rcBooleans(...booleans),
  vnSelect(lang, "illustration_theme", ["auto", "day", "night"]),
  ...rcAdvanced(CD_I18N, lang, "language"),
];
const VN_HELPERS = ["device", "area", "fresh_size", "grey_size", "gas_size", "anchor", "low", "checks", "zoom", "language"];
const VN_BOOLEANS = ["show_title", "show_subtitle", "illustration", "animations"];

rcRegister(VanCard, rcEditor({ card: VanCard, helpers: VN_HELPERS, schema: vnSchema(VN_BOOLEANS) }), "Van Card", "A camper van or a boat, cut open: the tanks, the gas, the battery and the sun, the days left and the list before leaving");

class VanMiniCard extends rcMini(VanCard, "van-mini-card", "") {}

rcRegister(VanMiniCard, rcEditor({ card: VanMiniCard, helpers: VN_HELPERS, schema: vnSchema([...VN_BOOLEANS, "zoom"]) }), "Van Mini Card", "The van or the boat at a glance: water, battery and gas, with a zoom to the full card");
