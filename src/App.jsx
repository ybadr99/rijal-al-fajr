import { useEffect, useMemo, useState } from 'react'
import BottomNav from './components/BottomNav'
import EmptyState from './components/EmptyState'
import MemberFormModal from './components/MemberFormModal'
import MemberHistory from './components/MemberHistory'
import MembersView from './components/MembersView'
import PasscodeGate, { isUnlocked } from './components/PasscodeGate'
import RewardsView from './components/RewardsView'
import SkeletonRows from './components/Skeleton'
import TodayView from './components/TodayView'
import WeekView from './components/WeekView'
import { useToast } from './lib/toast'
import { getAbsenceCounts } from './lib/attendance'
import { collapseSpaces } from './lib/arabic'
import { todayCairo } from './lib/dates'
import {
  createMember,
  deleteMember,
  getAllMembers,
  getAttendanceForDate,
  getAttendanceSummary,
  hasLegacyAttendance,
  migrateLegacyAttendance,
  renameMember,
  setAttendance,
  setMemberActive,
  setMemberRewardClaimed,
} from './lib/storage'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const CONNECTION_ERROR = 'تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى'
const SAVE_ERROR = 'تعذر الحفظ، حاول مرة أخرى'
const SUPABASE_CONFIG_ERROR =
  'إعدادات Supabase غير موجودة. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في إعدادات Vercel ثم أعد النشر.'
const APP_PASSCODE = String(import.meta.env.VITE_APP_PASSCODE ?? '').trim()

function sortMembers(list) {
  return [...list].sort((a, b) => {
    const order = (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
    if (order !== 0) return order
    return String(a.id).localeCompare(String(b.id), 'ar', { numeric: true })
  })
}

function SearchIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  )
}

