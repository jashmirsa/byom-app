import { useEffect, useRef, useState } from 'react'
import { IdCard, Settings, ShieldCheck, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import LoginSecurityModal from './LoginSecurityModal'

const MENU_LINK =
  'flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm text-zinc-200 transition hover:bg-white/[0.06] hover:text-white'

// Profile trigger with a popover: Edit/View profile, App Settings, and Login & Security.
export default function ProfileMenu({
  children,
  placement = 'up',
  align = 'left',
  triggerLabel = 'Open profile menu',
  triggerClassName = 'flex w-full items-center text-left',
  className = '',
  onNavigate,
  editProfileTo = '/account/my-card',
  editProfileLabel = 'Edit Profile',
  viewProfileTo = '/account/my-card',
}) {
  const [open, setOpen] = useState(false)
  const [securityOpen, setSecurityOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handlePointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpen(false)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const close = () => {
    setOpen(false)
    onNavigate?.()
  }

  return (
    <>
      <div ref={rootRef} className={`relative ${className}`}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={triggerLabel}
          onClick={() => setOpen((current) => !current)}
          className={triggerClassName}
        >
          {children}
        </button>

        {open && (
          <div
            role="menu"
            className={`absolute z-50 w-60 rounded-2xl border border-white/10 bg-midnight-950/95 p-2 shadow-2xl backdrop-blur-xl ${
              placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
            } ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            <Link role="menuitem" to={editProfileTo} onClick={close} className={MENU_LINK}>
              <UserRound className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
              {editProfileLabel}
            </Link>
            <Link role="menuitem" to={viewProfileTo} onClick={close} className={MENU_LINK}>
              <IdCard className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
              View Profile
            </Link>
            <Link role="menuitem" to="/account/settings" onClick={close} className={MENU_LINK}>
              <Settings className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
              App Settings
            </Link>
            <div className="my-1 border-t border-white/10" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false)
                setSecurityOpen(true)
              }}
              className={MENU_LINK}
            >
              <ShieldCheck className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} aria-hidden="true" />
              Login &amp; Security
            </button>
          </div>
        )}
      </div>

      {securityOpen && <LoginSecurityModal onClose={() => setSecurityOpen(false)} />}
    </>
  )
}
