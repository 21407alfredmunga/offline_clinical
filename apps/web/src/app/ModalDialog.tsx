import { useEffect, useRef, type ReactNode } from 'react'

// Native modal <dialog>; mounted only while open. Esc and backdrop click both call onClose.
// Focus returns to whatever was focused when it opened (the dialog unmounts without close()).
export function ModalDialog({ label, onClose, className, children }: { label: string; onClose: () => void; className: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const openerRef = useRef<Element | null>(null)
  useEffect(() => {
    const d = ref.current
    // StrictMode re-runs this effect after showModal moved focus inside; keep the first opener.
    if (!openerRef.current && !d?.contains(document.activeElement)) openerRef.current = document.activeElement
    if (d && !d.open) d.showModal()
    return () => {
      const opener = openerRef.current
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }} // the dialog has no padding, so only the backdrop hits it
      className={`bg-card text-foreground backdrop:bg-black/40 ${className}`}
    >
      <div className="p-4">{children}</div>
    </dialog>
  )
}
