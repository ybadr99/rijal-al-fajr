const CAIRO_TIMEZONE = 'Africa/Cairo'
const WEEKDAYS = [
  'الأحد',
  'الاثنين',
  'الثلاثاء',
  'الأربعاء',
  'الخميس',
  'الجمعة',
  'السبت',
]

const cairoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAIRO_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const arabicDateFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const arabicDayMonthFormatter = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
})

export function todayCairo(now = new Date()) {
  const parts = cairoDateFormatter.formatToParts(now)
  const values = {}
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value
  }
  return `${values.year}-${values.month}-${values.day}`
}

export function parseDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day))
}

export function toDateString(date) {
  return date.toISOString().slice(0, 10)
}

export function addDays(dateString, days) {
  const date = parseDate(dateString)
  date.setUTCDate(date.getUTCDate() + days)
  return toDateString(date)
}

export function weekdayIndex(dateString) {
  return parseDate(dateString).getUTCDay()
}

export function formatWeekday(dateString) {
  return WEEKDAYS[weekdayIndex(dateString)]
}

export function weekStart(dateString = todayCairo()) {
  const offset = (weekdayIndex(dateString) + 1) % 7
  return addDays(dateString, -offset)
}

export function weekDates(startDate) {
  return Array.from({ length: 6 }, (_, index) => addDays(startDate, index))
}

export function formatArabicDate(dateString) {
  return arabicDateFormatter.format(parseDate(dateString))
}

export function formatDayMonth(dateString) {
  return arabicDayMonthFormatter.format(parseDate(dateString))
}

export function monthStart(dateString) {
  return `${dateString.slice(0, 7)}-01`
}

export function eachDate(startDate, endDate) {
  const dates = []
  let current = startDate
  while (current <= endDate && dates.length < 10000) {
    dates.push(current)
    current = addDays(current, 1)
  }
  return dates
}
