// Date helpers for groups. Everything is UTC and dates are stored as UTC midnight,
// so a Monday never turns into a Sunday because of the server's time zone.

// The week starts on Monday: mon = 0 ... sun = 6.
// (JavaScript's getUTCDay() starts on Sunday: sun = 0 ... sat = 6, so use weekday() below instead of it.)
const DAY_NUMBERS = { mon: 0, tue: 1, wed: 2, thu: 3, fri: 4, sat: 5, sun: 6 };
const LECTURE_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri'];

// 'YYYY-MM-DD' -> Date at UTC midnight, or null if it is not a real calendar date
function parseDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const isRealDate =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return isRealDate ? date : null;
}

// Date -> 'YYYY-MM-DD'
function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

// Day of the week with Monday first: Monday = 0 ... Sunday = 6
function weekday(date) {
  return (date.getUTCDay() + 6) % 7;
}

// The Monday of the week the date is in (UTC midnight). A Sunday belongs to the week that started the Monday before.
function startOfWeek(date) {
  const monday = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  monday.setUTCDate(monday.getUTCDate() - weekday(monday));
  return monday;
}

// True when the date falls on one of the lecture days, e.g. ['mon', 'wed']
function isLectureDay(date, lectureDays) {
  return lectureDays.some((day) => DAY_NUMBERS[day] === weekday(date));
}

// endDate = startDate + durationMonths - 1 day.
// If the target month is shorter (31 Jan + 1 month), the day moves to the last day of that month first.
// startDate is a Date (UTC midnight) or 'YYYY-MM-DD'.
function calcEndDate(startDate, durationMonths) {
  const start = typeof startDate === 'string' ? parseDate(startDate) : startDate;
  if (!start) throw new Error('Invalid start date');

  const targetMonth = start.getUTCMonth() + durationMonths;
  const lastDayOfTargetMonth = new Date(Date.UTC(start.getUTCFullYear(), targetMonth + 1, 0)).getUTCDate();
  const day = Math.min(start.getUTCDate(), lastDayOfTargetMonth);

  const end = new Date(Date.UTC(start.getUTCFullYear(), targetMonth, day));
  end.setUTCDate(end.getUTCDate() - 1);
  return end;
}

// Every date from startDate to endDate (both included) that falls on one of the lecture days
function getLectureDates(startDate, endDate, lectureDays) {
  const dates = [];
  const current = new Date(startDate);
  while (current <= endDate) {
    if (isLectureDay(current, lectureDays)) dates.push(new Date(current));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

module.exports = { LECTURE_DAYS, parseDate, formatDate, weekday, startOfWeek, isLectureDay, calcEndDate, getLectureDates };
