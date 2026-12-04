import Modal from './Modal'

export default function ConfirmDialog({
  open,
  title,
  message,
  details = [],
  confirmLabel = 'تأكيد',
  cancelLabel = 'إلغاء',
  busy = false,
  danger = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} title={title} onClose={busy ? () => {} : onCancel}>
      <p className="whitespace-pre-line text-stone-700">{message}</p>

      {details.length > 0 && (
        <ul className="mt-3 max-h-40 space-y-1 overflow-y-auto rounded-lg bg-stone-50 p-3 text-sm text-stone-700">
          {details.map((detail, index) => (
            <li key={`${detail}-${index}`}>{detail}</li>
          ))}
        </ul>
      )}

      <div className="mt-6 flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="min-h-12 flex-1 rounded-lg border border-stone-300 bg-white px-4 py-2 font-semibold text-stone-700 disabled:opacity-50"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`min-h-12 flex-1 rounded-lg px-4 py-2 font-semibold text-white disabled:opacity-50 ${
            danger ? 'bg-red-600 hover:bg-red-700' : 'bg-green-700 hover:bg-green-800'
          }`}
        >
          {busy ? 'جارٍ...' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
