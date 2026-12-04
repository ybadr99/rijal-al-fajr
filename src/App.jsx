import { useEffect, useMemo, useState } from 'react'
import MemberHistory from './components/MemberHistory'
import MembersView from './components/MembersView'
import TodayView from './components/TodayView'
import WeekView from './components/WeekView'
import { collapseSpaces } from './lib/arabic'
import { formatArabicDate, todayCairo } from './lib/dates'
import {
  createMember,
  deleteMember,
  getAllMembers,
  getAttendanceForDate,
  hasLegacyAttendance,
  migrateLegacyAttendance,
  renameMember,
  setAttendance,
  setMemberActive,
} from './lib/storage'
import { isSupabaseConfigured, supabase } from './lib/supabase'

const CONNECTION_ERROR = 'تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى'
const SAVE_ERROR = 'تعذر الحفظ، حاول مرة أخرى'
const SUPABASE_CONFIG_ERROR =
  'إعدادات Supabase غير موجودة. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY في إعدادات Vercel ثم أعد النشر.'

const TABS = [
  { id: 'today', label: 'اليوم' },
  { id: 'week', label: 'الأسبوع' },
  { id: 'members', label: 'الأعضاء' },
  { id: 'history', label: 'سجل العضو' },
]

function sortMembers(list) {
  return [...list].sort((a, b) => {
    const order = (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0)
    if (order !== 0) return order
    return String(a.id).localeCompare(String(b.id), 'ar', { numeric: true })
  })
}

function App() {
  const [date, setDate] = useState(() => todayCairo())
  const [members, setMembers] = useState([])
  const [present, setPresent] = useState([])
  const [loading, setLoading] = useState(true)
  const [connectionError, setConnectionError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [legacyAvailable, setLegacyAvailable] = useState(false)
  const [migrating, setMigrating] = useState(false)
  const [activeTab, setActiveTab] = useState('today')
  const [historyMemberId, setHistoryMemberId] = useState(null)

  useEffect(() => {
    const timer = setInterval(() => {
      const nextDate = todayCairo()
      setDate((current) => (current === nextDate ? current : nextDate))
    }, 30000)
    return () => clearInterval(timer)
  }, [])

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
      try {
        const [membersData, ids] = await Promise.all([
          getAllMembers(),
          getAttendanceForDate(date),
        ])
        if (cancelled) return
        setMembers(sortMembers(membersData))
        setPresent(ids)
        setLegacyAvailable(hasLegacyAttendance())
        console.log(`عدد الأعضاء: ${membersData.length}`)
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
  }, [date])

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
        },
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [date])

  const activeMembers = useMemo(() => members.filter((member) => member.active), [members])

  async function handleToggleToday(memberId) {
    const wasPresent = present.includes(memberId)
    const nextPresent = !wasPresent
    setSaveError('')
    setPresent((current) =>
      nextPresent
        ? current.includes(memberId)
          ? current
          : [...current, memberId]
        : current.filter((id) => id !== memberId),
    )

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
      setSaveError(SAVE_ERROR)
    }
  }

  async function handleCreateMember(rawName) {
    const name = collapseSpaces(rawName)
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const tempSortOrder =
      Math.max(0, ...members.map((member) => Number(member.sortOrder) || 0)) + 1
    const tempMember = { id: tempId, name, sortOrder: tempSortOrder, active: true }

    setSaveError('')
    setMembers((current) => sortMembers([...current, tempMember]))

    try {
      const created = await createMember(name)
      setMembers((current) =>
        sortMembers([
          ...current.filter((member) => member.id !== tempId && member.id !== created.id),
          created,
        ]),
      )
      return created
    } catch (error) {
      setMembers((current) => current.filter((member) => member.id !== tempId))
      setSaveError(SAVE_ERROR)
      throw error
    }
  }

  async function handleRenameMember(memberId, rawName) {
    const name = collapseSpaces(rawName)
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setSaveError('')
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
      return updated
    } catch (error) {
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? previous : member)),
      )
      setSaveError(SAVE_ERROR)
      throw error
    }
  }

  async function handleSetActive(memberId, active) {
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setSaveError('')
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
      return updated
    } catch (error) {
      setMembers((current) =>
        current.map((member) => (member.id === memberId ? previous : member)),
      )
      setSaveError(SAVE_ERROR)
      throw error
    }
  }

  async function handleDeleteMember(memberId) {
    const previous = members.find((member) => member.id === memberId)
    if (!previous) return

    setSaveError('')
    setMembers((current) => current.filter((member) => member.id !== memberId))
    setPresent((current) => current.filter((id) => id !== memberId))

    try {
      await deleteMember(memberId)
    } catch (error) {
      setMembers((current) => sortMembers([...current, previous]))
      setSaveError(SAVE_ERROR)
      throw error
    }
  }

  async function handleMigrate() {
    setSaveError('')
    setMigrating(true)
    try {
      const migrated = await migrateLegacyAttendance(activeMembers)
      if (migrated) {
        const ids = await getAttendanceForDate(date)
        setPresent(ids)
      }
      setLegacyAvailable(false)
    } catch {
      setSaveError(SAVE_ERROR)
    } finally {
      setMigrating(false)
    }
  }

  function openHistory(memberId) {
    setHistoryMemberId(memberId)
    setActiveTab('history')
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 text-stone-900">
        <p className="max-w-md text-center text-red-600" dir="rtl">
          {SUPABASE_CONFIG_ERROR}
        </p>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-50 text-stone-900">
        <p className="text-stone-500">جارٍ التحميل...</p>
      </main>
    )
  }

  if (connectionError) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-stone-50 px-4 text-stone-900">
        <p className="text-center text-red-600">{connectionError}</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900">
      <div className="mx-auto max-w-6xl px-4 py-6">
        <header className="no-print mb-4 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-3xl font-bold">رجال الفجر</h1>
          <span className="text-sm text-stone-500">{formatArabicDate(date)}</span>
        </header>

        <nav
          aria-label="الأقسام"
          className="no-print mb-4 grid grid-cols-4 gap-1 rounded-xl bg-stone-200 p-1"
        >
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={activeTab === tab.id ? 'page' : undefined}
              className={`min-h-12 rounded-lg px-2 py-2 text-sm font-semibold transition ${
                activeTab === tab.id
                  ? 'bg-white text-stone-900 shadow-sm'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </nav>

        {saveError && (
          <p className="no-print mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">
            {saveError}
          </p>
        )}

        {activeTab === 'today' && (
          <TodayView
            date={date}
            members={activeMembers}
            allMembers={members}
            present={present}
            onToggle={handleToggleToday}
            onCreate={handleCreateMember}
            legacyAvailable={legacyAvailable}
            migrating={migrating}
            onMigrate={handleMigrate}
          />
        )}

        {activeTab === 'week' && (
          <WeekView members={activeMembers} onOpenHistory={openHistory} />
        )}

        {activeTab === 'members' && (
          <MembersView
            members={members}
            onRename={handleRenameMember}
            onSetActive={handleSetActive}
            onDelete={handleDeleteMember}
            onOpenHistory={openHistory}
          />
        )}

        {activeTab === 'history' && (
          <MemberHistory
            members={members}
            selectedMemberId={historyMemberId}
            onSelectMember={setHistoryMemberId}
            today={date}
          />
        )}
      </div>
    </main>
  )
}

export default App
