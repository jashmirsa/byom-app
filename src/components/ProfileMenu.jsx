import { useEffect, useRef, useState } from 'react'
import { ArrowLeftRight, IdCard, LogOut, Settings, Shield, ShieldCheck, UserRound } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import LoginSecurityModal from './LoginSecurityModal'
import { builderLink } from '../lib/profileBuilder'

const MENU_LINK =
  'flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-normal whitespace-nowrap text-zinc-200 transition hover:bg-white/[0.06] hover:text-white'

// Profile trigger with a popover: Edit/View profile, App Settings, and Login & Security.
export default function ProfileMenu({
  children,
  placement = 'up',
  align = 'left',
  triggerLabel = 'Open profile menu',
  triggerClassName = 'flex w-full items-center text-left',
  className = '',
  onNavigate,
  editProfileTo = builderLink('identity'),
  editProfileLabel = 'Edit Profile',
  viewProfileTo = '/overview/card-snapshot',
  name = '',
  handle = '',
  roleLabel = '',
  isAdmin = false,
  isAdminWorkspace = false,
  switchLabel = 'Switch workspace',
  onSwitch,
  onSignOut,
}) {
  const [openPath, setOpenPath] = useState(null)
  const [securityOpen, setSecurityOpen] = useState(false)
  const rootRef = useRef(null)
  const { pathname } = useLocation()
  const open = openPath === pathname

  useEffect(() => {
    if (!open) return undefined
    const handlePointer = (event) => {
      if (!rootRef.current?.contains(event.target)) setOpenPath(null)
    }
    const handleKey = (event) => {
      if (event.key === 'Escape') setOpenPath(null)
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  const close = () => {
    setOpenPath(null)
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
          onClick={() => setOpenPath((current) => (current === pathname ? null : pathname))}
          className={triggerClassName}
        >
          {children}
        </button>

        {open && (
          <div
            role="menu"
            className={`absolute z-50 max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-2xl border border-white/15 bg-[#0e0e11]/95 p-2.5 shadow-2xl shadow-black/80 backdrop-blur-2xl ${
              placement === 'up' ? 'bottom-full mb-2' : 'top-full mt-2'
            } ${align === 'right' ? 'right-0' : 'left-0'}`}
          >
            <div className="mb-1.5 border-b border-white/10 px-2.5 py-2.5">
              <p className="truncate font-display text-xs font-semibold tracking-wider text-white">{name}</p>
              {handle && <p className="mt-1 truncate text-[11px] text-zinc-400">@{handle.replace(/^@/, '')}</p>}
              <span className="mt-2 inline-flex max-w-full items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-zinc-300">
                {isAdminWorkspace && <Shield className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />}
                <span className="truncate">{roleLabel}</span>
              </span>
            </div>
            <Link role="menuitem" to={editProfileTo} onClick={close} className={MENU_LINK}>
              <UserRound className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              {editProfileLabel}
            </Link>
            <Link role="menuitem" to={viewProfileTo} onClick={close} className={MENU_LINK}>
              <IdCard className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              View Profile
            </Link>
            <Link role="menuitem" to="/account/settings" onClick={close} className={MENU_LINK}>
              <Settings className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              App Settings
            </Link>
            <div className="my-1.5 border-t border-white/10" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpenPath(null)
                setSecurityOpen(true)
              }}
              className={MENU_LINK}
            >
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
              Login &amp; Security
            </button>
            {isAdmin && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  close()
                  onSwitch?.()
                }}
                className={MENU_LINK}
              >
                <ArrowLeftRight className="h-3.5 w-3.5 shrink-0 text-zinc-400" strokeWidth={1.75} aria-hidden="true" />
                <span className="whitespace-nowrap">{switchLabel}</span>
              </button>
            )}
            <div className="my-1.5 border-t border-white/10" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close()
                onSignOut?.()
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left text-xs font-normal whitespace-nowrap text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
              Sign Out
            </button>
          </div>
        )}
      </div>

      {securityOpen && <LoginSecurityModal onClose={() => setSecurityOpen(false)} />}
    </>
  )
}
