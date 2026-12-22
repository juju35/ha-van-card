// ── Time zone ────────────────────────────────────────────────────────────────
// Home Assistant shows times in the server's time zone unless the profile asks for the browser's: days, midnights and
// clock times are read in that zone, not the browser's.
export const rcZone = (hass) => (hass?.locale?.time_zone === "local" ? undefined : hass?.config?.time_zone) || undefined;

const rcZoneFmts = new Map();
// The wall clock of `t` in `tz` (the browser's without one): year, month (0–11), day, hours, minutes.
export const rcParts = (t, tz) => {
  let f = tz ? rcZoneFmts.get(tz) : null;
  if (tz && f === undefined) {
    try {
      f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" });
    } catch {
      f = null;
    }
    rcZoneFmts.set(tz, f);
  }
  if (!f) {
    const d = new Date(t);
    return { y: d.getFullYear(), mo: d.getMonth(), d: d.getDate(), h: d.getHours(), mi: d.getMinutes() };
  }
  const p = Object.fromEntries(f.formatToParts(new Date(t)).map((x) => [x.type, x.value]));
  return { y: Number(p.year), mo: Number(p.month) - 1, d: Number(p.day), h: Number(p.hour) % 24, mi: Number(p.minute) };
};

// The time (ms) of a wall-clock moment in `tz`; days and months out of range roll over as with Date.
export const rcWall = (y, mo, d, h = 0, mi = 0, tz = undefined) => {
  if (!tz) return new Date(y, mo, d, h, mi).getTime();
  const guess = Date.UTC(y, mo, d, h, mi);
  const off = (t) => {
    const p = rcParts(t, tz);
    return Date.UTC(p.y, p.mo, p.d, p.h, p.mi) - t;
  };
  const first = guess - off(guess);
  return guess - off(first);
};

// The midnight that starts the day of `t` in `tz`, `add` days later.
export const rcDayStart = (t, tz, add = 0) => {
  const p = rcParts(t, tz);
  return rcWall(p.y, p.mo, p.d + add, 0, 0, tz);
};
