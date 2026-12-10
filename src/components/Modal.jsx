import { useEffect } from 'react'

export default function Modal({ open, title, onClose, children, wide = false }) {
  useEffect(() => {
    if (!open) return undefined
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = overflow
    }
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    function onKeyDown(event) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <div
      dir="rtl"
      className="animate-backdrop fixed inset-0 z-[80] flex items-end justify-center bg-black/45 sm:items-center sm:p-4"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`animate-sheet pb-safe max-h-[90dvh] w-full overflow-y-auto overscroll-contain rounded-t-2xl bg-white shadow-xl sm:rounded-2xl ${
          wide ? 'sm:max-w-2xl' : 'sm:max-w-md'
        }`}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-white/95 px-4 pb-2 pt-2 backdrop-blur">
          <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-stone-300 sm:hidden" />
        </div>
        <div className="px-4 pb-5">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-stone-900">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl text-stone-500 hover:bg-stone-100 active:bg-stone-200"
            >
              ×
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
