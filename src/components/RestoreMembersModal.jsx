import { useEffect, useState } from 'react'
import Modal from './Modal'

export default function RestoreMembersModal({ open, members, onClose, onRestore }) {
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setBusyId('')
    setError('')
  }, [open])

  async function restore(member) {
    setBusyId(member.id)
    setError('')
    try {
      await onRestore(member.id)
    } catch {
      setError('تعذر الحفظ، حاول مرة أخرى')
    } finally {
      setBusyId('')
    }
  }

  return (
    <Modal open={open} title="الأعضاء المحذوفون" onClose={onClose}>
      <p className="mb-3 text-sm text-stone-500">
        استعد العضو ليظهر مرة أخرى في القائمة اليومية مع الاحتفاظ بسجل حضوره.
      </p>

      {error && (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
      )}

      {members.length === 0 ? (
        <p className="rounded-lg bg-stone-50 px-3 py-6 text-center text-stone-500">
          لا يوجد أعضاء محذوفون
        </p>
      ) : (
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {members.map((member) => (
            <li
              key={member.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-stone-200 px-3 py-2"
            >
              <span className="min-w-0 truncate font-semibold text-stone-800">{member.name}</span>
              <button
                type="button"
                onClick={() => restore(member)}
                disabled={busyId === member.id}
                className="min-h-11 shrink-0 rounded-lg bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-50"
              >
                {busyId === member.id ? 'جارٍ...' : 'استعادة'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  )
}
