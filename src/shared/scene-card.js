// ── Illustrated card ─────────────────────────────────────────────────────────
// What the full and the mini card are made of: the 90 px illustrated header with its status pill, tiles, figures, foldable
// sections, numbers and times in the profile's language, the recorder's history.
import { RcCard } from "./base-card.js";
import { rcCall, rcEsc, rcMemo, rcMoreInfo } from "./helpers.js";
import { rcOutside, watchOutside } from "./overviews.js";
import { rcDayStart, rcZone } from "./zone.js";

export const RC_MIN = 60 * 1000;
export const RC_HOUR = 60 * RC_MIN;
export const RC_DAY = 24 * RC_HOUR;
// The clocks and countdowns are drawn again every 30 s.
const RC_TICK = 30 * 1000;
// One loop of the header's animations (s).
export const RC_LOOP = 2.4;

export const rcGone = (st) => !st || ["unavailable", "unknown", ""].includes(st.state);
// A state's number (null when unavailable, unknown or not a number).
export const rcNum = (st) => {
  if (rcGone(st)) return null;
  const v = Number(st.state);
  return Number.isFinite(v) ? v : null;
};
// Lower case, without accents nor separators: what names are matched on.
export const rcPlain = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[_\-.·]+/g, " ")
    .toLowerCase();
// The label an entity's role is read from: its translation key, its id and its name, both without its device's name.
export const rcLabel = (hass, id) => {
  const e = hass.entities?.[id] || {};
  const dev = hass.devices?.[e.device_id];
  const names = [rcPlain(dev?.name_by_user || dev?.name).trim(), rcPlain(dev?.name).trim()];
  const strip = (s) => {
    for (const d of names) if (d && s.startsWith(`${d} `)) return s.slice(d.length + 1);
    return s;
  };
  return `${rcPlain(e.translation_key)} | ${strip(rcPlain(id.slice(id.indexOf(".") + 1)))} | ${strip(rcPlain(hass.states[id]?.attributes?.friendly_name))}`;
};
// The entities looked through: the devices given, else those `known(id, device)` recognises, in the area when one is given.
export const rcPool = (hass, config, domains, known) => {
  const of = (id) => hass.entities?.[id] || {};
  const all = Object.keys(hass.states || {}).filter((id) => !of(id).hidden && domains.includes(id.slice(0, id.indexOf("."))));
  const devices = [].concat(config.device || []).filter(Boolean);
  if (devices.length) return all.filter((id) => devices.includes(of(id).device_id));
  return all.filter((id) => {
    const dev = hass.devices?.[of(id).device_id];
    return (!config.area || (of(id).area_id || dev?.area_id) === config.area) && known(id, dev);
  });
};

// The Intl formats, made once per language and options (a render formats many numbers).
const rcIntlCache = new Map();
const rcIntl = (Kind, lang, opts) => {
  const key = `${Kind.name}|${lang}|${JSON.stringify(opts)}`;
  if (!rcIntlCache.has(key)) rcIntlCache.set(key, new Kind(lang, opts));
  return rcIntlCache.get(key);
};

