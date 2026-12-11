import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Download, FileText, Image as ImageIcon, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ByomTipPill from '../../components/ByomTipPill'
import GlassCard from '../../components/GlassCard'
import HoloRateCard from '../../components/HoloRateCard'
import PageHeader from '../../components/PageHeader'
import TextField from '../../components/TextField'
import { useAccount, ACCOUNT_TYPES } from '../../context/AccountContext'
import { ACCOUNT_TYPE_LABELS } from '../../lib/accountLabels'
import { useAdmin } from '../../context/AdminContext'
import { useMedia } from '../../context/MediaContext'
import { useToast } from '../../context/ToastContext'
import SaveChangesButton from '../../components/SaveChangesButton'
import { useSaveAction } from '../../hooks/useSaveAction'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { getGuideHref } from '../../data/helpGuidesData'
import { slugify } from '../../lib/media'
import { RATE_CARD_CURRENCIES, RATE_CARD_FINISHES, RATE_ROLES } from '../../lib/rateCard'
import { downloadRateCardPdf } from '../../lib/rateCardPdf'
import { downloadElementAsPng } from '../../lib/exportCardPng'

const SMALL_BUTTON =
  'inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs text-zinc-200 transition hover:bg-white/[0.06] disabled:opacity-40'

export default function RateCard() {
  const navigate = useNavigate()
  const { accountType, brandKit, isVerified } = useAccount()
  const { settings } = useAdmin()
  const { rateCard, updateRateCard, updateRateService, addRateService, removeRateService, moveRateService, saveRateCard, rateCardDirty } = useMedia()
  const { notify } = useToast()
  const [busy, setBusy] = useState(false)
  const cardRef = useRef(null)

  const rateSave = useSaveAction(saveRateCard, rateCardDirty)
  const saveButton = <SaveChangesButton status={rateSave.status} dirty={rateCardDirty} onClick={rateSave.run} />

  const isDJ = accountType === ACCOUNT_TYPES.DJ
  const role = isDJ ? RATE_ROLES.DJ : RATE_ROLES.INFLUENCER
  const roleLabel = isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer
  const services = rateCard.services[role]
  const hasServices = services.some((service) => service.title?.trim())
  const holder = {
    displayName: brandKit.displayName,
    roleLabel,
    location: brandKit.location,
    verified: Boolean(isVerified),
    bookingEmail: brandKit.bookingEmail,
    logo: brandKit.logo,
  }
  const fileBase = `${slugify(brandKit.displayName) || 'artist'}-rate-card`

  const runExport = async (action, successMessage) => {
    setBusy(true)
    try {
      await action()
      notify(successMessage)
    } catch {
      notify('Export failed. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const exportPdf = () =>
    runExport(() => downloadRateCardPdf({ card: rateCard, role, holder }), 'Rate card PDF downloaded')
  const exportPng = () =>
    runExport(() => downloadElementAsPng(cardRef.current, `${fileBase}.png`), 'Rate card PNG downloaded')

  return (
    <>
      <ByomTipPill
        guideId="rate-card"
        tip="Keep travel and accommodation on separate lines so your performance fee always reads clean."
        onOpenHelp={(id) => navigate(getGuideHref(id))}
      />
      <PageHeader
        eyebrow="Media"
        title="Rate Card"
        description="Build a holographic rate card for clients. Download it as a PDF or PNG, or share it from your public card."
        actions={saveButton}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <GlassCard>
            <h3 className="mb-4 text-sm font-semibold text-white">Card details</h3>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <TextField
                label="Finish"
                value={rateCard.finish}
                options={RATE_CARD_FINISHES}
                onChange={(event) => updateRateCard({ finish: event.target.value })}
              />
              <TextField
                label="Currency"
                value={rateCard.currency}
                options={RATE_CARD_CURRENCIES}
                onChange={(event) => updateRateCard({ currency: event.target.value })}
              />
              <TextField
                label="Card label"
                value={rateCard.label}
                onChange={(event) => updateRateCard({ label: event.target.value })}
                wide
              />
              <TextField
                label="Valid until"
                type="date"
                value={rateCard.validUntil}
                onChange={(event) => updateRateCard({ validUntil: event.target.value })}
              />
              <TextField
                label="Terms"
                value={rateCard.terms}
                placeholder="e.g. 50% deposit secures the date. Balance due 7 days before the event."
                onChange={(event) => updateRateCard({ terms: event.target.value })}
                rows={3}
                wide
              />
            </div>
          </GlassCard>

          <GlassCard>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-white">{roleLabel} services</h3>
              {services.length > 0 && (
                <button type="button" onClick={() => addRateService(role)} className={SMALL_BUTTON}>
                  <Plus className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  Add service
                </button>
              )}
            </div>

            {services.length === 0 && (
              <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-white/10 px-6 py-10 text-center">
                <p className="text-sm text-zinc-300">No rates yet</p>
                <p className="max-w-sm text-xs text-zinc-500">
                  Add the services you offer and your fees. Nothing is shown on your public card until you save a rate.
                </p>
                <button type="button" onClick={() => addRateService(role)} className={BUTTON_PRIMARY}>
                  <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  Add Service / Rate
                </button>
              </div>
            )}

            <div className="flex flex-col gap-4">
              {services.map((service, index) => (
                <div key={service.id} className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <TextField
                      label="Service"
                      value={service.title}
                      placeholder="e.g. Club / Bar Set (3 hrs)"
                      onChange={(event) => updateRateService(role, service.id, { title: event.target.value })}
                    />
                    <TextField
                      label={`Rate (${rateCard.currency === 'USD' ? 'USD' : 'ZAR'})`}
                      type="number"
                      value={service.rate || ''}
                      placeholder={rateCard.currency === 'USD' ? 'e.g. 250' : 'e.g. R 4 500'}
                      onChange={(event) =>
                        updateRateService(role, service.id, { rate: Math.max(0, Number(event.target.value) || 0) })
                      }
                    />
                    <TextField
                      label="Deliverable"
                      value={service.deliverable}
                      placeholder="e.g. Guest set or residency night"
                      onChange={(event) => updateRateService(role, service.id, { deliverable: event.target.value })}
                      wide
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-label="Move service up"
                      disabled={index === 0}
                      onClick={() => moveRateService(role, service.id, -1)}
                      className={`${SMALL_BUTTON} disabled:opacity-40`}
                    >
                      <ArrowUp className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move service down"
                      disabled={index === services.length - 1}
                      onClick={() => moveRateService(role, service.id, 1)}
                      className={`${SMALL_BUTTON} disabled:opacity-40`}
                    >
                      <ArrowDown className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRateService(role, service.id)}
                      className={SMALL_BUTTON}
                    >
                      <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </GlassCard>
        </div>

        <div className="flex flex-col gap-4 xl:sticky xl:top-6 xl:self-start">
          <h3 className="text-sm font-semibold text-white">Preview</h3>
          <HoloRateCard card={rateCard} role={role} holder={holder} cardRef={cardRef} />
          <div className="flex flex-wrap gap-2">
            {settings.toggles.pdfExports && (
              <button type="button" onClick={exportPdf} disabled={busy || !hasServices} className={BUTTON_PRIMARY}>
                <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                Download PDF
              </button>
            )}
            <button type="button" onClick={exportPng} disabled={busy || !hasServices} className={BUTTON_GHOST}>
              <ImageIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Download PNG
            </button>
            <span className="inline-flex items-center gap-1 self-center text-xs text-zinc-500">
              <Download className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {hasServices ? 'Exports use the current finish and rates' : 'Add at least one service to enable exports'}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex justify-end">{saveButton}</div>
    </>
  )
}
