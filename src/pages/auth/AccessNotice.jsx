import { useAdmin } from '../../context/AdminContext'
import { STATUSES } from '../../lib/auth'
import { BUTTON_GHOST } from '../../lib/classes'
import AuthLayout from './AuthLayout'

export default function AccessNotice({ user, onSignOut }) {
  const { settings } = useAdmin()
  const suspended = user.status === STATUSES.SUSPENDED

  return (
    <AuthLayout
      title={suspended ? 'Account suspended' : 'Awaiting approval'}
      subtitle={
        suspended
          ? `This account has been suspended. Contact ${settings.supportEmail} for help.`
          : `Thanks for joining, ${user.brandKit?.displayName || 'there'}. Pianoland is reviewing your account. You will get access once it is approved.`
      }
      footer={<p>Support: {settings.supportEmail}</p>}
    >
      <div className="flex justify-center">
        <button type="button" onClick={onSignOut} className={BUTTON_GHOST}>
          Sign out
        </button>
      </div>
    </AuthLayout>
  )
}
