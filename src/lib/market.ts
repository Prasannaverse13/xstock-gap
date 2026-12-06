// US equity market clock. Regular hours Mon to Fri 9:30 to 16:00 New York time. Holidays are not modelled.
const NY = "America/New_York";

function nyParts(d: Date) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: NY, hour12: false, weekday: "short", hour: "2-digit", minute: "2-digit" });
  const p = Object.fromEntries(f.formatToParts(d).map((x) => [x.type, x.value]));
  return { wd: p.weekday as string, h: Number(p.hour) % 24, m: Number(p.minute) };
}

export function isUsOpen(now = new Date()) {
  const { wd, h, m } = nyParts(now);
  if (wd === "Sat" || wd === "Sun") return false;
  const mins = h * 60 + m;
  return mins >= 9 * 60 + 30 && mins < 16 * 60;
}

/** The most recent 16:00 New York close at or before `now`. */
export function lastUsClose(now = new Date()): Date {
  for (let back = 0; back < 8; back++) {
    const day = new Date(now.getTime() - back * 86400000);
    for (const utcHour of [20, 21]) {
      const c = new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), utcHour, 0, 0));
      const p = nyParts(c);
      if (p.h === 16 && p.m === 0 && p.wd !== "Sat" && p.wd !== "Sun" && c.getTime() <= now.getTime()) return c;
    }
  }
  return new Date(now.getTime() - 86400000);
}

export function nextUsOpen(now = new Date()): Date {
  for (let i = 0; i < 9 * 24 * 4; i++) {
    const t = new Date(now.getTime() + i * 15 * 60000);
    const p = nyParts(t);
    if (p.wd !== "Sat" && p.wd !== "Sun" && p.h === 9 && p.m >= 30 && p.m < 45 && !isUsOpen(new Date(t.getTime() - 15 * 60000))) {
      return new Date(Math.floor(t.getTime() / 60000) * 60000 - (p.m - 30) * 60000);
    }
  }
  return new Date(now.getTime() + 86400000);
}
