import { useMemo, useState } from 'react'
import { MAX_NAME_LENGTH, collapseSpaces, normalizeArabic } from '../lib/arabic'
import { formatArabicDate } from '../lib/dates'
import ConfirmDialog from './ConfirmDialog'
import MemberFormModal from './MemberFormModal'

export default function TodayView({
  date,
  members,
  allMembers,
  present,
  onToggle,
  onCreate,
  legacyAvailable,
  migrating,
  onMigrate,
}) {
  const [query, setQuery] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const [pendingCreate, setPendingCreate] = useState(null)
  const [creating, setCreating] = useState(false)
  const [searchError, setSearchError] = useState('')

  const needle = normalizeArabic(query)
  const searchName = collapseSpaces(query)
  const filtered = useMemo(() => {
    if (!needle) return members
    return members.filter((member) => normalizeArabic(member.name).includes(needle))
  }, [members, needle])

  const exactMatch = needle
    ? members.some((member) => normalizeArabic(member.name) === needle)
    : true
  const showCreate = Boolean(needle) && !exactMatch
  const canCreate =
    searchName.length > 0 && searchName.length <= MAX_NAME_LENGTH && !creating

  async function runCreate(name) {
    setSearchError('')
    setCreating(true)
    try {
      const created = await onCreate(name)
      if (created?.id) await onToggle(created.id)
      setQuery('')
      setPendingCreate(null)
    } catch {
      setSearchError('تعذر الحفظ، حاول مرة أخرى')
      setPendingCreate(null)
    } finally {
      setCreating(false)
    }
  }

  function createFromSearch() {
    if (!searchName) return
    if (searchName.length > MAX_NAME_LENGTH) {
      setSearchError(`الاسم يجب ألا يتجاوز ${MAX_NAME_LENGTH} حرفًا`)
      return
    }

    const key = normalizeArabic(searchName)
    const duplicates = allMembers.filter(
      (member) => normalizeArabic(member.name) === key,
    )

    if (duplicates.length > 0) {
      setPendingCreate({ name: searchName, duplicates })
      return
    }

    runCreate(searchName)
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">حضور اليوم</h2>
          <p className="mt-1 text-sm text-stone-500">{formatArabicDate(date)}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="shrink-0 rounded-full bg-stone-200 px-3 py-1 text-sm text-stone-700">
            حضور اليوم: {present.length}
          </span>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            aria-label="إضافة عضو"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-700 text-3xl leading-none text-white hover:bg-green-800"
          >
            +
          </button>
        </div>
      </div>

      {legacyAvailable && (
        <button
          type="button"
          onClick={onMigrate}
          disabled={migrating}
          className="mb-3 w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm text-stone-700 hover:border-stone-500 disabled:opacity-50"
        >
          {migrating ? 'جارٍ الرفع...' : 'رفع البيانات القديمة'}
        </button>
      )}

      <input
        type="search"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value)
          setSearchError('')
        }}
        placeholder="ابحث عن عضو..."
        className="mb-4 min-h-12 w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-900 outline-none focus:border-stone-500"
      />

      {searchError && (
        <p className="mb-3 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{searchError}</p>
      )}

      <ul className="space-y-2">
        {filtered.map((member, index) => {
          const isPresent = present.includes(member.id)
          return (
            <li key={member.id} className="flex items-stretch gap-1">
              <button
                type="button"
                onClick={() => onToggle(member.id)}
                aria-pressed={isPresent}
                className={`flex min-h-14 min-w-0 flex-1 items-center justify-between gap-2 rounded-lg border px-4 py-3 text-right transition ${
                  isPresent
                    ? 'border-green-600 bg-green-600 text-white'
                    : 'border-stone-300 bg-white text-stone-900 hover:border-stone-500'
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <span className="w-8 shrink-0 text-sm opacity-70">{index + 1}</span>
                  <span className="truncate font-semibold">{member.name}</span>
                </span>
                <span className="shrink-0 text-sm">{isPresent ? 'حاضر' : 'غائب'}</span>
              </button>
            </li>
          )
        })}
      </ul>

      {filtered.length === 0 && (
        <p className="mt-6 text-center text-stone-500">
          {needle ? 'لا يوجد عضو بهذا الاسم' : 'لا يوجد أعضاء'}
        </p>
      )}

      {showCreate && (
        <div className="mt-3">
          <button
            type="button"
            onClick={createFromSearch}
            disabled={!canCreate}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-green-700 bg-green-50 px-4 py-3 font-semibold text-green-800 hover:bg-green-100 disabled:opacity-50"
          >
            <span className="text-xl leading-none">+</span>
            <span className="truncate">إضافة «{searchName}» كعضو جديد</span>
          </button>
          {searchName.length > MAX_NAME_LENGTH && (
            <p className="mt-2 text-sm text-red-600">
              الاسم يجب ألا يتجاوز {MAX_NAME_LENGTH} حرفًا
            </p>
          )}
        </div>
      )}

      <MemberFormModal
        open={addOpen}
        mode="add"
        allMembers={allMembers}
        onClose={() => setAddOpen(false)}
        onSubmit={onCreate}
      />

      <ConfirmDialog
        open={Boolean(pendingCreate)}
        title="اسم مكرر"
        message="هذا الاسم موجود بالفعل، هل تريد إضافته على أي حال؟"
        details={
          pendingCreate
            ? pendingCreate.duplicates.map(
                (member) => `${member.name}${member.active ? '' : ' (غير نشط)'}`,
              )
            : []
        }
        confirmLabel="إضافة على أي حال"
        busy={creating}
        onConfirm={() => runCreate(pendingCreate.name)}
        onCancel={() => setPendingCreate(null)}
      />
    </section>
  )
}

