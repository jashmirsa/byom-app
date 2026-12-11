import { useRef, useState } from 'react'
import { Download, Image as ImageIcon, FileText, Loader2 } from 'lucide-react'
import HoloRateCard from './HoloRateCard'
import Modal from './Modal'
import { useAdmin } from '../context/AdminContext'
import { useToast } from '../context/ToastContext'
import { ACCOUNT_TYPES } from '../context/AccountContext'
import { BUTTON_GHOST } from '../lib/classes'
import { DEFAULT_CARD_VISIBILITY } from '../lib/brandKit'
import { ACCOUNT_TYPE_LABELS } from '../lib/accountLabels'
import { downloadRateCardPdf } from '../lib/rateCardPdf'
import { exportCardAsImage } from '../lib/exportCardAsImage'
import { slugify } from '../lib/media'

// Public download actions for a card: the holographic rate card (PDF or PNG).
// Visibility follows the owner's card toggles. The owner's media is passed in from useCardMedia.
export default function CardDownloads({ owner, media }) {
  const { settings } = useAdmin()
  const { notify } = useToast()
  const [rateOpen, setRateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const cardRef = useRef(null)
  const { rateCard } = media ?? {}

  if (!media) return null

  const visibility = { ...DEFAULT_CARD_VISIBILITY, ...owner.cardVisibility }
  const pdfEnabled = settings.toggles.pdfExports
  const isDJ = owner.accountType === ACCOUNT_TYPES.DJ
  const role = isDJ ? 'dj' : 'influencer'
  const roleLabel = isDJ ? ACCOUNT_TYPE_LABELS.dj : ACCOUNT_TYPE_LABELS.influencer
  const holder = {
    displayName: owner.brandKit.displayName,
    roleLabel,
    location: owner.brandKit.location,
    verified: Boolean(owner.isVerified),
    bookingEmail: owner.brandKit.bookingEmail,
    logo: owner.brandKit.logo,
  }
  const fileBase = slugify(owner.brandKit.displayName) || 'artist'

  // Nothing is shown publicly until the owner saves at least one titled service.
  const hasRateItems = (rateCard?.services?.[role] ?? []).some((service) => service.title?.trim())
  if (!visibility.rateCardDownload || !hasRateItems) return null

  const runAction = async (action, successMessage) => {
    setBusy(true)
    try {
      await action()
      notify(successMessage)
    } catch {
      notify('Download failed. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const downloadRatePdf = () =>
    runAction(() => downloadRateCardPdf({ card: rateCard, role, holder }), 'Rate card PDF downloaded')

  const downloadRatePng = () =>
    runAction(
      () => exportCardAsImage(cardRef.current, `${fileBase}-rate-card.png`),
      'Rate card PNG downloaded',
    )

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {visibility.rateCardDownload && (
          <button type="button" onClick={() => setRateOpen(true)} className={BUTTON_GHOST}>
            <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Rate Card
          </button>
        )}
      </div>

      {rateOpen && visibility.rateCardDownload && (
        <Modal title="Rate card" onClose={() => setRateOpen(false)}>
          <div className="flex flex-col gap-5">
            <HoloRateCard card={rateCard} role={role} holder={holder} cardRef={cardRef} />
            <div className="flex flex-wrap gap-2">
              {pdfEnabled && (
                <button type="button" onClick={downloadRatePdf} disabled={busy} className={BUTTON_GHOST}>
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                      Rendering...
                    </>
                  ) : (
                    <>
                      <FileText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                      Download PDF
                    </>
                  )}
                </button>
              )}
              <button type="button" onClick={downloadRatePng} disabled={busy} className={BUTTON_GHOST}>
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                    Rendering...
                  </>
                ) : (
                  <>
                    <ImageIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    Download PNG
                  </>
                )}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
