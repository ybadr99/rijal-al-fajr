import { useEffect, useMemo, useState } from 'react'
import { normalizeArabic } from '../lib/arabic'
import {
  addDays,
  eachDate,
  formatArabicDate,
  formatWeekday,
  monthStart,
  todayCairo,
  weekStart,
} from '../lib/dates'
import { getJoinDate } from '../lib/attendance'
import { getAttendanceForRange, getFirstPresentDates } from '../lib/storage'
import EmptyState from './EmptyState'

const LOAD_ERROR = 'تعذر تحميل السجل، تحقق من الاتصال وحاول مرة أخرى'

const PRESETS = [
  { id: 'week', label: 'هذا الأسبوع' },
  { id: 'last30', label: 'آخر 30 يومًا' },
  { id: 'month', label: 'هذا الشهر' },
  { id: 'custom', label: 'نطاق مخصص' },
]

function buildStats(member, recordedDates, byDate, joinDate) {
  const eligibleDates = joinDate
    ? recordedDates.filter((date) => date >= joinDate)
    : recordedDates
  const presentDates = eligibleDates.filter((date) =>
    (byDate[date] ?? []).includes(member.id),
  )
  const presentDays = presentDates.length
  const absentDays = eligibleDates.length - presentDays
  const percentage =
    eligibleDates.length === 0
      ? null
      : Math.round((presentDays / eligibleDates.length) * 100)

  let longestStreak = 0
  let run = 0
  for (const date of eligibleDates) {
    if ((byDate[date] ?? []).includes(member.id)) {
      run += 1
      if (run > longestStreak) longestStreak = run
    } else {
      run = 0
    }
  }

  let currentStreak = 0
  for (let index = eligibleDates.length - 1; index >= 0; index -= 1) {
    if ((byDate[eligibleDates[index]] ?? []).includes(member.id)) {
      currentStreak += 1
    } else {
      break
    }
  }

  return {
    member,
    presentDays,
    absentDays,
    percentage,
    currentStreak,
    longestStreak,
    presentSet: new Set(presentDates),
  }
}

