import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Copy, Download, Loader2, Pencil, Plus } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import DeleteButton from '../../components/DeleteButton'
import RiderCard from '../../components/rider/RiderCard'
import { useAuth } from '../../context/AuthContext'
import { useAccount } from '../../context/AccountContext'
import { useAppConfig } from '../../context/AppConfigContext'
import { useToast } from '../../context/ToastContext'
import { formatGigDate } from '../../lib/bookings'
import { RIDER_EXPORT_WIDTH, exportRiderPdf, exportRiderPng } from '../../lib/riderExport'
import {
  deleteRider,
  duplicateRiderDraft,
  fetchRiders,
  normaliseRiderItems,
  resolveAccent,
  resolveRiderPreset,
  resolveRiderStyle,
  saveRider,
} from '../../lib/riders'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'

const LABEL = 'text-[11px] font-semibold tracking-[0.14em] text-zinc-400 uppercase'
const PANEL = 'rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-6'
const CHIP = 'rounded-full border border-white/10 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300'
const ACTION = `${BUTTON_GHOST} inline-flex min-h-11 items-center gap-2 px-3 text-sm disabled:opacity-40`

// Props for RiderCard, built from a saved rider and the user's brand and app accent.
function cardProps(rider, brandKit, appAccent) {
  const style = resolveRiderStyle(rider.styleConfig)
  return {
    rider: {
      ...rider,
      hospitalityItems: normaliseRiderItems(rider.hospitalityItems),
      technicalItems: normaliseRiderItems(rider.technicalItems),
    },
    brand: brandKit,
    logoSrc: style.logoOverride || brandKit.logo || '',
    accent: resolveAccent(style, appAccent),
    preset: resolveRiderPreset(style.preset),
    style,
  }
}

// Fonts and logo images must finish loading before the off-screen card is rasterised.
async function waitForCard(element) {
  await document.fonts?.ready
  await Promise.all(
    [...element.querySelectorAll('img')].map((img) =>
      img.complete
        ? null
        : new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true })
            img.addEventListener('error', resolve, { once: true })
          }),
    ),
  )
  await new Promise((resolve) => requestAnimationFrame(() => resolve()))
}

