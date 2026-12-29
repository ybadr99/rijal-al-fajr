import { useMemo, useRef, useState } from 'react'
import { MAX_NAME_LENGTH, collapseSpaces, normalizeArabic } from '../lib/arabic'
import { formatArabicDate } from '../lib/dates'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'
import MemberFormModal from './MemberFormModal'
import Modal from './Modal'

export default function TodayView({
  date,
  query = '',
  members,
  allMembers,
  present,
  attendanceCounts = {},
  absenceCounts = {},
  onToggle,
  onCreate,
  onRename,
  onDelete,
  onClearQuery,
  legacyAvailable,
  migrating,
  onMigrate,
}) {
  const needle = normalizeArabic(query)
  const searchName = collapseSpaces(query)
  const filtered = useMemo(() => {
    if (!needle) return members
    return members.filter((member) => normalizeArabic(member.name).includes(needle))
  }, [members, needle])

  const [pendingCreate, setPendingCreate] = useState(null)
  const [creating, setCreating] = useState(false)
  const [nameError, setNameError] = useState('')
  const [editing, setEditing] = useState(null)
  const [menuMember, setMenuMember] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const lastTapRef = useRef({ id: null, time: 0 })
  const longPressTimerRef = useRef(null)
  const longPressFiredRef = useRef(false)
  const pressStartRef = useRef(null)

  function clearLongPress() {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current)
      longPressTimerRef.current = null
    }
  }

  function startLongPress(event, member) {
    longPressFiredRef.current = false
    pressStartRef.current = { x: event.clientX, y: event.clientY }
    clearLongPress()
      longPressTimerRef.current = setTimeout(() => {
        longPressTimerRef.current = null
        longPressFiredRef.current = true
        navigator.vibrate?.(15)
        setMenuMember(member)
      }, 550)
  }

  function moveLongPress(event) {
    const start = pressStartRef.current
    if (!start) return
    const dx = event.clientX - start.x
    const dy = event.clientY - start.y
    if (Math.hypot(dx, dy) > 10) clearLongPress()
  }

  function endLongPress() {
    clearLongPress()
    pressStartRef.current = null
  }

  function handleRowClick(memberId, isPresent) {
    if (longPressFiredRef.current) {
      longPressFiredRef.current = false
      return
    }
    handleRowPress(memberId, isPresent)
  }

  function handleRowPress(memberId, isPresent) {
    if (!isPresent) {
      onToggle(memberId)
      return
    }
    const now = Date.now()
    const last = lastTapRef.current
    if (last.id === memberId && now - last.time < 450) {
      lastTapRef.current = { id: null, time: 0 }
      onToggle(memberId)
      return
    }
    lastTapRef.current = { id: memberId, time: now }
  }

  const exactMatch = needle
    ? members.some((member) => normalizeArabic(member.name) === needle)
    : true
  const showCreate = Boolean(needle) && !exactMatch
  const canCreate =
    searchName.length > 0 && searchName.length <= MAX_NAME_LENGTH && !creating

  async function runCreate(name) {
    setNameError('')
    setCreating(true)
    try {
      const created = await onCreate(name)
      if (created?.id) await onToggle(created.id)
      setPendingCreate(null)
      onClearQuery?.()
    } catch {
      setPendingCreate(null)
    } finally {
      setCreating(false)
    }
  }

  function createFromSearch() {
    if (!searchName) return
    if (searchName.length > MAX_NAME_LENGTH) {
      setNameError(`الاسم يجب ألا يتجاوز ${MAX_NAME_LENGTH} حرفًا`)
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

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await onDelete(deleteTarget.id)
    } catch {
      /* App shows the error toast */
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-xl font-bold">حضور اليوم</h2>
        <p className="text-sm text-stone-500">{formatArabicDate(date)}</p>
      </div>

      {legacyAvailable && (
        <button
          type="button"
          onClick={onMigrate}
          disabled={migrating}
          className="mb-3 min-h-11 w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-700 active:bg-stone-100 disabled:opacity-50"
        >
          {migrating ? 'جارٍ الرفع...' : 'رفع البيانات القديمة'}
        </button>
      )}

      {showCreate && (
        <div className="mb-3">
          <button
            type="button"
            onClick={createFromSearch}
            disabled={!canCreate}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-green-700 bg-green-50 px-4 py-3 font-bold text-green-800 active:bg-green-100 disabled:opacity-50"
          >
            <span className="text-xl leading-none">＋</span>
            <span className="truncate">إضافة «{searchName}» كعضو جديد</span>
          </button>
          {nameError && <p className="mt-2 text-sm font-semibold text-red-600">{nameError}</p>}
        </div>
      )}

      <ul className="space-y-2">
        {filtered.map((member, index) => {
          const isPresent = present.includes(member.id)
          const attendanceDays = attendanceCounts[member.id] ?? 0
          const absenceDays = absenceCounts[member.id] ?? 0
          return (
            <li key={member.id}>
              <button
                type="button"
                onClick={() => handleRowClick(member.id, isPresent)}
                onPointerDown={(event) => startLongPress(event, member)}
                onPointerMove={moveLongPress}
                onPointerUp={endLongPress}
                onPointerLeave={endLongPress}
                onPointerCancel={endLongPress}
                onContextMenu={(event) => event.preventDefault()}
                aria-pressed={isPresent}
                className={`member-row flex min-h-14 w-full select-none items-center gap-3 rounded-xl border px-3 py-2.5 text-right transition duration-150 active:scale-[0.98] ${
                  isPresent
                    ? 'border-green-600 bg-green-700 text-white shadow-sm'
                    : 'border-stone-200 bg-white text-stone-900 active:bg-stone-50'
                }`}
              >
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold transition ${
                    isPresent
                      ? 'border-white/70 bg-white/20 text-white'
                      : 'border-stone-300 text-stone-400'
                  }`}
                >
                  {isPresent ? '✓' : ''}
                </span>
                <span className="flex min-w-0 flex-1 items-center gap-2">
                  <span className="w-6 shrink-0 text-xs font-semibold opacity-60">
                    {index + 1}
                  </span>
                  <span className="truncate text-[17px] font-semibold leading-6">
                    {member.name}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <span
                      title="إجمالي أيام الحضور"
                      aria-label={`إجمالي أيام الحضور: ${attendanceDays}`}
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        isPresent
                          ? 'bg-white/20 text-white'
                          : 'bg-stone-100 text-stone-500'
                      }`}
                    >
                      {attendanceDays} يوم
                    </span>
                    <span
                      title="إجمالي أيام الغياب"
                      aria-label={`إجمالي أيام الغياب: ${absenceDays}`}
                      className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                        isPresent
                          ? 'bg-white/20 text-white'
                          : 'bg-red-50 text-red-600'
                      }`}
                    >
                      {absenceDays} غ
                    </span>
                  </span>
                </span>
                <span
                  className={`shrink-0 text-xs font-bold ${
                    isPresent ? 'text-white/90' : 'text-stone-400'
                  }`}
                >
                  {isPresent ? 'حاضر' : 'غائب'}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      {filtered.length === 0 && (
        <div className="mt-3">
          <EmptyState
            icon={needle ? 'search' : 'users'}
            title={needle ? 'لا يوجد عضو بهذا الاسم' : 'لا يوجد أعضاء'}
            description={
              needle
                ? 'جرّب اسمًا آخر أو أضف هذا الاسم كعضو جديد.'
                : 'أضف عضوًا جديدًا للبدء في تسجيل الحضور.'
            }
          />
        </div>
      )}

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

      <MemberFormModal
        open={Boolean(editing)}
        mode="edit"
        member={editing}
        allMembers={allMembers}
        onClose={() => setEditing(null)}
        onSubmit={(name) => onRename(editing.id, name)}
      />

      <Modal
        open={Boolean(menuMember)}
        title={menuMember?.name ?? ''}
        onClose={() => setMenuMember(null)}
      >
        <div className="space-y-2">
          <button
            type="button"
            onClick={() => {
              const member = menuMember
              setMenuMember(null)
              setEditing(member)
            }}
            className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 py-2 font-bold text-stone-700 active:bg-stone-100"
          >
            تعديل الاسم
          </button>
          <button
            type="button"
            onClick={() => {
              const member = menuMember
              setMenuMember(null)
              setDeleteTarget(member)
            }}
            className="min-h-12 w-full rounded-xl bg-red-600 px-4 py-2 font-bold text-white active:bg-red-700"
          >
            حذف العضو
          </button>
          <button
            type="button"
            onClick={() => setMenuMember(null)}
            className="min-h-11 w-full rounded-xl px-4 py-2 font-semibold text-stone-500 active:bg-stone-100"
          >
            إلغاء
          </button>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف العضو"
        message={
          deleteTarget
            ? `سيتم حذف «${deleteTarget.name}» نهائيًا مع سجل حضوره، ولا يمكن التراجع. هل تريد المتابعة؟`
            : ''
        }
        confirmLabel="حذف نهائي"
        danger
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </section>
  )
}
