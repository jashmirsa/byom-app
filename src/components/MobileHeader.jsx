import { Shield } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAccount } from '../context/AccountContext'
import { useAdmin } from '../context/AdminContext'
import { useAuth } from '../context/AuthContext'
import { useAdminProfile } from '../context/AdminProfileContext'
import { WORKSPACES } from '../data/navigation'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import BrandLogo from './BrandLogo'
import ProfileMenu from './ProfileMenu'
import { builderLink } from '../lib/profileBuilder'

export default function MobileHeader({ isAdmin, isAdminWorkspace, switchLabel, onSwitch, onSignOut }) {
  const { accountType, brandKit } = useAccount()
  const { adminCard } = useAdmin()
  const { profile } = useAdminProfile()
  const { activeWorkspace } = useAuth()
  const adminMode = isAdminWorkspace ?? activeWorkspace === WORKSPACES.ADMIN
  const avatarSrc = adminMode ? (profile.avatarUrl || adminCard.profilePicture) : brandKit.profilePicture
  const activeName = adminMode ? profile.displayName : brandKit.displayName
  const avatarInitial = activeName.charAt(0)

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-white/10 bg-black/80 px-4 backdrop-blur-xl md:hidden">
      <Link to="/overview/home" aria-label="B.Y.O.M home" className="flex min-w-0 items-center">
        <BrandLogo height={28} />
      </Link>

      <div className="ml-auto flex items-center gap-2">
        {adminMode ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-white">
            <Shield className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            ADMIN
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.04] px-3 py-1.5 text-[11px] font-medium tracking-wide text-zinc-300">
            Type: <span className="text-white">{ACCOUNT_TYPE_LABELS[accountType]}</span>
          </span>
        )}

        <ProfileMenu
          placement="down"
          align="right"
          triggerLabel="Open profile menu"
          triggerClassName="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] transition hover:bg-white/10"
          name={activeName}
          handle={adminMode ? profile.username : brandKit.username}
          roleLabel={adminMode ? profile.roleLabel : ACCOUNT_TYPE_LABELS[accountType]}
          isAdmin={isAdmin}
          isAdminWorkspace={adminMode}
          switchLabel={switchLabel}
          onSwitch={onSwitch}
          onSignOut={onSignOut}
          editProfileTo={adminMode ? '/admin/profile' : builderLink('identity')}
          editProfileLabel={adminMode ? 'Admin Profile' : 'Profile & Card Builder'}
          viewProfileTo={adminMode ? `/card/${adminCard.slug}` : '/overview/card-snapshot'}
        >
          {avatarSrc ? (
            <img src={avatarSrc} alt="" className="h-8 w-8 rounded-full object-cover" />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white font-display text-xs font-semibold text-zinc-950"
            >
              {avatarInitial}
            </span>
          )}
        </ProfileMenu>
      </div>
    </header>
  )
}