export default function AllRiders() {
  const { currentUser } = useAuth()
  const { brandKit } = useAccount()
  const { accentColor: appAccent } = useAppConfig()
  const { notify } = useToast()
  const userId = currentUser?.id

  const [riders, setRiders] = useState([])
  const [loading, setLoading] = useState(true)
  // { id, action } for the rider whose action is running.
  const [busy, setBusy] = useState(null)
  // { rider, kind } while an export renders the off-screen card.
  const [exportJob, setExportJob] = useState(null)
  const exportRef = useRef(null)

  useEffect(() => {
    if (!userId) return
    let active = true
    fetchRiders(userId)
      .then((rows) => {
        if (active) setRiders(rows)
      })
      .catch((error) => notify(error.message || 'Could not load riders', 'error'))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [userId, notify])

  useEffect(() => {
    if (!exportJob) return
    const { rider, kind } = exportJob
    ;(async () => {
      try {
        await waitForCard(exportRef.current)
        if (kind === 'pdf') await exportRiderPdf(exportRef.current, rider.title)
        else await exportRiderPng(exportRef.current, rider.title, 2)
        notify('Rider exported')
      } catch {
        notify('Export failed. Try again.', 'error')
      } finally {
        setExportJob(null)
        setBusy(null)
      }
    })()
  }, [exportJob, notify])

  function startExport(rider, kind) {
    setBusy({ id: rider.id, action: kind })
    setExportJob({ rider, kind })
  }

  async function handleDuplicate(rider) {
    if (!userId) return
    setBusy({ id: rider.id, action: 'duplicate' })
    try {
      const copy = await saveRider(userId, duplicateRiderDraft(rider))
      setRiders((list) => [copy, ...list])
      notify('Rider duplicated')
    } catch (error) {
      notify(error.message || 'Could not duplicate rider', 'error')
    } finally {
      setBusy(null)
    }
  }

  async function handleDelete(rider) {
    try {
      await deleteRider(rider.id)
      setRiders((list) => list.filter((item) => item.id !== rider.id))
      notify('Rider deleted')
    } catch (error) {
      notify(error.message || 'Could not delete rider', 'error')
    }
  }

  const isBusy = (rider, action) => busy?.id === rider.id && busy?.action === action
  const anyBusy = busy !== null

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="My Rider"
        title="All riders"
        description="Every rider you have saved, linked to a gig or kept as a master template."
        actions={
          <Link to="/rider/build?new=1" className={`${BUTTON_PRIMARY} inline-flex min-h-11 items-center gap-2`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Rider
          </Link>
        }
      />

      {loading && (
        <div className="flex items-center gap-2 text-sm text-zinc-400">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Loading riders
        </div>
      )}

      {!loading && riders.length === 0 && (
        <section className={`${PANEL} text-center`}>
          <p className="text-base font-semibold text-white">No riders yet</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
            Build a hospitality or technical rider for a gig, or start a master template you can reuse.
          </p>
          <Link to="/rider/build?new=1" className={`${BUTTON_PRIMARY} mt-5 inline-flex min-h-11 items-center gap-2`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Rider
          </Link>
        </section>
      )}

      {riders.length > 0 && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {riders.map((rider) => {
            const snapshot = rider.gigSnapshot || {}
            const linked = Boolean(snapshot.eventName)
            const venue = [snapshot.venue, snapshot.city].filter(Boolean).join(', ')
            return (
              <article key={rider.id} className={`${PANEL} flex min-w-0 flex-col gap-4`}>
                <div className="min-w-0 space-y-2">
                  <h2 className="truncate text-lg font-semibold text-white">{rider.title}</h2>
                  {linked ? (
                    <div className="min-w-0 space-y-0.5">
                      <p className={LABEL}>Linked gig</p>
                      <p className="truncate text-sm font-medium text-zinc-100">{snapshot.eventName}</p>
                      {snapshot.date && <p className="text-sm text-zinc-400">{formatGigDate(snapshot.date)}</p>}
                      {venue && <p className="truncate text-sm text-zinc-400">{venue}</p>}
                    </div>
                  ) : (
                    <span className={CHIP}>Master Template</span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {rider.includeHospitality && <span className={CHIP}>Hospitality</span>}
                  {rider.includeTechnical && <span className={CHIP}>Technical</span>}
                </div>

                <p className="text-xs text-zinc-500">
                  Updated {formatGigDate(rider.updatedAt.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>

                <div className="mt-auto flex flex-wrap gap-2 border-t border-white/10 pt-4">
                  <Link to={`/rider/build?id=${rider.id}`} className={ACTION}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Edit
                  </Link>
                  <button type="button" onClick={() => handleDuplicate(rider)} disabled={anyBusy} className={ACTION}>
                    {isBusy(rider, 'duplicate') ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                    Duplicate
                  </button>
                  <button type="button" onClick={() => startExport(rider, 'png')} disabled={anyBusy} className={ACTION}>
                    {isBusy(rider, 'png') ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                    PNG
                  </button>
                  <button type="button" onClick={() => startExport(rider, 'pdf')} disabled={anyBusy} className={ACTION}>
                    {isBusy(rider, 'pdf') ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                    PDF
                  </button>
                  <DeleteButton label="Delete" onConfirm={() => handleDelete(rider)} />
                </div>
              </article>
            )
          })}
        </div>
      )}

      {exportJob && (
        <div aria-hidden="true" style={{ position: 'fixed', left: -100000, top: 0, width: RIDER_EXPORT_WIDTH }}>
          <RiderCard cardRef={exportRef} {...cardProps(exportJob.rider, brandKit, appAccent)} />
        </div>
      )}
    </div>
  )
}
