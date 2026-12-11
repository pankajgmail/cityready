export interface CalendarEvent { date: Date; title: string }

/** Builds an all-day .ics calendar with a 14-day reminder for each event. */
export function buildIcs(events: CalendarEvent[], prodId = "-//CityReady//EN"): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const d = (dt: Date) => `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}`;
  const stamp = `${d(new Date())}T000000Z`;
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", `PRODID:${prodId}`, "CALSCALE:GREGORIAN"];
  events.forEach((ev, i) => {
    const next = new Date(ev.date); next.setDate(next.getDate() + 1);
    const title = ev.title.replace(/[,;\\]/g, (c) => "\\" + c);
    lines.push("BEGIN:VEVENT", `UID:cityready-${d(ev.date)}-${i}@cityready.life`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d(ev.date)}`, `DTEND;VALUE=DATE:${d(next)}`, `SUMMARY:${title}`,
      "BEGIN:VALARM", "TRIGGER:-P14D", "ACTION:DISPLAY", `DESCRIPTION:${title}`, "END:VALARM", "END:VEVENT");
  });
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
