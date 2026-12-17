import { createContext, useContext, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, LayoutDashboard } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { ADMIN_DEFAULT_PATH, DEFAULT_PATH } from '../data/navigation'
import { isDesktopApp } from '../utils/platform'

const BackButtonSlotContext = createContext({ slot: null, setSlot: () => {} })

const PILL_CLASS =
  'inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/65 px-3 py-1.5 text-xs font-medium text-white/85 shadow-lg backdrop-blur-xl transition hover:bg-black/85 hover:text-white'

export function BackButtonSlotProvider({ children }) {
  const [slot, setSlot] = useState(null)
  return <BackButtonSlotContext.Provider value={{ slot, setSlot }}>{children}</BackButtonSlotContext.Provider>
}

export function GlobalBackButtonSlot({ className = '' }) {
  const { setSlot } = useContext(BackButtonSlotContext)
  return <div ref={setSlot} className={className} />
}

export default function GlobalBackButton() {
  const { slot } = useContext(BackButtonSlotContext)
  const { currentUser, isAdmin } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  // Public event pages render their own preview bar with navigation.
  if (pathname === '/' || pathname.startsWith('/e/')) return null

  const homePath = currentUser ? (isAdmin ? ADMIN_DEFAULT_PATH : DEFAULT_PATH) : '/'
  const inShell = Boolean(slot)

  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate(homePath)
  }

  const content = (
    <div className={`flex items-center gap-2 ${inShell ? 'mb-4' : ''}`}>
      <button type="button" onClick={handleBack} className={PILL_CLASS}>
        <ArrowLeft size={13} />
        Back
      </button>
      {!inShell && currentUser && (
        <button type="button" onClick={() => navigate(homePath)} className={PILL_CLASS}>
          <LayoutDashboard size={13} />
          Dashboard
        </button>
      )}
    </div>
  )

  if (inShell) return createPortal(content, slot)

  return <div className={`fixed left-3 z-50 ${isDesktopApp ? 'top-11' : 'top-3'}`}>{content}</div>
}
