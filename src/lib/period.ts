export type PeriodKind = "day" | "month" | "year";

export type PeriodRange = {
  start: Date;
  end: Date;
  kind: PeriodKind;
};

export function periodFor(kind: PeriodKind, anchor: Date): PeriodRange {
  const d = new Date(anchor);
  d.setHours(0, 0, 0, 0);

  if (kind === "day") {
    const start = new Date(d);
    const end = new Date(d);
    end.setDate(end.getDate() + 1);
    return { start, end, kind };
  }
  if (kind === "month") {
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    return { start, end, kind };
  }
  const start = new Date(d.getFullYear(), 0, 1);
  const end = new Date(d.getFullYear() + 1, 0, 1);
  return { start, end, kind };
}

export function shiftPeriod(range: PeriodRange, delta: number): PeriodRange {
  const anchor = new Date(range.start);
  if (range.kind === "day") anchor.setDate(anchor.getDate() + delta);
  else if (range.kind === "month") anchor.setMonth(anchor.getMonth() + delta);
  else anchor.setFullYear(anchor.getFullYear() + delta);
  return periodFor(range.kind, anchor);
}

export function inRange(iso: string, range: PeriodRange): boolean {
  const t = new Date(iso).getTime();
  return t >= range.start.getTime() && t < range.end.getTime();
}

export function formatPeriodLabel(range: PeriodRange, locale: string): string {
  const lng = locale === "ar" ? "ar-EG" : "en-US";
  if (range.kind === "day") {
    return new Intl.DateTimeFormat(lng, {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(range.start);
  }
  if (range.kind === "month") {
    return new Intl.DateTimeFormat(lng, {
      month: "long",
      year: "numeric",
    }).format(range.start);
  }
  return new Intl.DateTimeFormat(lng, { year: "numeric" }).format(range.start);
}
