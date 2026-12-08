import { createContext, useCallback, useContext, useRef, useState } from 'react'

// Little message bar at the bottom ("Item deleted · Undo").
const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const timer = useRef(null)

  const show = useCallback((message, action = null, ms = 4000) => {
    clearTimeout(timer.current)
    setToast({ message, action })
    timer.current = setTimeout(() => setToast(null), ms)
  }, [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-28 z-50 flex justify-center px-5" role="status" aria-live="polite">
          <div className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl bg-ink px-5 py-3 text-white shadow-lg animate-[slideup_.2s_ease-out]">
            <span className="font-semibold">{toast.message}</span>
            {toast.action && (
              <button
                className="min-h-11 px-2 font-extrabold text-gold"
                onClick={() => {
                  toast.action.onClick()
                  setToast(null)
                }}
              >
                {toast.action.label}
              </button>
            )}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