function App() {
  const { showToast } = useToast()
  const [unlocked, setUnlocked] = useState(() => isUnlocked(APP_PASSCODE))
  const [date, setDate] = useState(() => todayCairo())
  const [pinnedDate, setPinnedDate] = useState(false)
  const [members, setMembers] = useState([])
  const [present, setPresent] = useState([])
  const [attendanceCounts, setAttendanceCounts] = useState({})
  const [recordedDates, setRecordedDates] = useState([])
  const [firstPresentDates, setFirstPresentDates] = useState({})
  const [presentDatesByMember, setPresentDatesByMember] = useState({})
  const [loading, setLoading] = useState(true)
  const [connectionError, setConnectionError] = useState('')
  const [legacyAvailable, setLegacyAvailable] = useState(false)
  const [migrating, setMigrating] = useState(false)
  const [activeTab, setActiveTab] = useState('today')
  const [historyMemberId, setHistoryMemberId] = useState(null)
  const [query, setQuery] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)
  const [online, setOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  )

  useEffect(() => {
    function handleOnline() {
      setOnline(true)
    }
    function handleOffline() {
      setOnline(false)
    }
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  useEffect(() => {
    if (pinnedDate) return undefined
    const timer = setInterval(() => {
      const nextDate = todayCairo()
      setDate((current) => (current === nextDate ? current : nextDate))
    }, 30000)
    return () => clearInterval(timer)
  }, [pinnedDate])

  useEffect(() => {
    if (!isSupabaseConfigured) return

    if (!supabase) {
      setConnectionError(SUPABASE_CONFIG_ERROR)
      setLoading(false)
      return
    }

    let cancelled = false

    async function load() {
      setConnectionError('')
      setLoading(true)
      try {
        const [membersData, ids, summary] = await Promise.all([
          getAllMembers(),
          getAttendanceForDate(date),
          getAttendanceSummary(),
        ])
        if (cancelled) return
        setMembers(sortMembers(membersData))
        setPresent(ids)
        setAttendanceCounts(summary.counts)
        setRecordedDates(summary.recordedDates)
        setFirstPresentDates(summary.firstPresentDates)
        setPresentDatesByMember(summary.presentDatesByMember)
        setLegacyAvailable(hasLegacyAttendance())
      } catch {
        if (!cancelled) setConnectionError(CONNECTION_ERROR)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [date, reloadKey])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    const channel = supabase
      .channel('members-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'members' },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            const id = payload.old?.id
            if (id == null) return
            setMembers((current) =>
              current.filter((member) => member.id !== String(id)),
            )
            return
          }

          const row = payload.new
          if (!row || row.id == null) return

          setMembers((current) => {
            const existing = current.find((member) => member.id === String(row.id))
            const incoming = {
              id: String(row.id),
              name: row.name,
              sortOrder: row.sort_order ?? existing?.sortOrder ?? current.length + 1,
              active: row.active !== false,
              rewardClaimed:
                row.reward_claimed === true || existing?.rewardClaimed === true,
              createdAt: row.created_at ?? existing?.createdAt ?? null,
            }
            return sortMembers([
              ...current.filter((member) => member.id !== incoming.id),
              incoming,
            ])
          })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return

    const channel = supabase
      .channel('attendance-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'attendance' },
        (payload) => {
          const row = payload.eventType === 'DELETE' ? payload.old : payload.new
          if (!row || row.date !== date) return

          const id = String(row.member_id)
          const isPresent = payload.eventType !== 'DELETE' && row.present

          setPresent((current) => {
            if (isPresent) {
              return current.includes(id) ? current : [...current, id]
            }
            return current.filter((memberId) => memberId !== id)
          })

          getAttendanceSummary()
            .then((summary) => {
              setAttendanceCounts(summary.counts)
              setRecordedDates(summary.recordedDates)
              setFirstPresentDates(summary.firstPresentDates)
              setPresentDatesByMember(summary.presentDatesByMember)
            })
            .catch(() => {
              /* keep the current counts if the refresh fails */
            })
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [date])

  const activeMembers = useMemo(() => members.filter((member) => member.active), [members])

  const activeIds = useMemo(
    () => new Set(activeMembers.map((member) => member.id)),
    [activeMembers],
  )

  const presentCount = useMemo(
    () => present.filter((id) => activeIds.has(id)).length,
    [present, activeIds],
  )

  const absenceCounts = useMemo(
    () =>
      getAbsenceCounts(
        members,
        recordedDates,
        presentDatesByMember,
        firstPresentDates,
      ),
    [members, recordedDates, presentDatesByMember, firstPresentDates],
  )

  async function handleToggleToday(memberId) {
    const wasPresent = present.includes(memberId)
    const nextPresent = !wasPresent
    const hadOtherPresent = present.some((id) => id !== memberId)
    const previousDates = recordedDates
    const previousFirstPresent = firstPresentDates
    const previousPresentDatesByMember = presentDatesByMember
    navigator.vibrate?.(10)
    setPresent((current) =>
      nextPresent
        ? current.includes(memberId)
          ? current
          : [...current, memberId]
        : current.filter((id) => id !== memberId),
    )
    setAttendanceCounts((current) => ({
      ...current,
      [memberId]: Math.max(0, (current[memberId] ?? 0) + (nextPresent ? 1 : -1)),
    }))
    setRecordedDates((current) => {
      if (nextPresent) {
        return current.includes(date) ? current : [...current, date].sort()
      }
      return hadOtherPresent ? current : current.filter((day) => day !== date)
    })
    setPresentDatesByMember((current) => {
      const dates = current[memberId] ?? []
      return {
        ...current,
        [memberId]: nextPresent
          ? dates.includes(date)
            ? dates
            : [...dates, date].sort()
          : dates.filter((day) => day !== date),
      }
    })
    if (nextPresent) {
      setFirstPresentDates((current) =>
        current[memberId] && current[memberId] <= date
          ? current
          : { ...current, [memberId]: date },
      )
    }

    try {
      await setAttendance(memberId, date, nextPresent)
    } catch {
      setPresent((current) =>
        wasPresent
          ? current.includes(memberId)
            ? current
            : [...current, memberId]
          : current.filter((id) => id !== memberId),
      )
      setAttendanceCounts((current) => ({
        ...current,
        [memberId]: Math.max(0, (current[memberId] ?? 0) + (nextPresent ? -1 : 1)),
      }))
      setRecordedDates(previousDates)
      setFirstPresentDates(previousFirstPresent)
      setPresentDatesByMember(previousPresentDatesByMember)
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleToggleToday(memberId),
      })
    }
  }

  async function handleCreateMember(rawName) {
    const name = collapseSpaces(rawName)
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const tempSortOrder =
      Math.max(0, ...members.map((member) => Number(member.sortOrder) || 0)) + 1
    const tempMember = {
      id: tempId,
      name,
      sortOrder: tempSortOrder,
      active: true,
      createdAt: date,
    }

    setMembers((current) => sortMembers([...current, tempMember]))

    try {
      const created = await createMember(name)
      setMembers((current) =>
        sortMembers([
          ...current.filter((member) => member.id !== tempId && member.id !== created.id),
          created,
        ]),
      )
      setAttendanceCounts((current) =>
        current[created.id] == null
          ? { ...current, [created.id]: 0 }
          : current,
      )
      showToast('تمت إضافة العضو')
      return created
    } catch (error) {
      setMembers((current) => current.filter((member) => member.id !== tempId))
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleCreateMember(name),
      })
      throw error
    }
  }

  async function handleRenameMember(memberId, rawName) {
    const name = collapseSpaces(rawName)
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setMembers((current) =>
      current.map((member) => (member.id === memberId ? { ...member, name } : member)),
    )

    try {
      const updated = await renameMember(memberId, name)
      setMembers((current) =>
        sortMembers([
          ...current.filter((member) => member.id !== memberId),
          updated,
        ]),
      )
      showToast('تم تحديث الاسم')
      return updated
    } catch (error) {
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? previous : member)),
      )
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleRenameMember(memberId, name),
      })
      throw error
    }
  }

  async function handleSetActive(memberId, active) {
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setMembers((current) =>
      current.map((member) =>
        member.id === memberId ? { ...member, active } : member,
      ),
    )

    try {
      const updated = await setMemberActive(memberId, active)
      setMembers((current) =>
        sortMembers([
          ...current.filter((member) => member.id !== memberId),
          updated,
        ]),
      )
      showToast(active ? 'تم تفعيل العضو' : 'تم تعطيل العضو')
      return updated
    } catch (error) {
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? previous : member)),
      )
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleSetActive(memberId, active),
      })
      throw error
    }
  }

  async function handleSetRewardClaimed(memberId, claimed) {
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setMembers((current) =>
      current.map((member) =>
        member.id === memberId ? { ...member, rewardClaimed: claimed } : member,
      ),
    )

    try {
      const updated = await setMemberRewardClaimed(memberId, claimed)
      setMembers((current) =>
        sortMembers([
          ...current.filter((member) => member.id !== memberId),
          updated,
        ]),
      )
      showToast(claimed ? 'تم تسجيل استلام الجائزة' : 'تم إلغاء علامة الاستلام')
      return updated
    } catch (error) {
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? previous : member)),
      )
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleSetRewardClaimed(memberId, claimed),
      })
      throw error
    }
  }

  async function handleDeleteMember(memberId) {
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return
    const previousCount = attendanceCounts[memberId]
    const previousFirstPresent = firstPresentDates[memberId]
    const previousPresentDates = presentDatesByMember[memberId]

    setMembers((current) => current.filter((member) => member.id !== memberId))
    setPresent((current) => current.filter((id) => id !== memberId))
    setAttendanceCounts((current) => {
      const next = { ...current }
      delete next[memberId]
      return next
    })
    setFirstPresentDates((current) => {
      const next = { ...current }
      delete next[memberId]
      return next
    })
    setPresentDatesByMember((current) => {
      const next = { ...current }
      delete next[memberId]
      return next
    })

    try {
      await deleteMember(memberId)
      showToast('تم حذف العضو')
    } catch (error) {
      setMembers((current) => sortMembers([...current, previous]))
      setAttendanceCounts((current) =>
        previousCount == null ? current : { ...current, [memberId]: previousCount },
      )
      if (previousFirstPresent != null) {
        setFirstPresentDates((current) => ({
          ...current,
          [memberId]: previousFirstPresent,
        }))
      }
      if (previousPresentDates != null) {
        setPresentDatesByMember((current) => ({
          ...current,
          [memberId]: previousPresentDates,
        }))
      }
      showToast(SAVE_ERROR, {
        type: 'error',
        retry: () => handleDeleteMember(memberId),
      })
      throw error
    }
  }

  async function handleMigrate() {
    setMigrating(true)
    try {
      const migrated = await migrateLegacyAttendance(activeMembers)
      if (migrated) {
        const [ids, summary] = await Promise.all([
          getAttendanceForDate(date),
          getAttendanceSummary(),
        ])
        setPresent(ids)
        setAttendanceCounts(summary.counts)
        setRecordedDates(summary.recordedDates)
        setFirstPresentDates(summary.firstPresentDates)
        setPresentDatesByMember(summary.presentDatesByMember)
      }
      setLegacyAvailable(false)
      showToast('تم ترحيل الحضور')
    } catch {
      showToast(SAVE_ERROR, { type: 'error', retry: handleMigrate })
    } finally {
      setMigrating(false)
    }
  }

  function openHistory(memberId) {
    setHistoryMemberId(memberId)
    setActiveTab('history')
  }

  function handleTabChange(tabId) {
    setActiveTab(tabId)
    setQuery('')
  }

  function handleDateChange(next) {
    if (!next) return
    setDate(next)
    setPinnedDate(next !== todayCairo())
  }

  const isToday = date === todayCairo()

  if (APP_PASSCODE && !unlocked) {
    return <PasscodeGate expected={APP_PASSCODE} onUnlock={() => setUnlocked(true)} />
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="flex min-h-[100dvh] items-center justify-center bg-stone-50 px-4 text-stone-900">
        <p className="max-w-md text-center text-red-600" dir="rtl">
          {SUPABASE_CONFIG_ERROR}
        </p>
      </main>
    )
  }

  return (
    <div className="flex min-h-[100dvh] flex-col bg-stone-50 text-stone-900">
      <header className="no-print pt-safe sticky top-0 z-40 border-b border-stone-200 bg-stone-50/95 backdrop-blur">
        <div className="mx-auto w-full max-w-[640px] px-3 pb-2.5 pt-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <h1 className="truncate text-lg font-extrabold tracking-tight">
                رجال الفجر
              </h1>
              <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800">
                {presentCount} / {activeMembers.length}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {!isToday && (
                <button
                  type="button"
                  onClick={() => {
                    setPinnedDate(false)
                    setDate(todayCairo())
                  }}
                  className="rounded-lg bg-green-700 px-2 py-1 text-xs font-bold text-white active:bg-green-800"
                >
                  اليوم
                </button>
              )}
              <input
                type="date"
                value={date}
                readOnly
                tabIndex={-1}
                aria-label="تاريخ الحضور"
                className="pointer-events-none h-9 rounded-lg border border-stone-300 bg-white px-1.5 text-xs font-semibold text-stone-700 outline-none"
              />
            </div>
          </div>

          <label className="mt-2 flex h-11 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 focus-within:border-stone-500">
            <span className="text-stone-400">
              <SearchIcon />
            </span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ابحث عن اسم..."
              aria-label="ابحث عن اسم"
              className="h-full min-w-0 flex-1 bg-transparent text-base text-stone-900 outline-none placeholder:text-stone-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="مسح البحث"
                className="-me-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-lg text-stone-500 active:bg-stone-100"
              >
                ×
              </button>
            )}
          </label>
        </div>
      </header>

      <main className="flex-1">
        <div className="mx-auto w-full max-w-[640px] px-3 pb-[calc(104px+env(safe-area-inset-bottom))] pt-3">
          {!online && (
            <div className="mb-3 rounded-lg bg-amber-100 px-3 py-2 text-center text-xs font-semibold text-amber-900">
              لا يوجد اتصال، لن يتم الحفظ
            </div>
          )}

          {loading ? (
            <SkeletonRows />
          ) : connectionError ? (
            <EmptyState
              icon="cloud-off"
              title="تعذر الاتصال بالخادم"
              description={connectionError}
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
          ) : (
            <>
              {activeTab === 'today' && (
                <TodayView
                  date={date}
                  query={query}
                  members={activeMembers}
                  allMembers={members}
                  present={present}
                  attendanceCounts={attendanceCounts}
                  absenceCounts={absenceCounts}
                  onToggle={handleToggleToday}
                  onCreate={handleCreateMember}
                  onRename={handleRenameMember}
                  onDelete={handleDeleteMember}
                  onClearQuery={() => setQuery('')}
                  legacyAvailable={legacyAvailable}
                  migrating={migrating}
                  onMigrate={handleMigrate}
                />
              )}

              {activeTab === 'week' && (
                <WeekView members={activeMembers} query={query} onOpenHistory={openHistory} />
              )}

              {activeTab === 'members' && (
                <MembersView
                  members={members}
                  query={query}
                  onRename={handleRenameMember}
                  onSetActive={handleSetActive}
                  onDelete={handleDeleteMember}
                  onOpenHistory={openHistory}
                />
              )}

              {activeTab === 'rewards' && (
                <RewardsView
                  members={activeMembers}
                  attendanceCounts={attendanceCounts}
                  onToggleClaimed={handleSetRewardClaimed}
                />
              )}

              {activeTab === 'history' && (
                <MemberHistory
                  members={members}
                  query={query}
                  selectedMemberId={historyMemberId}
                  onSelectMember={setHistoryMemberId}
                  today={date}
                />
              )}
            </>
          )}
        </div>
      </main>

      {!loading && !connectionError && (
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          aria-label="إضافة عضو"
          className="no-print fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-4 z-40 flex min-h-12 select-none items-center gap-1 rounded-full bg-green-700 px-4 font-bold text-white shadow-lg shadow-green-900/20 active:scale-95 active:bg-green-800"
        >
          <span className="text-xl leading-none">＋</span>
          عضو
        </button>
      )}

      <BottomNav activeTab={activeTab} onChange={handleTabChange} />

      <MemberFormModal
        open={addOpen}
        mode="add"
        allMembers={members}
        onClose={() => setAddOpen(false)}
        onSubmit={handleCreateMember}
      />
    </div>
  )
}

export default App
