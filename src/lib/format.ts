export function formatAmount(amount: number, currency: string, locale = "en") {
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

export function dayKey(iso: string): string {
  return iso.slice(0, 10);
}

export function formatDayLabel(iso: string, locale = "en"): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, today)) return locale === "ar" ? "اليوم" : "Today";
  if (sameDay(d, yesterday)) return locale === "ar" ? "أمس" : "Yesterday";
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(d);
}

export function formatDate(iso: string, locale = "en"): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

export function withDateKeepingTime(baseIso: string, picked: Date): string {
  const base = new Date(baseIso);
  const d = new Date(picked);
  d.setHours(
    base.getHours(),
    base.getMinutes(),
    base.getSeconds(),
    base.getMilliseconds()
  );
  return d.toISOString();
}
