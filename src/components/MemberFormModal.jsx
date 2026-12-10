import { useEffect, useState } from 'react'
import { MAX_NAME_LENGTH, collapseSpaces, normalizeArabic } from '../lib/arabic'
import Modal from './Modal'

export default function MemberFormModal({
  open,
  mode = 'add',
  member = null,
  allMembers = [],
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [duplicates, setDuplicates] = useState([])
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!open) return
    setName(member?.name ?? '')
    setError('')
    setDuplicates([])
    setSubmitting(false)
  }, [open, member])

  const cleanedName = collapseSpaces(name)
  const warningVisible = duplicates.length > 0

  function validate() {
    if (!cleanedName) return 'الاسم مطلوب'
    if (cleanedName.length > MAX_NAME_LENGTH) {
      return `الاسم يجب ألا يتجاوز ${MAX_NAME_LENGTH} حرفًا`
    }
    return ''
  }

  async function submit(force) {
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }

    if (mode === 'add' && !force && !warningVisible) {
      const key = normalizeArabic(cleanedName)
      const found = allMembers.filter((item) => normalizeArabic(item.name) === key)
      if (found.length > 0) {
        setDuplicates(found)
        return
      }
    }

    setError('')
    setSubmitting(true)
    try {
      await onSubmit(cleanedName)
      onClose()
    } catch {
      setError('تعذر الحفظ، حاول مرة أخرى')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title={mode === 'add' ? 'إضافة عضو' : 'تعديل اسم العضو'}
      onClose={submitting ? () => {} : onClose}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          submit(warningVisible)
        }}
      >
        <label htmlFor="member-name" className="mb-1 block text-sm font-semibold text-stone-700">
          الاسم
        </label>
        <input
          id="member-name"
          type="text"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoFocus
          onChange={(event) => {
            setName(event.target.value)
            setError('')
            setDuplicates([])
          }}
          placeholder="اكتب اسم العضو"
          className="min-h-12 w-full rounded-xl border border-stone-300 bg-white px-4 py-2 text-base text-stone-900 outline-none focus:border-stone-500"
        />
        <div className="mt-1 flex items-center justify-between gap-2 text-xs">
          <span className="text-red-600">{error}</span>
          <span className="text-stone-500">
            {name.length}/{MAX_NAME_LENGTH}
          </span>
        </div>

        {warningVisible && (
          <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <p className="font-semibold">هذا الاسم موجود بالفعل، هل تريد إضافته على أي حال؟</p>
            <ul className="mt-2 list-inside list-disc">
              {duplicates.map((item) => (
                <li key={item.id}>
                  {item.name}
                  {!item.active ? ' (غير نشط)' : ''}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 space-y-2">
          <button
            type="submit"
            disabled={submitting}
            className="min-h-12 w-full rounded-xl bg-green-700 px-4 py-2 font-bold text-white active:bg-green-800 disabled:opacity-50"
          >
            {submitting ? 'جارٍ الحفظ...' : warningVisible ? 'إضافة على أي حال' : 'حفظ'}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-11 w-full rounded-xl px-4 py-2 font-semibold text-stone-500 active:bg-stone-100 disabled:opacity-50"
          >
            إلغاء
          </button>
        </div>
      </form>
    </Modal>
  )
}
