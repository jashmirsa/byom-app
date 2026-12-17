import { useCallback, useEffect, useState } from 'react'
import { Ban, ChevronDown, ChevronUp, Copy, Download, Eye, Loader2 } from 'lucide-react'
import Modal from '../../../components/Modal'
import { buildPassLayouts, exportPassesPdf } from '../../../lib/ticketbro/passRender'
import { fetchIssuances, revokeIssuance, revokePass } from '../../../lib/ticketbro/passes'
import { BTN_SECONDARY, EmptyState, ErrorNote, PANEL, StatusPill } from '../components/TicketBroUi'
import PassCanvas from './PassCanvas'

const MODE_LABELS = {
  single_guest: 'Single guest',
  guest_batch: 'Guest batch',
  anonymous_batch: 'Anonymous batch',
}

const passUrl = (token) => `${window.location.origin}/t/${token}`

// Each batch keeps the design it was issued with. Older batches fall back to the event default.
const designFor = (issuance, event) =>
  Object.keys(issuance.designSnapshot ?? {}).length ? issuance.designSnapshot : event.ticketDesign ?? {}

const slugify = (text) => (text || 'ticketbro').toLowerCase().replace(/[^a-z0-9]+/g, '-')

const formatDate = (value) =>
  value ? new Date(value).toLocaleString('en-ZA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

function ticketTone(status) {
  if (status === 'valid') return 'live'
  if (status === 'void') return 'muted'
  return 'neutral'
}

export default function IssuanceHistory({ event, sheet, refreshKey, onChanged }) {
  const [issuances, setIssuances] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [expanded, setExpanded] = useState(() => new Set())
  const [preview, setPreview] = useState(null)
  const [previewLayout, setPreviewLayout] = useState(null)
  const [copied, setCopied] = useState('')

  const load = useCallback(async () => {
    try {
      setError('')
      setIssuances(await fetchIssuances(event.id))
    } catch (err) {
      setError(err.message)
    }
  }, [event.id])

  useEffect(() => {
    load()
  }, [load, refreshKey])

  useEffect(() => {
    if (!preview) return undefined
    const ticket = preview.issuance.tickets[preview.index]
    if (!ticket) return undefined
    let alive = true
    buildPassLayouts({
      event,
      design: designFor(preview.issuance, event),
      passLabel: preview.issuance.passLabel || 'Pass',
      passTotal: preview.issuance.quantity,
      tickets: [ticket],
    })
      .then(([layout]) => {
        if (alive) setPreviewLayout(layout)
      })
      .catch((err) => {
        if (alive) setError(err.message)
      })
    return () => {
      alive = false
    }
  }, [preview, event])

  const copyLink = async (token) => {
    await navigator.clipboard.writeText(passUrl(token))
    setCopied(token)
    setTimeout(() => setCopied(''), 1500)
  }

  const downloadPdf = async (issuance) => {
    const tickets = issuance.tickets.filter((ticket) => ticket.status !== 'void')
    if (!tickets.length) return
    setBusy(`pdf-${issuance.id}`)
    setError('')
    try {
      const layouts = await buildPassLayouts({
        event,
        design: designFor(issuance, event),
        passLabel: issuance.passLabel || 'Pass',
        passTotal: issuance.quantity,
        tickets,
      })
      await exportPassesPdf({
        layouts,
        sheet,
        fileName: `${slugify(event.title)}-passes-${issuance.id.slice(0, 8)}.pdf`,
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const runAction = async (key, action, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(key)
    setError('')
    try {
      await action()
      await load()
      onChanged?.()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy('')
    }
  }

  const toggleExpanded = (id) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <section className={`${PANEL} p-5 sm:p-6`}>
      <div className="mb-4">
        <h2 className="text-base font-semibold text-white">Issuance history</h2>
        <p className="mt-1 text-xs text-[#8A8F98]">Every comp batch for this event. Revoke voids passes that have not been scanned.</p>
      </div>

      {error ? <ErrorNote>{error}</ErrorNote> : null}

      {issuances === null ? (
        <p className="py-8 text-center text-xs text-[#8A8F98]">Loading issuances...</p>
      ) : issuances.length === 0 ? (
        <EmptyState title="No comp passes issued yet" description="Issued batches will appear here with preview, PDF and revoke actions." />
      ) : (
        <ul className="space-y-3">
          {issuances.map((issuance) => {
            const revoked = issuance.status === 'revoked'
            const isOpen = expanded.has(issuance.id)
            const voidCount = issuance.tickets.filter((ticket) => ticket.status === 'void').length
            return (
              <li key={issuance.id} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-white">{issuance.batchLabel || issuance.passLabel || 'Untitled batch'}</span>
                      <StatusPill tone={revoked ? 'muted' : 'live'}>{revoked ? 'Revoked' : 'Active'}</StatusPill>
                    </div>
                    <p className="mt-1 text-xs text-[#8A8F98]">
                      {MODE_LABELS[issuance.mode] ?? issuance.mode} | {issuance.passLabel || 'Pass'} | {issuance.quantity} pass
                      {issuance.quantity === 1 ? '' : 'es'}
                      {voidCount ? ` | ${voidCount} void` : ''} | {formatDate(issuance.createdAt)}
                    </p>
                    {issuance.customNote ? <p className="mt-1 text-xs text-[#8A8F98]">Note: {issuance.customNote}</p> : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      disabled={!issuance.tickets.length}
                      onClick={() => setPreview({ issuance, index: 0 })}
                    >
                      <Eye className="h-3.5 w-3.5" /> Preview
                    </button>
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      disabled={busy === `pdf-${issuance.id}` || !issuance.tickets.some((ticket) => ticket.status !== 'void')}
                      onClick={() => downloadPdf(issuance)}
                    >
                      {busy === `pdf-${issuance.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                      PDF
                    </button>
                    <button
                      type="button"
                      className={BTN_SECONDARY}
                      onClick={() => toggleExpanded(issuance.id)}
                    >
                      {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      Passes
                    </button>
                    {!revoked ? (
                      <button
                        type="button"
                        className={`${BTN_SECONDARY} hover:text-rose-300`}
                        disabled={busy === `revoke-${issuance.id}`}
                        onClick={() =>
                          runAction(
                            `revoke-${issuance.id}`,
                            () => revokeIssuance(issuance.id),
                            'Revoke this batch? Unscanned passes will be voided. Passes already scanned stay valid.',
                          )
                        }
                      >
                        <Ban className="h-3.5 w-3.5" /> Revoke
                      </button>
                    ) : null}
                  </div>
                </div>

                {isOpen ? (
                  <ul className="mt-4 divide-y divide-white/[0.06] border-t border-white/[0.06]">
                    {issuance.tickets.map((ticket) => (
                      <li key={ticket.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="w-10 text-xs tabular-nums text-[#8A8F98]">#{String(ticket.passNumber ?? 0).padStart(2, '0')}</span>
                          <span className="truncate text-sm text-white">{ticket.holderName || 'Anonymous'}</span>
                          <span className="text-xs text-[#8A8F98]">{ticket.shortCode}</span>
                          <StatusPill tone={ticketTone(ticket.status)}>{ticket.checkedInAt ? 'Scanned' : ticket.status}</StatusPill>
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="button" className={BTN_SECONDARY} onClick={() => copyLink(ticket.qrToken)}>
                            <Copy className="h-3.5 w-3.5" /> {copied === ticket.qrToken ? 'Copied' : 'Link'}
                          </button>
                          {ticket.status === 'valid' && !ticket.checkedInAt ? (
                            <button
                              type="button"
                              className={`${BTN_SECONDARY} hover:text-rose-300`}
                              disabled={busy === `pass-${ticket.id}`}
                              onClick={() =>
                                runAction(`pass-${ticket.id}`, () => revokePass(ticket.id), 'Revoke this pass?')
                              }
                            >
                              <Ban className="h-3.5 w-3.5" /> Revoke
                            </button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            )
          })}
        </ul>
      )}

      {preview ? (
        <Modal
          title={`Pass ${preview.index + 1} of ${preview.issuance.tickets.length}`}
          onClose={() => {
            setPreview(null)
            setPreviewLayout(null)
          }}
          widthClass="max-w-sm"
          footer={
            <div className="flex w-full items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={BTN_SECONDARY}
                  disabled={preview.index === 0}
                  onClick={() => setPreview((p) => ({ ...p, index: p.index - 1 }))}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className={BTN_SECONDARY}
                  disabled={preview.index >= preview.issuance.tickets.length - 1}
                  onClick={() => setPreview((p) => ({ ...p, index: p.index + 1 }))}
                >
                  Next
                </button>
              </div>
              <button
                type="button"
                className={BTN_SECONDARY}
                onClick={() => copyLink(preview.issuance.tickets[preview.index]?.qrToken)}
              >
                <Copy className="h-3.5 w-3.5" /> Copy link
              </button>
            </div>
          }
        >
          <PassCanvas layout={previewLayout} />
        </Modal>
      ) : null}
    </section>
  )
}
