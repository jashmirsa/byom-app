import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download, Loader2 } from 'lucide-react'
import { buildPassLayouts, exportPassesPdf, normalizePassDesign } from '../../../lib/ticketbro/passRender'
import { fetchPassByToken } from '../../../lib/ticketbro/passes'
import PassCanvas from '../issue/PassCanvas'

const slugify = (text) => (text || 'pass').toLowerCase().replace(/[^a-z0-9]+/g, '-')

export default function PublicPassPage() {
  const { token } = useParams()
  const [state, setState] = useState({ loading: true, pass: null, error: '' })
  const [layout, setLayout] = useState(null)
  const [downloading, setDownloading] = useState(false)

  useEffect(() => {
    let alive = true
    setState({ loading: true, pass: null, error: '' })
    fetchPassByToken(token)
      .then((pass) => {
        if (alive) setState({ loading: false, pass, error: '' })
      })
      .catch((err) => {
        if (alive) setState({ loading: false, pass: null, error: err.message })
      })
    return () => {
      alive = false
    }
  }, [token])

  const pass = state.pass
  const isVoid = pass?.status === 'void'

  useEffect(() => {
    if (!pass || isVoid) return undefined
    let alive = true
    buildPassLayouts({
      event: pass.event,
      design: normalizePassDesign(pass.design ?? pass.event?.ticketDesign),
      passLabel: pass.passLabel || 'Pass',
      passTotal: pass.passTotal || 1,
      tickets: [{ holderName: pass.holderName, passNumber: pass.passNumber, shortCode: pass.shortCode, qrToken: pass.qrToken }],
    })
      .then(([built]) => {
        if (alive) setLayout(built)
      })
      .catch(() => {
        if (alive) setLayout(null)
      })
    return () => {
      alive = false
    }
  }, [pass, isVoid])

  async function handleDownload() {
    if (!layout) return
    setDownloading(true)
    try {
      await exportPassesPdf({ layouts: [layout], sheet: 'card', fileName: `${slugify(pass.event?.title)}-${pass.shortCode}.pdf` })
    } finally {
      setDownloading(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0B0B0E] px-4 py-10 text-white">
      {state.loading ? (
        <Loader2 className="h-6 w-6 animate-spin text-[#8A8F98]" />
      ) : state.error ? (
        <div className="max-w-sm rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] p-6 text-center">
          <p className="text-sm font-medium text-white">This pass could not be loaded.</p>
          <p className="mt-2 text-xs text-[#8A8F98]">{state.error}</p>
        </div>
      ) : !pass ? (
        <div className="max-w-sm rounded-2xl border border-white/[0.08] bg-white/[0.03] p-6 text-center backdrop-blur-xl">
          <p className="text-sm font-medium text-white">Pass not found</p>
          <p className="mt-2 text-xs text-[#8A8F98]">Check the link and try again.</p>
        </div>
      ) : isVoid ? (
        <div className="max-w-sm rounded-2xl border border-rose-400/20 bg-rose-500/[0.06] p-6 text-center">
          <p className="text-sm font-medium text-white">This pass has been revoked</p>
          <p className="mt-2 text-xs text-[#8A8F98]">Contact the event organiser for a new pass.</p>
        </div>
      ) : (
        <div className="flex w-full max-w-[360px] flex-col items-center gap-5">
          <div className="w-full">
            <PassCanvas layout={layout} />
          </div>
          <button
            type="button"
            onClick={handleDownload}
            disabled={!layout || downloading}
            className="inline-flex items-center gap-2 rounded-lg border border-white/[0.12] bg-white/[0.06] px-4 py-2 text-sm text-white transition hover:bg-white/[0.1] disabled:opacity-40"
          >
            {downloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            Download PDF
          </button>
        </div>
      )}
    </main>
  )
}
