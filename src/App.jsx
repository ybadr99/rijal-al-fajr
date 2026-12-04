import { useEffect, useState } from 'react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import {
  getAttendanceForDate,
  getMembers,
  hasLegacyAttendance,
  migrateLegacyAttendance,
  setAttendance,
} from './lib/storage'

const CONNECTION_ERROR = 'تعذر الاتصال بالخادم، تحقق من الاتصال وحاول مرة أخرى'
const SAVE_ERROR = 'تعذر الحفظ، حاول مرة أخرى'

function today() {
  return new Date().toISOString().slice(0, 10)
}

function normalize(text) {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
}

function App() {
  const date = today()
  const [membersList, setMembersList] = useState([])
  const [query, setQuery] = useState('')
  const [present, setPresent] = useState([])
  const [loading, setLoading] = useState(true)
  const [connectionError, setConnectionError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [legacyAvailable, setLegacyAvailable] = useState(false)
  const [migrating, setMigrating] = useState(false)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return
    }

    let cancelled = false

    async function load() {
      if (!supabase) {
        setConnectionError(SUPABASE_CONFIG_ERROR)
        setLoading(false)
        return
      }

      try {
        const members = await getMembers()
        if (cancelled) return
        setMembersList(members)
        console.log(`عدد الأعضاء: ${members.length}`)

        const ids = await getAttendanceForDate(date)
        if (cancelled) return
        setPresent(ids)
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
  }, [date])

  useEffect(() => {
    if (!isSupabaseConfigured) return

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

  const needle = normalize(query)
  const filtered = needle
    ? membersList.filter((member) => normalize(member.name).includes(needle))
    : membersList

  async function toggle(memberId) {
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

  async function handleMigrate() {
    setSaveError('')
    setMigrating(true)
    try {
      const migrated = await migrateLegacyAttendance(membersList)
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

  if (!isSupabaseConfigured) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-stone-50 px-4 text-stone-900">
        <p className="max-w-md text-center text-red-600" dir="rtl">
          إعدادات Supabase غير موجودة. أضف VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY
          في إعدادات Vercel (Environment Variables) ثم أعد النشر (Redeploy).
        </p>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-900">
        <p className="text-stone-500">جارٍ التحميل...</p>
      </main>
    )
  }

  if (connectionError) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-stone-50 text-stone-900">
        <p className="text-center text-red-600">{connectionError}</p>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-stone-50 text-stone-900">
      <div className="mx-auto max-w-xl px-4 py-8">
        <header className="mb-6 flex items-baseline justify-between">
          <h1 className="text-3xl font-bold">رجال الفجر</h1>
          <span className="text-sm text-stone-500">حضور اليوم: {present.length}</span>
        </header>

        {legacyAvailable && (
          <button
            type="button"
            onClick={handleMigrate}
            disabled={migrating}
            className="mb-4 w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm text-stone-700 hover:border-stone-500 disabled:opacity-50"
          >
            {migrating ? 'جارٍ الرفع...' : 'رفع البيانات القديمة'}
          </button>
        )}

        {saveError && (
          <p className="mb-4 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">
            {saveError}
          </p>
        )}

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="ابحث عن عضو..."
          className="mb-4 w-full rounded-lg border border-stone-300 bg-white px-4 py-3 outline-none focus:border-stone-500"
        />

        <ul className="space-y-2">
          {filtered.map((member) => {
            const isPresent = present.includes(member.id)
            return (
              <li key={member.id}>
                <button
                  type="button"
                  onClick={() => toggle(member.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-4 py-3 text-right transition ${
                    isPresent
                      ? 'border-green-600 bg-green-600 text-white'
                      : 'border-stone-300 bg-white hover:border-stone-500'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <span className="w-8 text-sm opacity-70">{member.sortOrder}</span>
                    <span className="font-semibold">{member.name}</span>
                  </span>
                  <span className="text-sm">{isPresent ? 'حاضر' : 'غائب'}</span>
                </button>
              </li>
            )
          })}
        </ul>

        {filtered.length === 0 && (
          <p className="mt-6 text-center text-stone-500">لا يوجد عضو بهذا الاسم</p>
        )}
      </div>
    </main>
  )
}

export default App
