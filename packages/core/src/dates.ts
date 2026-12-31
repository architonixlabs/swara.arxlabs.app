/** Yearly dates, for birthdays and anniversaries. Pure: the caller says what today is. */

export interface CalendarDay {
  readonly year: number;
  /** 1 to 12. */
  readonly month: number;
  readonly day: number;
}

const DAY_MS = 86_400_000;
const isLeap = (y: number): boolean => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

/** How many days a month can have; February counts 29, for people born on that day. */
export function daysInMonth(month: number): number {
  return [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1] ?? 0;
}

export function isYearlyDate(month: number, day: number): boolean {
  return Number.isInteger(month) && Number.isInteger(day) && day >= 1 && day <= daysInMonth(month);
}

/** Whole days from today to the next time this date comes round; 0 on the day itself. */
export function daysUntil(month: number, day: number, today: CalendarDay): number {
  const from = Date.UTC(today.year, today.month - 1, today.day);
  const on = (year: number): number =>
    // 29 February is kept on the 28th in years that do not have it.
    Date.UTC(year, month - 1, month === 2 && day === 29 && !isLeap(year) ? 28 : day);
  const thisYear = on(today.year);
  return Math.round(((thisYear >= from ? thisYear : on(today.year + 1)) - from) / DAY_MS);
}