export default function MemberHistory({
  members,
  query = '',
  selectedMemberId,
  onSelectMember,
  today = todayCairo(),
}) {
  const initialWeekStart = weekStart(today)
  const [preset, setPreset] = useState('week')
  const [start, setStart] = useState(initialWeekStart)
  const [end, setEnd] = useState(addDays(initialWeekStart, 6))
  const [byDate, setByDate] = useState({})
  const [firstPresentDates, setFirstPresentDates] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [lowestFirst, setLowestFirst] = useState(false)
  const [minAttendance, setMinAttendance] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')

    Promise.all([getAttendanceForRange(start, end), getFirstPresentDates()])
      .then(([rangeData, firstPresent]) => {
        if (!cancelled) {
          setByDate(rangeData)
          setFirstPresentDates(firstPresent)
        }
      })
      .catch(() => {
        if (!cancelled) setError(LOAD_ERROR)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [start, end, reloadKey])

  const datesInRange = useMemo(() => eachDate(start, end), [start, end])
  const recordedDates = useMemo(
    () => Object.keys(byDate).filter((date) => date >= start && date <= end).sort(),
    [byDate, start, end],
  )

  const summary = useMemo(() => {
    return members
      .map((member) =>
        buildStats(
          member,
          recordedDates,
          byDate,
          getJoinDate(member, firstPresentDates),
        ),
      )
      .sort((a, b) => {
        if (a.percentage === null && b.percentage === null) {
          return a.member.sortOrder - b.member.sortOrder
        }
        if (a.percentage === null) return 1
        if (b.percentage === null) return -1
        const diff = lowestFirst
          ? a.percentage - b.percentage
          : b.percentage - a.percentage
        return diff || a.member.sortOrder - b.member.sortOrder
      })
  }, [members, recordedDates, byDate, firstPresentDates, lowestFirst])

  const needle = normalizeArabic(query)
  const minAttendanceCount = Math.max(0, Number(minAttendance) || 0)
  const visibleSummary = summary.filter((item) => {
    if (needle && !normalizeArabic(item.member.name).includes(needle)) return false
    if (minAttendanceCount > 0 && item.presentDays < minAttendanceCount) return false
    return true
  })

  const selected = selectedMemberId
    ? summary.find((item) => item.member.id === selectedMemberId)
    : null

  function choosePreset(id) {
    setPreset(id)
    if (id === 'week') {
      const week = weekStart(today)
      setStart(week)
      setEnd(addDays(week, 6))
    } else if (id === 'last30') {
      setStart(addDays(today, -29))
      setEnd(today)
    } else if (id === 'month') {
      setStart(monthStart(today))
      setEnd(today)
    }
  }

  function changeStart(value) {
    if (!value) return
    setPreset('custom')
    setStart(value)
    if (value > end) setEnd(value)
  }

  function changeEnd(value) {
    if (!value) return
    setPreset('custom')
    setEnd(value)
    if (value < start) setStart(value)
  }

  return (
    <section className="mx-auto max-w-4xl">
      <div className="mb-4">
        <h2 className="text-2xl font-bold">سجل العضو</h2>
        <p className="mt-1 text-sm text-stone-500">
          اختر عضوًا ثم حدد الفترة لعرض نسبة الحضور والسلاسل.
        </p>
      </div>

      <div className="mb-4 rounded-xl border border-stone-200 bg-white p-3">
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => choosePreset(option.id)}
              className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold ${
                preset === option.id
                  ? 'bg-stone-800 text-white'
                  : 'border border-stone-300 bg-white text-stone-700 hover:border-stone-500'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="text-sm font-semibold text-stone-700">
              من
              <input
                type="date"
                value={start}
                onChange={(event) => changeStart(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal text-stone-900 outline-none focus:border-stone-500"
              />
            </label>
            <label className="text-sm font-semibold text-stone-700">
              إلى
              <input
                type="date"
                value={end}
                onChange={(event) => changeEnd(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal text-stone-900 outline-none focus:border-stone-500"
              />
            </label>
          </div>
        )}

        <div className="mt-3">
          <label className="text-sm font-semibold text-stone-700">
            حد أدنى للحضور (أيام)
            <input
              type="number"
              min="0"
              inputMode="numeric"
              value={minAttendance}
              onChange={(event) => setMinAttendance(event.target.value)}
              placeholder="مثال: 3"
              className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-normal text-stone-900 outline-none focus:border-stone-500"
            />
          </label>
        </div>

        <p className="mt-2 text-xs text-stone-500">
          الأسبوع من السبت إلى الجمعة. الأيام التي لم يسجل فيها أحد لا تُحتسب في النسبة.
        </p>
      </div>

      {error ? (
        <EmptyState
          icon="cloud-off"
          title="تعذر تحميل السجل"
          description={error}
          action={
            <button
              type="button"
              onClick={() => setReloadKey((key) => key + 1)}
              className="min-h-12 w-full rounded-xl bg-green-700 px-4 py-2 font-bold text-white active:bg-green-800"
            >
              إعادة المحاولة
            </button>
          }
        />
      ) : selected ? (
        <MemberDetails
          item={selected}
          datesInRange={datesInRange}
          byDate={byDate}
          loading={loading}
          onBack={() => onSelectMember(null)}
        />
      ) : (
        <div>
          <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h3 className="text-lg font-bold">
              ملخص الأعضاء
              {!loading && (
                <span className="me-2 text-sm font-semibold text-stone-500">
                  ({visibleSummary.length})
                </span>
              )}
            </h3>
            <button
              type="button"
              onClick={() => setLowestFirst((value) => !value)}
              className="min-h-11 self-start rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:border-stone-500"
            >
              {lowestFirst ? 'عرض الأعلى حضورًا أولًا' : 'عرض الأقل حضورًا أولًا'}
            </button>
          </div>

          {loading ? (
            <p className="py-8 text-center text-stone-500">جارٍ تحميل السجل...</p>
          ) : members.length === 0 ? (
            <EmptyState
              icon="users"
              title="لا يوجد أعضاء"
              description="أضف أعضاء لعرض سجل الحضور."
            />
          ) : visibleSummary.length === 0 ? (
            <EmptyState
              icon="search"
              title="لا يوجد عضو بهذا الاسم"
              description="جرّب اسمًا آخر للعثور على العضو."
            />
          ) : (
            <ul className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              {visibleSummary.map((item) => (
                <li key={item.member.id} className="border-b border-stone-100 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => onSelectMember(item.member.id)}
                    className="flex min-h-16 w-full items-center justify-between gap-3 px-3 py-2 text-right hover:bg-stone-50"
                  >
                    <span className="min-w-0">
                      <span className="flex items-center gap-2">
                        <span className="truncate font-semibold text-stone-900">
                          {item.member.name}
                        </span>
                        {!item.member.active && (
                          <span className="shrink-0 rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-600">
                            غير نشط
                          </span>
                        )}
                      </span>
                      <span className="mt-1 block text-xs text-stone-500">
                        حضور {item.presentDays} · غياب {item.absentDays}
                      </span>
                    </span>
                    <span className="shrink-0 text-lg font-bold text-stone-800">
                      {item.percentage === null ? '—' : `${item.percentage}%`}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!loading && recordedDates.length === 0 && (
            <p className="mt-3 text-center text-sm text-stone-500">
              لا توجد أيام مسجلة في هذه الفترة.
            </p>
          )}
        </div>
      )}
    </section>
  )
}

function MemberDetails({ item, datesInRange, byDate, loading, onBack }) {
  const { member } = item

  return (
    <div>
      <button
        type="button"
        onClick={onBack}
        className="mb-3 min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:border-stone-500"
      >
        ← تغيير العضو
      </button>

      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h3 className="text-xl font-bold text-stone-900">{member.name}</h3>
          {!member.active && (
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-600">
              غير نشط
            </span>
          )}
        </div>

        {loading ? (
          <p className="py-8 text-center text-stone-500">جارٍ تحميل السجل...</p>
        ) : item.percentage === null ? (
          <p className="rounded-lg bg-stone-50 px-3 py-6 text-center text-stone-500">
            لا توجد أيام مسجلة في هذه الفترة.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <StatCard label="أيام الحضور" value={item.presentDays} />
              <StatCard label="أيام الغياب" value={item.absentDays} />
              <StatCard label="نسبة الحضور" value={`${item.percentage}%`} />
              <StatCard label="السلسلة الحالية" value={`${item.currentStreak} يوم`} />
              <StatCard label="أطول سلسلة" value={`${item.longestStreak} يوم`} />
            </div>

            <h4 className="mb-2 mt-5 font-bold text-stone-800">تفاصيل الأيام</h4>
            <div className="max-h-96 overflow-y-auto rounded-lg border border-stone-200">
              {datesInRange.map((date) => {
                const recorded = Boolean(byDate[date])
                const present = recorded && item.presentSet.has(date)
                const label = present ? 'حاضر' : recorded ? 'غائب' : 'لا يوجد تسجيل'
                const mark = present ? '✓' : recorded ? '✗' : '—'
                return (
                  <div
                    key={date}
                    className="flex items-center justify-between gap-3 border-b border-stone-100 px-3 py-2 last:border-b-0"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-stone-800">
                        {formatWeekday(date)}
                      </span>
                      <span className="block text-xs text-stone-500">
                        {formatArabicDate(date)}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 text-sm font-semibold ${
                        present
                          ? 'text-green-700'
                          : recorded
                            ? 'text-red-600'
                            : 'text-stone-400'
                      }`}
                    >
                      {mark} {label}
                    </span>
                  </div>
                )
              })}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-lg bg-stone-50 px-3 py-3 text-center">
      <div className="text-xl font-bold text-stone-900">{value}</div>
      <div className="mt-1 text-xs text-stone-500">{label}</div>
    </div>
  )
}
