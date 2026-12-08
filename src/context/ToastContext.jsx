import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'

const ToastContext = createContext(null)

const TONE_STYLES = {
  success: { Icon: CheckCircle2, className: 'text-emerald-300' },
  error: { Icon: CircleAlert, className: 'text-rose-300' },
  info: { Icon: Info, className: 'text-accent' },
}

const TOAST_DURATION_MS = 3200

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timerRef = useRef(null)

  const dismiss = useCallback(() => {
    clearTimeout(timerRef.current)
    setToast(null)
  }, [])

  const notify = useCallback((message, tone = 'success') => {
    clearTimeout(timerRef.current)
    setToast({ id: Date.now(), message, tone })
    timerRef.current = setTimeout(() => setToast(null), TOAST_DURATION_MS)
  }, [])

  const value = useMemo(() => ({ notify, dismiss }), [notify, dismiss])
  const toneStyle = toast ? TONE_STYLES[toast.tone] ?? TONE_STYLES.info : null

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            className="pointer-events-auto glass flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-sm text-white shadow-xl"
          >
            <toneStyle.Icon className={`h-4 w-4 shrink-0 ${toneStyle.className}`} strokeWidth={1.75} aria-hidden="true" />
            <span className="min-w-0 flex-1">{toast.message}</span>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss notification"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
