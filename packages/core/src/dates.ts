/** Last day of the month that is `add` months after month `m` (1-12) of year `y`. */
export function endOfMonthAfter(y: number, m: number, add: number): Date {
  return new Date(y, m + add, 0);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfToday(now = new Date()): Date {
  const t = new Date(now);
  t.setHours(0, 0, 0, 0);
  return t;
}

export function daysUntil(d: Date, now = new Date()): number {
  return Math.round((d.getTime() - startOfToday(now).getTime()) / 86400000);
}

export function relDays(d: Date, now = new Date()): string {
  const n = daysUntil(d, now);
  if (n > 1) return `in ${n} days`;
  if (n === 1) return "tomorrow";
  if (n === 0) return "today";
  if (n === -1) return "yesterday";
  return `${-n} days ago`;
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

export function fmtMoney(n: number): string {
  return (n < 0 ? "−$" : "$") + Math.abs(Math.round(n)).toLocaleString("en-US");
}

export function monthName(m: number): string {
  return new Date(2000, m - 1, 1).toLocaleDateString("en-US", { month: "short" });
}
