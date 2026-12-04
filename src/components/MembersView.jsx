import { useMemo, useState } from 'react'
import { normalizeArabic } from '../lib/arabic'
import ConfirmDialog from './ConfirmDialog'
import MemberFormModal from './MemberFormModal'

export default function MembersView({
  members,
  onRename,
  onSetActive,
  onDelete,
  onOpenHistory,
}) {
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  const needle = normalizeArabic(query)
  const filtered = useMemo(() => {
    if (!needle) return members
    return members.filter((member) => normalizeArabic(member.name).includes(needle))
  }, [members, needle])

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    setError('')
    try {
      await onDelete(deleteTarget.id)
    } catch {
      setError('تعذر الحفظ، حاول مرة أخرى')
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  async function toggleActive(member) {
    setBusyId(member.id)
    setError('')
    try {
      await onSetActive(member.id, !member.active)
    } catch {
      setError('تعذر الحفظ، حاول مرة أخرى')
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-4">
        <h2 className="text-2xl font-bold">إدارة الأعضاء</h2>
        <p className="mt-1 text-sm text-stone-500">
          تعديل الاسم، حذف عضو، أو فتح سجل الحضور.
        </p>
      </div>

      {error && (
        <p className="mb-3 rounded-lg bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>
      )}

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="ابحث عن عضو..."
        className="mb-4 min-h-12 w-full rounded-lg border border-stone-300 bg-white px-4 py-3 text-stone-900 outline-none focus:border-stone-500"
      />

      <ul className="space-y-2">
        {filtered.map((member, index) => (
          <li
            key={member.id}
            className="flex items-stretch gap-1 rounded-lg border border-stone-200 bg-white p-1"
          >
            <span className="flex w-8 shrink-0 items-center justify-center text-sm text-stone-500">
              {index + 1}
            </span>

            <span className="flex min-w-0 flex-1 flex-col justify-center px-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold text-stone-900">{member.name}</span>
                {!member.active && (
                  <span className="shrink-0 rounded-full bg-stone-200 px-2 py-0.5 text-xs text-stone-600">
                    غير نشط
                  </span>
                )}
              </span>
            </span>

            <button
              type="button"
              onClick={() => onOpenHistory(member.id)}
              aria-label={`سجل ${member.name}`}
              title="سجل العضو"
              className="flex w-11 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 hover:border-stone-500"
            >
              <ClockIcon />
            </button>

            <button
              type="button"
              onClick={() => setEditing(member)}
              aria-label={`تعديل ${member.name}`}
              title="تعديل الاسم"
              className="flex w-11 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-600 hover:border-stone-500"
            >
              <PencilIcon />
            </button>

            <button
              type="button"
              onClick={() => toggleActive(member)}
              disabled={busyId === member.id}
              aria-label={`${member.active ? 'تعطيل' : 'تفعيل'} ${member.name}`}
              title={member.active ? 'تعطيل العضو' : 'تفعيل العضو'}
              className={`flex w-11 shrink-0 items-center justify-center rounded-lg border bg-white disabled:opacity-50 ${
                member.active
                  ? 'border-amber-500 text-amber-600 hover:bg-amber-50'
                  : 'border-green-600 text-green-700 hover:bg-green-50'
              }`}
            >
              <PowerIcon />
            </button>

            <button
              type="button"
              onClick={() => setDeleteTarget(member)}
              aria-label={`حذف ${member.name}`}
              title="حذف العضو نهائيًا"
              className="flex w-11 shrink-0 items-center justify-center rounded-lg border border-stone-300 bg-white text-red-600 hover:border-red-400"
            >
              <TrashIcon />
            </button>
          </li>
        ))}
      </ul>

      {filtered.length === 0 && (
        <p className="mt-6 text-center text-stone-500">
          {needle ? 'لا يوجد عضو بهذا الاسم' : 'لا يوجد أعضاء'}
        </p>
      )}

      <MemberFormModal
        open={Boolean(editing)}
        mode="edit"
        member={editing}
        allMembers={members}
        onClose={() => setEditing(null)}
        onSubmit={(name) => onRename(editing.id, name)}
      />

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

function ClockIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  )
}

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M3 6h18" />
      <path d="M8 6V4h8v2" />
      <path d="M19 6l-1 14H6L5 6" />
      <path d="M10 11v5" />
      <path d="M14 11v5" />
    </svg>
  )
}

function PowerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 3v9" />
      <path d="M6.6 6.6a9 9 0 1 0 10.8 0" />
    </svg>
  )
}
