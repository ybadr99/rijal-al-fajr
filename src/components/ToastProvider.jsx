import { useCallback, useEffect, useRef, useState } from 'react'
import { ToastContext } from '../lib/toast'

const STYLES = {
  success: 'bg-green-700 text-white',
  error: 'bg-red-600 text-white',
  info: 'bg-stone-800 text-white',
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  const dismiss = useCallback(() => {
    clearTimeout(timer.current)
    setToast(null)
  }, [])

  const showToast = useCallback((message, options = {}) => {
    clearTimeout(timer.current)
    setToast({
      id: Date.now(),
      message,
      type: options.type ?? 'success',
      retry: options.retry,
    })
    timer.current = setTimeout(() => setToast(null), options.duration ?? 2000)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={{ showToast, dismiss }}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+116px)] z-[70] flex justify-center px-3">
        {toast && (
          <div
            key={toast.id}
            role="status"
            aria-live="polite"
            className={`animate-toast pointer-events-auto flex w-full max-w-[520px] items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold shadow-lg ${STYLES[toast.type]}`}
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            {toast.retry && (
              <button
                type="button"
                onClick={() => {
                  const retry = toast.retry
                  dismiss()
                  retry()
                }}
                className="shrink-0 rounded-lg bg-white/20 px-2.5 py-1 text-xs font-bold"
              >
                إعادة المحاولة
              </button>
            )}
            <button
              type="button"
              aria-label="إغلاق"
              onClick={dismiss}
              className="-my-1 shrink-0 px-1 text-xl leading-none"
            >
              ×
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
