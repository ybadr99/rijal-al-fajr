import { useMemo, useState } from 'react'
import { normalizeArabic } from '../lib/arabic'
import ConfirmDialog from './ConfirmDialog'
import EmptyState from './EmptyState'
import MemberFormModal from './MemberFormModal'

export default function MembersView({
  members,
  query = '',
  onRename,
  onSetActive,
  onDelete,
  onOpenHistory,
}) {
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [menuId, setMenuId] = useState(null)

  const needle = normalizeArabic(query)
  const filtered = useMemo(() => {
    if (!needle) return members
    return members.filter((member) => normalizeArabic(member.name).includes(needle))
  }, [members, needle])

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

  async function toggleActive(member) {
    setMenuId(null)
    setBusyId(member.id)
    try {
      await onSetActive(member.id, !member.active)
    } catch {
      /* App shows the error toast */
    } finally {
      setBusyId('')
    }
  }

  return (
    <section className="mx-auto max-w-xl">
      <div className="mb-3">
        <h2 className="text-xl font-bold">إدارة الأعضاء</h2>
        <p className="mt-1 text-sm text-stone-500">
          تعديل الاسم، تفعيل أو تعطيل عضو، أو فتح سجل الحضور.
        </p>
      </div>

      {menuId !== null && (
        <button
          type="button"
          aria-label="إغلاق القائمة"
          onClick={() => setMenuId(null)}
          className="fixed inset-0 z-20 cursor-default"
        />
      )}

      <ul className="space-y-2">
        {filtered.map((member, index) => (
          <li
            key={member.id}
            className={`member-row relative flex min-h-14 select-none items-center gap-2 rounded-xl border border-stone-200 bg-white px-2 ${
              menuId === member.id ? 'z-30' : ''
            }`}
          >
            <span className="flex w-7 shrink-0 items-center justify-center text-xs font-semibold text-stone-400">
              {index + 1}
            </span>

            <span className="flex min-w-0 flex-1 items-center gap-2 py-3">
              <span className="truncate text-[17px] font-semibold leading-6 text-stone-900">
                {member.name}
              </span>
              {!member.active && (
                <span className="shrink-0 rounded-full bg-stone-200 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
                  غير نشط
                </span>
              )}
            </span>

            <button
              type="button"
              onClick={() => setMenuId(menuId === member.id ? null : member.id)}
              disabled={busyId === member.id}
              aria-label={`خيارات ${member.name}`}
              aria-expanded={menuId === member.id}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-stone-500 active:bg-stone-100 disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
                <circle cx="12" cy="5" r="1.8" />
                <circle cx="12" cy="12" r="1.8" />
                <circle cx="12" cy="19" r="1.8" />
              </svg>
            </button>

            {menuId === member.id && (
              <div className="absolute end-0 top-full z-30 mt-1 w-44 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 text-sm shadow-xl">
                <MenuButton
                  onClick={() => {
                    setMenuId(null)
                    onOpenHistory(member.id)
                  }}
                >
                  سجل العضو
                </MenuButton>
                <MenuButton
                  onClick={() => {
                    setMenuId(null)
                    setEditing(member)
                  }}
                >
                  تعديل الاسم
                </MenuButton>
                <MenuButton onClick={() => toggleActive(member)}>
                  {member.active ? 'تعطيل العضو' : 'تفعيل العضو'}
                </MenuButton>
                <MenuButton
                  danger
                  onClick={() => {
                    setMenuId(null)
                    setDeleteTarget(member)
                  }}
                >
                  حذف نهائي
                </MenuButton>
              </div>
            )}
          </li>
        ))}
      </ul>

      {filtered.length === 0 && (
        <EmptyState
          icon={needle ? 'search' : 'users'}
          title={needle ? 'لا يوجد عضو بهذا الاسم' : 'لا يوجد أعضاء'}
          description={
            needle
              ? 'جرّب اسمًا آخر للعثور على العضو.'
              : 'أضف عضوًا جديدًا من الزر العائم بالأسفل.'
          }
        />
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

function MenuButton({ children, danger = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-11 w-full items-center px-3 text-right font-semibold active:bg-stone-100 ${
        danger ? 'text-red-600' : 'text-stone-700'
      }`}
    >
      {children}
    </button>
  )
}
