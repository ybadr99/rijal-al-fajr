import { useEffect, useMemo, useState } from 'react'
import { normalizeArabic } from '../lib/arabic'
import {
  addDays,
  formatArabicDate,
  formatDayMonth,
  formatWeekday,
  todayCairo,
  weekDates,
  weekStart,
} from '../lib/dates'
import { getAttendanceForRange, setAttendance } from '../lib/storage'
import EmptyState from './EmptyState'
import { useToast } from '../lib/toast'

const LOAD_ERROR = 'تعذر تحميل سجل الأسبوع، تحقق من الاتصال وحاول مرة أخرى'
const SAVE_ERROR = 'تعذر الحفظ، حاول مرة أخرى'

export default function WeekView({ members, query = '', onOpenHistory }) {
  const { showToast } = useToast()
  const [start, setStart] = useState(() => weekStart(todayCairo()))
  const dates = useMemo(() => weekDates(start), [start])
  const end = dates[dates.length - 1]
  const [byDate, setByDate] = useState({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const today = todayCairo()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setLoadError('')

    getAttendanceForRange(start, end)
      .then((data) => {
        if (!cancelled) setByDate(data)
      })
      .catch(() => {
        if (!cancelled) setLoadError(LOAD_ERROR)
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [start, end, reloadKey])

  const needle = normalizeArabic(query)
  const filtered = useMemo(() => {
    if (!needle) return members
    return members.filter((member) => normalizeArabic(member.name).includes(needle))
  }, [members, needle])

  function isPresent(memberId, date) {
    return (byDate[date] ?? []).includes(memberId)
  }

  const totals = useMemo(
    () =>
      dates.map(
        (date) => filtered.filter((member) => (byDate[date] ?? []).includes(member.id)).length,
      ),
    [dates, filtered, byDate],
  )

  async function toggleCell(memberId, date) {
    const wasPresent = isPresent(memberId, date)

    setByDate((current) => {
      const ids = current[date] ?? []
      return {
        ...current,
        [date]: wasPresent ? ids.filter((id) => id !== memberId) : [...ids, memberId],
      }
    })

    try {
      await setAttendance(memberId, date, !wasPresent)
    } catch {
      setByDate((current) => {
        const ids = current[date] ?? []
        return {
          ...current,
          [date]: wasPresent
            ? ids.includes(memberId)
              ? ids
              : [...ids, memberId]
            : ids.filter((id) => id !== memberId),
        }
      })
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => toggleCell(memberId, date),
      })
    }
  }

  return (
    <section>
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStart(addDays(start, -7))}
            className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:border-stone-500"
          >
            الأسبوع السابق
          </button>
          <button
            type="button"
            onClick={() => setStart(addDays(start, 7))}
            className="min-h-11 rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-semibold text-stone-700 hover:border-stone-500"
          >
            الأسبوع التالي
          </button>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-11 rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-900"
        >
          طباعة
        </button>
      </div>

      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold">حضور الأسبوع</h2>
        <p className="text-sm text-stone-600">
          من {formatArabicDate(start)} إلى {formatArabicDate(end)}
        </p>
      </div>

      {loading ? (
        <p className="py-8 text-center text-stone-500">جارٍ تحميل الأسبوع...</p>
      ) : loadError ? (
        <EmptyState
          icon="cloud-off"
          title="تعذر تحميل الأسبوع"
          description={loadError}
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
      ) : members.length === 0 ? (
        <EmptyState
          icon="users"
          title="لا يوجد أعضاء"
          description="أضف أعضاء لتظهر مصفوفة الحضور الأسبوعية."
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="search"
          title="لا يوجد عضو بهذا الاسم"
          description="جرّب اسمًا آخر للعثور على العضو."
        />
      ) : (
        <div className="week-print-area">
          <div className="print-only mb-4 text-center">
            <h2 className="text-xl font-bold">رجال الفجر – حضور الأسبوع</h2>
            <p>
              من {formatArabicDate(start)} إلى {formatArabicDate(end)}
            </p>
          </div>

          <div className="max-h-[70vh] overflow-auto overscroll-x-contain rounded-lg border border-stone-300 bg-white [-webkit-overflow-scrolling:touch]">
            <table className="week-table w-full min-w-[760px] border-collapse text-sm">
              <thead className="sticky top-0 z-20 bg-stone-100">
                <tr>
                  <th className="sticky right-0 z-30 w-10 border-b border-stone-300 bg-stone-100 px-1 py-2 text-center">
                    م
                  </th>
                  <th className="sticky right-10 z-30 min-w-36 border-b border-stone-300 bg-stone-100 px-3 py-2 text-right">
                    الاسم
                  </th>
                  {dates.map((date) => (
                    <th
                      key={date}
                      className={`min-w-14 border-b border-r border-stone-200 px-1 py-2 text-center font-semibold ${
                        date === today ? 'bg-green-50 text-green-800' : ''
                      }`}
                    >
                      <span className="block">{formatWeekday(date)}</span>
                      <span
                        className={`block text-xs font-normal ${
                          date === today ? 'text-green-700' : 'text-stone-500'
                        }`}
                      >
                        {formatDayMonth(date)}
                      </span>
                    </th>
                  ))}
                  <th className="min-w-20 border-b border-r border-stone-300 px-2 py-2 text-center">
                    أيام الحضور
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((member, index) => {
                  const attendedDays = dates.filter((date) => isPresent(member.id, date)).length
                  return (
                    <tr key={member.id} className="border-b border-stone-200">
                      <td className="sticky right-0 z-10 bg-white px-1 py-2 text-center text-stone-500">
                        {index + 1}
                      </td>
                      <td className="sticky right-10 z-10 bg-white px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenHistory(member.id)}
                          className="min-h-11 w-full truncate text-right font-semibold text-stone-800 hover:underline"
                        >
                          {member.name}
                        </button>
                      </td>
                      {dates.map((date) => {
                        const present = isPresent(member.id, date)
                        const isTodayColumn = date === today
                        return (
                          <td
                            key={date}
                            className={`border-r border-stone-100 p-1 text-center ${
                              isTodayColumn ? 'bg-green-50/50' : ''
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => toggleCell(member.id, date)}
                              aria-pressed={present}
                              aria-label={`${member.name} – ${formatArabicDate(date)} – ${
                                present ? 'حاضر' : 'غائب'
                              }`}
                              className={`attendance-cell flex h-11 w-full min-w-11 items-center justify-center rounded-md text-lg font-bold transition ${
                                present
                                  ? 'attendance-present bg-green-100 text-green-800 active:bg-green-200'
                                  : isTodayColumn
                                    ? 'text-stone-400 active:bg-green-100'
                                    : 'text-stone-300 active:bg-stone-100'
                              }`}
                            >
                              {present ? '✓' : ''}
                            </button>
                          </td>
                        )
                      })}
                      <td className="border-r border-stone-200 px-2 py-2 text-center font-semibold">
                        {attendedDays === 0 ? '' : attendedDays}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="sticky bottom-0 z-20 bg-stone-100 font-bold">
                <tr>
                  <td className="sticky right-0 z-30 bg-stone-100"></td>
                  <td className="sticky right-10 z-30 bg-stone-100 px-3 py-2 text-right">
                    إجمالي الحضور
                  </td>
                  {totals.map((total, index) => (
                    <td key={dates[index]} className="px-1 py-2 text-center">
                      {total}
                    </td>
                  ))}
                  <td className="border-r border-stone-300 px-2 py-2 text-center">
                    {totals.reduce((sum, total) => sum + total, 0)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </section>
  )
}