// ── Drawing ──────────────────────────────────────────────────────────────────
export const rcLg = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
export const rcStars = (list) => list.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity=".7"/>`).join("");
export const rcMove = (values, dur = RC_LOOP, begin = 0, type = "translate") => `<animateTransform attributeName="transform" type="${type}" values="${values}" dur="${dur}s" begin="-${begin}s" repeatCount="indefinite"/>`;

// The status pill's place, decided by measurement after each render and each new width (the same rule on every
// card): on the title row, right after the title, only when the whole title and the pill's whole label fit there;
// otherwise on its own line under the subtitle (clamped to one line). When the label is still cut there, or the text
// block leaves the banner or runs over its ground strip, the pill keeps its dot alone, on the title row (its label
// stays in title and aria-label). A card of 200 px or less shows the dot alone anyway (CSS), beside the title.
// A text's whole width (px, fractional), cut or not: its text measured by a range, which neither the ellipsis nor the
// box clips — scrollWidth and clientWidth are whole pixels, so a text cut by less than one went unseen.
const rcTextWidth = (el) => {
  let w = 0;
  try {
    const range = el.ownerDocument.createRange();
    range.selectNodeContents(el);
    w = range.getBoundingClientRect().width;
  } catch {
    // No range (an old engine): the box's measures below.
  }
  return Math.max(w, el.scrollWidth > el.clientWidth ? el.scrollWidth : el.getBoundingClientRect().width);
};
export const rcPlacePill = (head, row, ground) => {
  if (!head) return;
  head.removeAttribute("data-wrap");
  head.removeAttribute("data-dot");
  const pill = row.querySelector(":scope > .bpill, :scope > .pill");
  const text = pill?.querySelector(".bpt, .pt");
  if (!text?.getBoundingClientRect || text.getBoundingClientRect().width <= 1) return;
  const name = row.querySelector(".title");
  const gap = parseFloat(getComputedStyle(row).columnGap) || 0;
  const title = name ? rcTextWidth(name) + gap : 0;
  if (title + pill.getBoundingClientRect().width <= row.getBoundingClientRect().width + 0.05) return;
  head.setAttribute("data-wrap", "");
  const box = row.parentElement.getBoundingClientRect();
  const frame = head.getBoundingClientRect();
  const out = ground && (box.bottom > ground.getBoundingClientRect().top + 0.5 || box.top < frame.top - 0.5);
  if (rcTextWidth(text) > text.getBoundingClientRect().width + 0.05 || out) {
    head.removeAttribute("data-wrap");
    head.setAttribute("data-dot", "");
  }
};

// Subclasses give `_roles()` through `_find(fn)`, `_used(r)` (the entities read), `_model(r, now)` ({ state, name, icon, hint,
// scene(…) } → { sky, back, box, room, ground }), `_status(m)`, `_sub(m)`, `_body(m)`, `_figures(m)` and `_act(action, arg)`.
export class RcSceneCard extends RcCard {
  connectedCallback() {
    super.connectedCallback?.();
    // A click anywhere else folds the sections back.
    this._outside ??= watchOutside(this, (ev) => {
      if (!rcOutside(this, ev) || !Object.values(this._open || {}).some(Boolean)) return;
      this._open = {};
      this._render();
    });
    this._outside.on();
    this._timer ??= setInterval(() => this._tick(), RC_TICK);
    this._tick();
    // A new width: the status pill is fitted again (in the next frame, and only for a new width).
    if (typeof ResizeObserver !== "function") return;
    this._resize ??= new ResizeObserver((entries) => {
      const w = entries.at(-1).contentRect.width;
      if (w === this._fitWidth) return;
      this._fitWidth = w;
      cancelAnimationFrame(this._fitFrame);
      this._fitFrame = requestAnimationFrame(() => this._fitPill());
    });
    this._resize.observe(this);
  }

  // Left (another view, a conditional card hidden): the sections come back folded.
  disconnectedCallback() {
    super.disconnectedCallback?.();
    this._outside?.off();
    clearInterval(this._timer);
    this._timer = undefined;
    this._resize?.disconnect();
    this._fitWidth = undefined;
    if (this._fitFrame) cancelAnimationFrame(this._fitFrame);
    this._open = {};
    this._sig = null;
  }

  // The clocks go on without a new reading; held during a press, as `hass` is.
  _tick() {
    if (this._pressing || this._dragging) this._deferred = true;
    else this._render();
  }

  getCardSize() {
    return 5;
  }

  _st(id) {
    return id ? this._hass.states[id] : undefined;
  }

  // What was found in the registries, looked for again only when the config or the registries change, or an entity comes
  // or goes.
  _find(fn) {
    const h = this._hass;
    return rcMemo((this._memo ||= {}), "roles", [this._config, h.entities, h.devices, Object.keys(h.states).length], fn);
  }

  // ── Words and numbers ──
  _fmt(v, digits = 0) {
    return rcIntl(Intl.NumberFormat, this._lang(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  }

  _unitFmt(v, unit, unitDisplay = "short", digits = 0) {
    return rcIntl(Intl.NumberFormat, this._lang(), { style: "unit", unit, unitDisplay, maximumFractionDigits: digits }).format(v);
  }

  _date(t, opts) {
    const tz = rcZone(this._hass);
    return rcIntl(Intl.DateTimeFormat, this._lang(), { ...opts, ...(tz ? { timeZone: tz } : {}) }).format(new Date(t));
  }

  // "19:48", on Home Assistant's clock and in the profile's 12 or 24 h format.
  _clock(t) {
    const f = this._hass.locale?.time_format;
    return this._date(t, { hour: "numeric", minute: "2-digit", ...(f === "12" ? { hour12: true } : f === "24" ? { hourCycle: "h23" } : {}) });
  }

  // "40 s", "6 min", "3 h 10", "3 days".
  _dur(ms) {
    const s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return `${this._fmt(s)} s`;
    const n = Math.round(s / 60);
    if (n < 60) return `${this._fmt(n)} ${this._t("u_min")}`;
    if (n >= 48 * 60) return this._unitFmt(Math.floor(n / 1440), "day", "long");
    const m = n % 60;
    return `${this._fmt(Math.floor(n / 60))} ${this._t("u_h")}${m ? ` ${String(m).padStart(2, "0")}` : ""}`;
  }

  // "today", "yesterday", "Sunday", then the date.
  _day(t, now) {
    const tz = rcZone(this._hass);
    const days = Math.round((rcDayStart(now, tz) - rcDayStart(t, tz)) / RC_DAY);
    if (days === 0) return this._t("today");
    if (days === 1) return this._t("yesterday");
    return this._date(t, Math.abs(days) < 7 ? { weekday: "long" } : { day: "numeric", month: "short" });
  }

  // ── Recorder ──
  // The answer of a recorder's call, asked again when its key changes or after `every`; undefined until it comes.
  _recall(name, key, every, msg) {
    const h = this._hass;
    const all = (this._answers ||= {});
    const a = (all[name] ||= {});
    const now = Date.now();
    if (h?.callWS && !a.busy && (a.key !== key || now - a.at >= every)) {
      a.busy = true;
      let at = now;
      h.callWS(msg(now))
        // Refused (Home Assistant still starting): asked again in a minute, the last answer kept meanwhile.
        .catch(() => {
          at = now - every + RC_MIN;
          return a.key === key ? a.value : null;
        })
        .then((r) => {
          Object.assign(a, { key, at, value: r ?? {}, busy: false });
          this._sig = null;
          this._tick();
        });
    }
    return a.key === key ? a.value : undefined;
  }

  // The states of `ids` over the last `span`, as { id: [[time, state]…] } with the present one last; undefined at first.
  _history(ids, span, every = 10 * RC_MIN) {
    const list = [...new Set(ids.filter((id) => this._st(id)))];
    if (!list.length) return {};
    const past = this._recall("history", list.join(), every, (now) => ({
      type: "history/history_during_period",
      start_time: new Date(now - span).toISOString(),
      end_time: new Date(now).toISOString(),
      entity_ids: list,
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    }));
    if (!past) return undefined;
    const out = {};
    for (const id of list) {
      const rows = (past[id] || []).map((x) => [(x.lu ?? x.lc) * 1000, x.s]).filter((x) => Number.isFinite(x[0]));
      const st = this._st(id);
      if (rows.at(-1)?.[1] !== st.state) rows.push([new Date(st.last_changed).getTime(), st.state]);
      out[id] = rows;
    }
    return out;
  }

  // ── Header ──
  _dark() {
    return !!this._hass.themes?.darkMode;
  }

  // The banner's night: forced by `illustration_theme`, else Home Assistant's dark theme alone.
  _night() {
    const theme = this._config.illustration_theme;
    return theme === "night" || (theme !== "day" && this._dark());
  }

  _animate() {
    if (this._config.animations === false) return false;
    try {
      return !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    } catch {
      return true;
    }
  }

  // Unique per card: the SVG ids of several cards on one page never clash.
  _id() {
    this._uid ||= `s${Math.random().toString(36).slice(2, 8)}`;
    return this._uid;
  }

  // The badge (in the state's colour), the title and `sub` at the left, the scene at the right, its ground edge to edge.
  _head(m, sub, status) {
    const c = this._config;
    const nav = c.navigation_path;
    const attrs = nav ? ' role="link" tabindex="0"' : "";
    const subHtml = c.show_subtitle !== false && sub ? `<div class="subt">${rcEsc(sub)}</div>` : "";
    const badge = `<div class="badge"><ha-icon icon="${rcEsc(m.icon)}"></ha-icon></div>`;
    const title = `<div class="title">${rcEsc(m.name)}</div>`;
    const label = rcEsc(status);
    if (c.illustration === false) {
      const pill = status ? `<span class="pill" title="${label}" aria-label="${label}"><span class="pt">${label}</span></span>` : "";
      return `<div class="head${nav ? " nav" : ""}"${attrs}>${badge}<div class="tt"><div class="trow">${title}${pill}</div>${subHtml}</div></div>`;
    }
    const night = this._night();
    const s = m.scene({ night, animate: this._animate(), uid: this._id() });
    const pill = status ? `<span class="bpill" title="${label}" aria-label="${label}"><span class="bdot"></span><span class="bpt">${label}</span></span>` : "";
    return `
      <div class="banner${night ? " night" : ""}" style="background:${s.sky}">
        <svg class="hills" viewBox="0 0 380 80" preserveAspectRatio="none" aria-hidden="true">${s.back}</svg>
        <div class="head${nav ? " nav" : ""}"${attrs}>${badge}<div class="tt"><div class="trow">${title}${pill}</div>${subHtml}</div></div>
        <svg class="room" viewBox="${s.box}" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">${s.room}</svg>
        <div class="ground" style="background:${s.ground}"></div>
      </div>`;
  }

  // A pill on a line of its own leaves it for a moment to be measured: the card keeps the height it had before the
  // drawing meanwhile, or a page scrolled to its end would move up.
  _fitPill() {
    const { style } = this;
    if (style) style.minHeight = `${this._fitHeight || 0}px`;
    // The mini card's zoom button takes its room on the title's row: there before the pill is measured.
    this._addZoom?.();
    this._measurePill();
    if (!style) return;
    style.minHeight = "";
    this._fitHeight = this.offsetHeight;
  }

  // The status pill's place, on the banner and on the classic header (see rcPlacePill).
  _measurePill() {
    for (const row of this.shadowRoot?.querySelectorAll?.(".trow") || []) {
      const banner = row.closest(".banner");
      rcPlacePill(banner || row.closest(".head"), row, banner?.querySelector(".ground"));
    }
  }

  // ── Pieces ──
  // A plain tile: a tinted pastille, the name in bold, the state line in its colour. `end`: a button, a value.
  _tile(icon, name, state, tone, id, end = "", below = "") {
    const inner = `<span class="ci"><ha-icon icon="${rcEsc(icon)}"></ha-icon></span><span class="cx"><span class="cn">${rcEsc(name)}</span><span class="cs">${rcEsc(state)}</span></span>`;
    const main = id ? `<button class="cb" data-id="${rcEsc(id)}">${inner}</button>` : `<div class="cb still">${inner}</div>`;
    return `<div class="ct t-${tone}"><div class="cr">${main}${end}</div>${below}</div>`;
  }

  _bar(pct, tone) {
    return `<span class="br t-${tone}"><span style="width:${Math.min(100, Math.max(0, pct)).toFixed(1)}%"></span></span>`;
  }

  // A figure: its name, its value and unit, a note under it.
  _fig(name, value, unit = "", tone = "", note = "", id = "") {
    const inner = `<span class="mut">${rcEsc(name)}</span><b${tone ? ` class="t-${tone}"` : ""}>${rcEsc(value)}${unit ? ` <small>${rcEsc(unit)}</small>` : ""}</b>${note ? `<span class="mut">${rcEsc(note)}</span>` : ""}`;
    return id ? `<button class="fg" data-id="${rcEsc(id)}">${inner}</button>` : `<div class="fg">${inner}</div>`;
  }

  _figs(list) {
    return list.length ? `<div class="fgs">${list.join("")}</div>` : "";
  }

  _grid(list) {
    return list.length ? `<div class="cg">${list.join("")}</div>` : "";
  }

  // A foldable section, folded at first; `body()` is only built when open.
  _fold(key, left, right, body) {
    const open = !!this._open?.[key];
    const head = `<button class="fold" data-fold="${key}" data-k="fold-${key}" aria-expanded="${open}"><span class="sl">${rcEsc(left)}</span><span class="sr">${rcEsc(right)}<ha-icon icon="${open ? "mdi:chevron-down" : "mdi:chevron-right"}"></ha-icon></span></button>`;
    return `<div class="sec">${head}${open ? `<div class="stack">${body()}</div>` : ""}</div>`;
  }

  // Presses a button, runs a script, turns a switch on…
  _press(id) {
    const domain = id.slice(0, id.indexOf("."));
    if (["button", "input_button"].includes(domain)) rcCall(this._hass, domain, "press", { entity_id: id });
    else rcCall(this._hass, "homeassistant", "turn_on", { entity_id: id });
  }

  // ── Render ──
  // The card's readings, again only when an entity it reads, the recorder's answers or the half-minute changes: Home
  // Assistant updates the card at each change of the house.
  _collect() {
    const h = this._hass;
    const now = Date.now();
    const r = this._roles();
    const used = this._used(r).map((id) => h.states[id]);
    const answers = Object.values(this._answers || {}).map((a) => a.value);
    return rcMemo(this._memo, "model", [this._config, r, h.config, h.formatEntityState, this._lang(), this._pick, Math.floor(now / RC_TICK), used.length, ...used, ...answers], () => this._model(r, now));
  }

  _draw(m) {
    this._drawScene(m, false);
  }

  _drawMini(m) {
    this._drawScene(m, true);
  }

  _drawScene(m, mini) {
    const body = mini ? this._figs(this._figures(m)) : m.hint ? `<div class="hint">${rcEsc(m.hint)}</div>` : this._body(m);
    const status = m.none ? "" : this._status(m);
    const head = this._head(m, m.none && mini ? m.hint : this._sub(m), status);
    if (!this._changed([m.state, head, body])) return;
    this._paint(m.state, head + body, "", `${this._dark() ? " dk" : ""}${body ? "" : " alone"}`);
    this._fitPill();
  }

  _bindAfter(root) {
    const on = (sel, fn) => {
      for (const b of root.querySelectorAll(sel) || []) b.addEventListener("click", () => fn(b.dataset));
    };
    on("[data-id]", (d) => rcMoreInfo(this, d.id));
    on("[data-fold]", (d) => {
      this._open = { ...this._open, [d.fold]: !this._open?.[d.fold] };
      this._render();
    });
    on("[data-do]", (d) => {
      this._act(d.do, d.arg);
      this._render();
    });
  }

  static base = `
    ha-card { --c: var(--rc-idle); --green: #2f9e44; --amber: #d9730d; --blue: #1c7ed6; --red: #e03131; --violet: #7048e8; --cyan: #0c8599; }
    .tt { flex: 1 1 0; min-width: 5ch; display: flex; flex-direction: column; }
    .tt .title { flex: none; }
    .subt { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    :host([hide-title]) .head .tt { visibility: hidden; }
    .hint { margin-top: 10px; border-radius: 10px; padding: 10px 12px; font-size: 13px; color: var(--secondary-text-color); background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .mut { font-size: 12px; color: var(--secondary-text-color); }
    .t-green { --t: var(--green); } .t-amber { --t: var(--amber); } .t-blue { --t: var(--blue); } .t-red { --t: var(--red); } .t-violet { --t: var(--violet); } .t-cyan { --t: var(--cyan); } .t-grey { --t: var(--rc-idle); }
    /* Tiles: calm, 10 px, a tinted pastille, the name in bold, the state line in its colour. */
    .stack { display: flex; flex-direction: column; gap: 8px; }
    .banner + .stack, .head + .stack, .banner + .cg, .head + .cg { margin-top: 12px; }
    .cg { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 8px; margin-top: 8px; }
    .ct { min-width: 0; box-sizing: border-box; padding: 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    .cr { display: flex; align-items: center; gap: 10px; }
    .cb { all: unset; cursor: pointer; flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; border-radius: 6px; } .cb.still { cursor: default; }
    .ci { flex: none; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; color: var(--t); background: color-mix(in srgb, var(--t) 16%, transparent); }
    .ci ha-icon { --mdc-icon-size: 18px; }
    .cx { display: flex; flex-direction: column; min-width: 0; flex: 1; }
    .cn { font-size: 13px; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .cs { font-size: 12px; font-weight: 500; margin-top: 1px; color: color-mix(in srgb, var(--t) 70%, var(--primary-text-color)); overflow-wrap: anywhere; }
    .cv { flex: none; text-align: right; display: flex; flex-direction: column; }
    .cv b { font-size: 15px; font-weight: 700; color: var(--primary-text-color); white-space: nowrap; }
    .br { display: block; height: 8px; margin-top: 8px; border-radius: 4px; overflow: hidden; background: color-mix(in srgb, var(--primary-text-color) 14%, transparent); }
    .br > span { display: block; height: 8px; border-radius: 4px; background: var(--t); }
    /* Figures. */
    .fgs { display: grid; grid-template-columns: repeat(auto-fit, minmax(86px, 1fr)); gap: 8px; margin-top: 8px; }
    .banner + .fgs, .head + .fgs { margin-top: 10px; }
    .stack > .cg, .stack > .fgs { margin-top: 0; }
    .fg { all: unset; box-sizing: border-box; min-width: 0; padding: 8px 10px; border-radius: 10px; background: var(--secondary-background-color, rgba(127,127,127,.08)); }
    button.fg { cursor: pointer; }
    .fg > * { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .fg b { margin-top: 1px; font-size: 18px; letter-spacing: -.01em; color: var(--primary-text-color); }
    .fg b[class] { color: color-mix(in srgb, var(--t) 75%, var(--primary-text-color)); }
    .fg small { font-size: 12px; font-weight: 500; letter-spacing: 0; color: var(--secondary-text-color); }
    .fg b + .mut { white-space: normal; }
    /* Sections. */
    .sec { margin-top: 12px; }
    .sh { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin: 0 2px 8px; }
    .sl { font-size: 11px; font-weight: 600; letter-spacing: .06em; text-transform: uppercase; color: var(--secondary-text-color); }
    .sr { display: inline-flex; align-items: center; gap: 4px; font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
    .sr ha-icon { --mdc-icon-size: 18px; }
    .fold { all: unset; cursor: pointer; display: flex; justify-content: space-between; align-items: center; gap: 8px; width: calc(100% - 4px); min-height: 28px; margin: 0 2px; border-radius: 6px; }
    .fold[aria-expanded="true"] { margin-bottom: 6px; }
    .cb:focus-visible, .btn:focus-visible, .fg:focus-visible, .fold:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
    svg text { font-family: inherit; }
    /* Actions: outlined, never filled. */
    .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
    .btn { all: unset; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; min-height: 34px; padding: 0 12px; box-sizing: border-box; border-radius: 999px;
           font-size: 12px; font-weight: 500; color: var(--primary-text-color); background: transparent; white-space: nowrap;
           border: 1px solid color-mix(in srgb, var(--primary-text-color) 18%, transparent); }
    .btn:hover { background: color-mix(in srgb, var(--c) 8%, transparent); }
    .btn ha-icon { --mdc-icon-size: 16px; color: var(--c); }
    /* Illustrated header (banner): 90 px, edge to edge, the title on the sky at the left, the scene at the right, a
       10 px strip at the bottom. The badge's icon is in the state's colour, grey when idle. */
    .banner { position: relative; display: flex; height: 90px; margin: -12px -12px 0; overflow: hidden; --bt: #10283f; --bs: #35506a; --ic: color-mix(in srgb, var(--c) 85%, #10283f); --sw: min(230px, 60%); }
    .banner.night { --bt: #fff; --bs: rgba(255,255,255,.8); --ic: color-mix(in srgb, var(--c) 72%, #fff); }
    .banner .hills { position: absolute; left: 0; right: 0; bottom: 10px; width: 100%; height: 80px; }
    .banner .head { position: relative; z-index: 1; flex: 1; min-width: 0; height: 80px; box-sizing: border-box;
                    padding: 0 calc(var(--sw) + 4px) 0 14px; flex-wrap: nowrap; }
    .banner .head::after { content: none; }
    .banner .badge { position: relative; color: var(--ic); background: rgba(255,255,255,.62); box-shadow: inset 0 0 0 1px rgba(13,42,69,.12); }
    .banner.night .badge { background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.14); }
    .banner .title { color: var(--bt); }
    .banner .subt { color: var(--bs); font-size: 13px; }
    .banner .room { position: absolute; right: 0; bottom: 10px; width: var(--sw); height: calc(80px * var(--sk, 1)); }
    .banner .ground { position: absolute; left: 0; right: 0; bottom: 0; height: 10px; }
    /* The mini card's expand / collapse button: 24 px, frosted, 5 px from the banner's top right corner. */
    .banner .zoom { position: absolute; z-index: 2; top: 5px; right: 5px; width: 24px; height: 24px; margin: 0; color: #33506b;
                    background: rgba(255,255,255,.55); box-shadow: inset 0 0 0 1px rgba(255,255,255,.7); backdrop-filter: blur(4px); }
    .banner.night .zoom { color: #fff; background: rgba(255,255,255,.12); box-shadow: inset 0 0 0 1px rgba(255,255,255,.2); }
    .banner .zoom:hover { background: rgba(255,255,255,.75); color: #33506b; }
    .banner.night .zoom:hover { background: rgba(255,255,255,.22); color: #fff; }
    .banner .tt { min-width: 0; flex: 1 1 auto; }
    /* Status pill right after the title (see rcPlacePill). */
    .trow { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .trow > .title { flex: 0 1 auto; min-width: 0; }
    .trow > .bpill, .trow > .pill { flex: none; max-width: none; }
    :host([hide-title]) .trow .title { visibility: hidden; }
    .head:has(.trow) { flex-wrap: nowrap; }
    .head:has(.trow)::after { content: none; }
    .bpill { display: inline-flex; align-items: center; gap: 4px; min-width: 0; box-sizing: border-box; overflow: hidden;
             white-space: nowrap; padding: 1px 8px; border-radius: 12px; font-size: 11px; font-weight: 500; line-height: 16px;
             background: color-mix(in srgb, var(--c) 18%, rgba(255,255,255,.78)); color: color-mix(in srgb, var(--c) 45%, #0d2a45); }
    .banner.night .bpill { background: color-mix(in srgb, var(--c) 30%, rgba(8,18,38,.55)); color: color-mix(in srgb, var(--c) 35%, #ffffff); }
    .bdot { width: 7px; height: 7px; border-radius: 50%; background: var(--c); flex: none; }
    .bpt { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
    [data-wrap] .trow { display: contents; }
    [data-wrap] .trow > .bpill, [data-wrap] .trow > .pill { order: 9; align-self: flex-start; max-width: 100%; margin-top: 3px; }
    .banner[data-wrap] .trow > .bpill { max-width: calc(100cqw - 80px); }
    [data-wrap] .subt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    [data-dot] .bpill { padding: 0; background: none; }
    [data-dot] .bpt, [data-dot] .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
    [data-dot] .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
    [data-dot] .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    @container (max-width: 200px) {
      .bpill { padding: 0; background: none; }
      .bpt, .trow > .pill .pt { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
      .trow > .pill { padding: 0; width: 18px; height: 18px; justify-content: center; background: none; }
      .trow > .pill::before { content: ""; width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
    }
    ha-card.alone { padding-bottom: 0; }
    /* Narrower cards: the scene is drawn smaller (75 %, 62 %, then 50 % of its height, its left part cropped). */
    @container (max-width: 420px) { .banner { --sw: 172px; --sk: .75; } }
    @container (max-width: 340px) { .banner { --sw: 129px; --sk: .62; } }
    @container (max-width: 260px) { .banner { --sw: 80px; --sk: .5; } }
  `;
}
