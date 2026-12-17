import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, Eye, EyeOff, Landmark, ShieldCheck } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import {
  fetchPayoutBalance,
  fetchPayoutProfile,
  fetchPayoutRequests,
  fetchPromoterPayouts,
  markPromoterPaid,
  savePayoutProfile,
} from '../../lib/ticketbro/data'
import { maskAccountNumber } from '../../lib/ticketbro/banks'
import { formatCents } from '../../lib/ticketbro/money'
import { BTN_SECONDARY, EmptyState, ErrorNote, PANEL, PageTitle, StatusPill, Toggle } from './components/TicketBroUi'
import { BankDetailsModal, FastPayoutModal } from './components/PayoutModals'

const TABS = [
  { id: 'organizer', label: 'Organizer Payouts' },
  { id: 'promoter', label: 'Promoter Payouts' },
]

const STATUS_TONE = { paid: 'live', processing: 'warn', pending: 'neutral', failed: 'muted' }

const dateLabel = (value) => (value ? new Date(value).toLocaleDateString('en-ZA', { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

// Spreadsheet-safe CSV cell: quotes the value and neutralises leading formula characters.
function csvCell(value) {
  let text = String(value ?? '')
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

function downloadCsv(filename, rows) {
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function BankStatus({ profile }) {
  if (!profile?.accountNumber) return <StatusPill tone="muted">Not set</StatusPill>
  if (profile.verificationStatus === 'approved') return <StatusPill tone="live">Approved</StatusPill>
  if (profile.verificationStatus === 'pending') return <StatusPill tone="warn">Pending verification</StatusPill>
  return <StatusPill tone="neutral">Unverified</StatusPill>
}

function KpiCard({ label, value, sub }) {
  return (
    <div className={`${PANEL} flex min-w-0 flex-col gap-2 p-5`}>
      <p className="text-xs font-medium text-[#8A8F98]">{label}</p>
      <p className="truncate text-2xl font-semibold text-white tabular-nums">{value}</p>
      {sub && <p className="text-xs text-[#8A8F98]">{sub}</p>}
    </div>
  )
}

export default function PayoutsPage({ event, ctaSignal, onPrimaryActionReady }) {
  const { currentUser } = useAuth()
  const userId = currentUser?.id
  const [profile, setProfile] = useState(null)
  const [balance, setBalance] = useState(null)
  const [requests, setRequests] = useState([])
  const [promoters, setPromoters] = useState([])
  const [tab, setTab] = useState('organizer')
  const [showAccount, setShowAccount] = useState(false)
  const [bankOpen, setBankOpen] = useState(false)
  const [fastOpen, setFastOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState(null)
  const seenSignal = useRef(ctaSignal)

  const refresh = useCallback(async () => {
    if (!event?.id || !userId) return
    try {
      const [nextProfile, nextBalance, nextRequests, nextPromoters] = await Promise.all([
        fetchPayoutProfile(userId),
        fetchPayoutBalance(event.id),
        fetchPayoutRequests(event.id),
        fetchPromoterPayouts(event.id),
      ])
      setProfile(nextProfile)
      setBalance(nextBalance)
      setRequests(nextRequests)
      setPromoters(nextPromoters)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [event?.id, userId])

  useEffect(() => {
    refresh()
  }, [refresh])

  const bankComplete = Boolean(profile?.accountNumber && profile?.bankName)
  const canRequest = bankComplete && (balance?.availableCents ?? 0) > 0

  // Report readiness to the workspace header so the CTA can be disabled without a second source of truth.
  useEffect(() => {
    onPrimaryActionReady?.(canRequest)
  }, [canRequest, onPrimaryActionReady])

  useEffect(() => () => onPrimaryActionReady?.(false), [onPrimaryActionReady])

  useEffect(() => {
    if (ctaSignal !== seenSignal.current) {
      seenSignal.current = ctaSignal
      if (canRequest) setFastOpen(true)
    }
  }, [ctaSignal, canRequest])

  const owedRows = useMemo(() => promoters.filter((row) => row.owedCents > 0), [promoters])

  const togglePassFee = async (checked) => {
    setError('')
    try {
      const saved = await savePayoutProfile(userId, { passGatewayFeeToBuyer: checked })
      setProfile(saved)
    } catch (err) {
      setError(err.message)
    }
  }

  const markPaid = async (row) => {
    if (!window.confirm(`Mark ${formatCents(row.owedCents)} as paid to ${row.promoterName}? Only do this after the EFT has left your account.`)) return
    setBusyId(row.affiliateId)
    setError('')
    try {
      await markPromoterPaid(row.affiliateId)
      setNotice(`Recorded payment to ${row.promoterName}.`)
      await refresh()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const exportEft = () => {
    const header = ['Beneficiary', 'Bank', 'Account number', 'Branch code', 'Amount (ZAR)', 'Reference']
    const rows = owedRows.map((row) => [
      row.promoterName,
      row.bankName,
      row.accountNumber,
      row.branchCode,
      (row.owedCents / 100).toFixed(2),
      `TicketBro ${event.slug ?? ''}`.trim(),
    ])
    downloadCsv(`${event.slug || 'event'}-promoter-eft.csv`, [header, ...rows])
  }

  if (!event) return null

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="Payouts & Banking"
        title={event.title || 'Payouts'}
        description="Track what you have earned, what promoters are owed, and where the money goes."
        actions={
          <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            0% TicketBro Fee • Keep 100% of Ticket Sales
          </span>
        }
      />

      <ErrorNote>{error}</ErrorNote>
      {notice && <p className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-sm text-zinc-200">{notice}</p>}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Available to payout" value={formatCents(balance?.availableCents ?? 0)} sub={`Gross sales ${formatCents(balance?.grossCents ?? 0)}`} />
        <KpiCard label="Total paid out" value={formatCents(balance?.totalPaidOutCents ?? 0)} sub={`${formatCents(balance?.pendingPayoutCents ?? 0)} pending`} />
        <KpiCard label="TicketBro fees paid" value={formatCents(balance?.ticketbroFeeCents ?? 0)} sub="Platform fee is always R 0.00" />
        <KpiCard label="Promoter commissions owed" value={formatCents(balance?.promoterCommissionsOwedCents ?? 0)} sub={`${owedRows.length} promoter${owedRows.length === 1 ? '' : 's'} awaiting payment`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={`${PANEL} flex flex-col gap-4 p-5`} aria-label="Bank account">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] text-zinc-300">
                <Landmark className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-medium text-white">{profile?.bankName || 'No bank account'}</p>
                <p className="text-xs text-[#8A8F98]">{profile?.accountHolderName || 'Add your bank details to request payouts'}</p>
              </div>
            </div>
            <BankStatus profile={profile} />
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-black/30 px-4 py-3">
            <span className="font-mono text-sm text-zinc-200 tabular-nums">
              {profile?.accountNumber ? (showAccount ? profile.accountNumber : maskAccountNumber(profile.accountNumber)) : '—'}
            </span>
            {profile?.accountNumber && (
              <button type="button" onClick={() => setShowAccount((value) => !value)} aria-label={showAccount ? 'Hide account number' : 'Reveal account number'} className="text-zinc-400 hover:text-white">
                {showAccount ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setBankOpen(true)} className={BTN_SECONDARY}>
              {profile?.accountNumber ? 'Update bank details' : 'Add bank details'}
            </button>
          </div>

          <div className="border-t border-white/[0.06] pt-4">
            <Toggle
              checked={profile?.passGatewayFeeToBuyer ?? true}
              onChange={togglePassFee}
              label="Pass payment processing fee to ticket buyer"
              description="Adds 2.9% + R 1.00 to each order, shown as a separate line at checkout. When off, you absorb the fee."
            />
          </div>
        </section>

        <section className={`${PANEL} flex flex-col gap-4 p-5`} aria-label="Fast payout">
          <div>
            <p className="text-sm font-medium text-white">Request a payout</p>
            <p className="mt-1 text-xs text-[#8A8F98]">Available balance is sales minus promoter commissions and payouts already requested.</p>
          </div>
          <p className="text-3xl font-semibold text-white tabular-nums">{formatCents(balance?.availableCents ?? 0)}</p>
          <p className="text-xs text-zinc-400">Estimate: Instant EFT / Paystack T+2 settlement.</p>
          <div>
            <button type="button" onClick={() => setFastOpen(true)} disabled={!canRequest} className={BTN_SECONDARY}>
              Request fast payout
            </button>
            {!bankComplete && <p className="mt-2 text-xs text-amber-200">Add bank details first.</p>}
          </div>
        </section>
      </div>

      <div className="space-y-4">
        <div role="tablist" aria-label="Payout views" className="inline-flex rounded-xl border border-white/[0.08] bg-white/[0.02] p-1">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3.5 py-2 text-sm transition ${tab === item.id ? 'bg-white/[0.08] text-white' : 'text-zinc-400 hover:text-zinc-200'}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab === 'organizer' && (
          requests.length === 0 ? (
            <EmptyState title="No payout requests yet" description="Requests you make for this event appear here with their status." />
          ) : (
            <div className={`${PANEL} overflow-x-auto`}>
              <table className="w-full min-w-[640px] text-sm">
                <thead className="text-left text-xs text-[#8A8F98]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Requested</th>
                    <th className="px-4 py-3 font-medium">Reference</th>
                    <th className="px-4 py-3 text-right font-medium">Gross</th>
                    <th className="px-4 py-3 text-right font-medium">Commissions</th>
                    <th className="px-4 py-3 text-right font-medium">Net</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td className="px-4 py-3 text-zinc-300">{dateLabel(request.requestedAt)}</td>
                      <td className="px-4 py-3 font-mono text-xs text-zinc-400">{request.reference || '—'}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCents(request.grossCents)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatCents(request.promoterCommissionCents)}</td>
                      <td className="px-4 py-3 text-right font-medium text-white tabular-nums">{formatCents(request.netPayoutCents)}</td>
                      <td className="px-4 py-3"><StatusPill tone={STATUS_TONE[request.status] ?? 'neutral'}>{request.status}</StatusPill></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === 'promoter' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#8A8F98]">Commissions are calculated from paid orders. Mark a promoter paid after the EFT leaves your account.</p>
              <button type="button" onClick={exportEft} disabled={owedRows.length === 0} className={`${BTN_SECONDARY} gap-2`}>
                <Download className="h-4 w-4" aria-hidden="true" /> Export EFT CSV
              </button>
            </div>
            {promoters.length === 0 ? (
              <EmptyState title="No promoter links yet" description="Create promoter links in Affiliate & Promoters to start earning attribution." />
            ) : (
              <div className={`${PANEL} overflow-x-auto`}>
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="text-left text-xs text-[#8A8F98]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Promoter</th>
                      <th className="px-4 py-3 text-right font-medium">Tickets</th>
                      <th className="px-4 py-3 text-right font-medium">Earned</th>
                      <th className="px-4 py-3 text-right font-medium">Paid</th>
                      <th className="px-4 py-3 text-right font-medium">Owed</th>
                      <th className="px-4 py-3 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {promoters.map((row) => (
                      <tr key={row.affiliateId}>
                        <td className="px-4 py-3">
                          <p className="text-white">{row.promoterName}</p>
                          <p className="text-xs text-zinc-500">{row.bankName ? `${row.bankName} • ${maskAccountNumber(row.accountNumber)}` : 'No bank details'}</p>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{row.tickets}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatCents(row.earnedCents)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatCents(row.paidCents)}</td>
                        <td className="px-4 py-3 text-right font-medium text-white tabular-nums">{formatCents(row.owedCents)}</td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => markPaid(row)} disabled={row.owedCents <= 0 || busyId === row.affiliateId} className={`${BTN_SECONDARY} px-3 py-1.5 text-xs`}>
                            {busyId === row.affiliateId ? 'Saving…' : 'Mark as paid'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {bankOpen && (
        <BankDetailsModal
          userId={userId}
          profile={profile}
          onClose={() => setBankOpen(false)}
          onSaved={(saved) => {
            setProfile(saved)
            setNotice('Bank details saved.')
          }}
        />
      )}
      {fastOpen && (
        <FastPayoutModal
          eventId={event.id}
          balance={balance}
          profile={profile}
          onClose={() => setFastOpen(false)}
          onDone={async () => {
            setFastOpen(false)
            setNotice('Payout request recorded.')
            await refresh()
          }}
        />
      )}
    </div>
  )
}
