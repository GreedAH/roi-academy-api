const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseDate,
  formatDate,
  isLectureDay,
  calcEndDate,
  getLectureDates,
} = require('./groupDates');

const DAY_NUMBERS = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5 };

test('a 6-month group has about 52 lecture dates', () => {
  const start = parseDate('2026-01-05'); // a Monday
  const end = calcEndDate(start, 6);
  const dates = getLectureDates(start, end, ['mon', 'wed']);
  assert.ok(dates.length >= 50 && dates.length <= 54, `got ${dates.length}`);
});

test('every date is on a chosen lecture day', () => {
  const start = parseDate('2026-01-05');
  const end = calcEndDate(start, 6);
  const dates = getLectureDates(start, end, ['mon', 'wed']);
  for (const date of dates) {
    assert.ok([DAY_NUMBERS.mon, DAY_NUMBERS.wed].includes(date.getUTCDay()), formatDate(date));
  }
});

test('the first date equals startDate, and the dates are in order and at UTC midnight', () => {
  const start = parseDate('2026-03-04'); // a Wednesday
  const end = calcEndDate(start, 3);
  const dates = getLectureDates(start, end, ['wed', 'fri']);
  assert.equal(formatDate(dates[0]), '2026-03-04');
  for (let i = 1; i < dates.length; i++) assert.ok(dates[i] > dates[i - 1]);
  for (const date of dates) assert.equal(date.getUTCHours(), 0);
  assert.ok(dates[dates.length - 1] <= end);
});

test('the end date is included when it is a lecture day', () => {
  const dates = getLectureDates(parseDate('2026-01-05'), parseDate('2026-01-12'), ['mon', 'tue']);
  assert.deepEqual(dates.map(formatDate), ['2026-01-05', '2026-01-06', '2026-01-12']);
});

test('calcEndDate for a 31 January start', () => {
  // 31 Jan + 6 months = 31 Jul, minus 1 day
  assert.equal(formatDate(calcEndDate(parseDate('2026-01-31'), 6)), '2026-07-30');
  // 31 Jan + 1 month: February is shorter, so its last day is used, minus 1 day
  assert.equal(formatDate(calcEndDate(parseDate('2027-01-31'), 1)), '2027-02-27');
  // leap year
  assert.equal(formatDate(calcEndDate(parseDate('2028-01-31'), 1)), '2028-02-28');
});

test('calcEndDate for a normal start and across the year end', () => {
  assert.equal(formatDate(calcEndDate(parseDate('2026-01-01'), 1)), '2026-01-31');
  assert.equal(formatDate(calcEndDate(parseDate('2026-10-05'), 6)), '2027-04-04');
  assert.equal(formatDate(calcEndDate('2026-09-01', 12)), '2027-08-31');
});

test('a Monday stays a Monday in any server time zone', () => {
  const originalTz = process.env.TZ;
  try {
    for (const tz of ['America/Los_Angeles', 'Pacific/Auckland', 'Asia/Tokyo', 'UTC']) {
      process.env.TZ = tz;
      const monday = parseDate('2026-01-05');
      assert.equal(monday.getUTCDay(), 1, tz);
      assert.ok(isLectureDay(monday, ['mon']), tz);
      assert.equal(formatDate(monday), '2026-01-05', tz);
      const dates = getLectureDates(monday, calcEndDate(monday, 1), ['mon', 'thu']);
      assert.equal(formatDate(dates[0]), '2026-01-05', tz);
      assert.ok(dates.every((d) => [1, 4].includes(d.getUTCDay())), tz);
    }
  } finally {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  }
});

test('parseDate rejects invalid dates', () => {
  for (const value of ['2026-02-30', '2026-13-01', '2026-1-5', 'abc', '', null, undefined, 20260105]) {
    assert.equal(parseDate(value), null, String(value));
  }
  assert.equal(formatDate(parseDate('2028-02-29')), '2028-02-29');
});
