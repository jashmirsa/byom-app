import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import Modal from '../Modal'
import RiderCard from './RiderCard'
import ScaledPreview from './ScaledPreview'
import { useAccount } from '../../context/AccountContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { useToast } from '../../context/ToastContext'
import { exportRiderPdf, exportRiderPng } from '../../lib/riderExport'
import { fetchRiderById, riderCardProps } from '../../lib/riders'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

// Read-only snapshot of a saved rider, opened from My Gigs without leaving the page.
export default function RiderSnapshotModal({ riderId, onClose }) {
  const { brandKit } = useAccount()
  const { accentColor: appAccent } = useAppConfig()
  const { notify } = useToast()
  const [rider, setRider] = useState(null)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState('')
  const cardRef = useRef(null)

  useEffect(() => {
    let active = true
    fetchRiderById(riderId)
      .then((row) => {
        if (!active) return
        if (row) setRider(row)
        else setError('This rider could not be found.')
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load this rider.')
      })
    return () => {
      active = false
    }
  }, [riderId])

  async function runExport(kind) {
    if (!cardRef.current || !rider) return
    setExporting(kind)
    try {
      if (kind === 'pdf') await exportRiderPdf(cardRef.current, rider.title)
      else await exportRiderPng(cardRef.current, rider.title, 2)
    } catch (err) {
      notify(err.message || 'Export failed', 'error')
    } finally {
      setExporting('')
    }
  }

  const footer = (
    <>
      <button
        type="button"
        onClick={() => runExport('png')}
        disabled={!rider || Boolean(exporting)}
        className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2 whitespace-nowrap disabled:opacity-40`}
      >
        {exporting === 'png' && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />}
        Export PNG
      </button>
      <button
        type="button"
        onClick={() => runExport('pdf')}
        disabled={!rider || Boolean(exporting)}
        className={`${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2 whitespace-nowrap disabled:opacity-40`}
      >
        {exporting === 'pdf' && <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />}
        Export PDF
      </button>
      <Link to={`/rider/build?id=${riderId}`} className={`${BUTTON_PRIMARY} whitespace-nowrap`}>
        Edit Rider
      </Link>
      <button type="button" onClick={onClose} className={`${BUTTON_GHOST} min-h-11 whitespace-nowrap`}>
        Close
      </button>
    </>
  )

  return (
    <Modal title="Rider snapshot" onClose={onClose} widthClass="max-w-3xl" footer={footer}>
      {error && <p className="rounded-2xl border border-white/15 bg-white/5 p-6 text-sm text-zinc-300">{error}</p>}
      {!error && !rider && (
        <div className="flex items-center justify-center gap-2 p-10 text-sm text-zinc-300">
          <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
          Loading rider
        </div>
      )}
      {rider && (
        <ScaledPreview>
          <RiderCard cardRef={cardRef} {...riderCardProps(rider, brandKit, appAccent)} />
        </ScaledPreview>
      )}
    </Modal>
  )
}
