import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import Modal from './Modal'
import { useToast } from '../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../lib/classes'
import { submitEftRequest, uploadPaymentProof } from '../lib/plugins'

const BYO_DJ_INSIGNIA = '/plugins/byo-dj/byo-dj-insignia.png'
const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'
const LABEL_CLASS = 'mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase'
const PROOF_ACCEPT = 'image/png,image/jpeg,image/webp,application/pdf'

function formatPrice(listing, currency) {
  if (currency === 'USD') return `$${Number(listing.price_usd ?? 0).toFixed(2)} USD`
  return `R${Number(listing.price_zar ?? 0).toFixed(2)} ZAR`
}

// Suggests a reference like BYODJ-4829; the buyer can edit it before submitting.
function suggestReference(prefix) {
  const digits = Math.floor(1000 + Math.random() * 9000)
  return `${(prefix || 'BYOM').toUpperCase()}-${digits}`
}

// Guest-friendly EFT checkout. Signing in is not required; an admin confirms the payment and issues the serial key.
export default function PluginEftModal({ listing, settings, currentEmail = '', onClose }) {
  const { notify } = useToast()
  const [form, setForm] = useState(() => ({
    name: '',
    email: currentEmail,
    reference: suggestReference(settings?.reference_prefix),
    currency: listing.price_zar != null ? 'ZAR' : 'USD',
  }))
  const [proof, setProof] = useState(null)
  const [eftResult, setEftResult] = useState(null)
  const [busy, setBusy] = useState(false)

  const updateField = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.reference.trim()) {
      notify('Enter your name, email and payment reference.', 'error')
      return
    }
    setBusy(true)
    try {
      const proofPath = proof ? await uploadPaymentProof(proof) : null
      const request = await submitEftRequest({
        pluginId: listing.id,
        buyerName: form.name.trim(),
        buyerEmail: form.email.trim(),
        paymentReference: form.reference.trim(),
        currency: form.currency,
        proofPath,
      })
      setEftResult(request)
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const copyValue = async (value, label) => {
    try {
      await navigator.clipboard.writeText(value)
      notify(`${label} copied`)
    } catch {
      notify(`Could not copy the ${label.toLowerCase()}`, 'error')
    }
  }

  const close = () => {
    if (!busy) onClose()
  }

  return (
    <Modal title={`${listing.name}: EFT payment`} onClose={close} widthClass="max-w-xl">
      {eftResult ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3 text-white">
            <Check className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            <p className="text-sm">Your payment request has been received.</p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className={LABEL_CLASS}>Payment reference</p>
            <p className="font-mono text-lg tracking-wider text-white">{eftResult.payment_reference}</p>
            <p className="mt-3 text-xs leading-relaxed text-zinc-400">
              An admin will confirm your EFT. Your serial key is then emailed to {form.email} and appears under Plugins in your
              BYOM account.
            </p>
          </div>
          <button type="button" className={BUTTON_GHOST} onClick={onClose}>
            Done
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex items-center justify-between gap-4">
            <p className="font-['Unbounded'] text-xl text-white">{formatPrice(listing, form.currency)}</p>
            <img
              src={listing.insignia_url || (listing.slug === 'byo-dj' ? BYO_DJ_INSIGNIA : '')}
              alt=""
              aria-hidden="true"
              className="h-10 w-10 object-contain"
            />
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className={LABEL_CLASS}>Bank / EFT details</p>
            {settings?.bank_name ? (
              <dl className="flex flex-col gap-2 text-sm">
                {[
                  ['Bank', settings.bank_name],
                  ['Account holder', settings.account_holder],
                  ['Account number', settings.account_number],
                  ['Branch code', settings.branch_code],
                  ['Account type', settings.account_type],
                  ['Reference', form.reference],
                ]
                  .filter(([, value]) => value)
                  .map(([label, value]) => (
                    <div key={label} className="flex items-center justify-between gap-3">
                      <dt className="text-zinc-500">{label}</dt>
                      <dd className="flex items-center gap-2 font-mono text-zinc-100">
                        {value}
                        <button
                          type="button"
                          onClick={() => copyValue(value, label)}
                          aria-label={`Copy ${label}`}
                          className="rounded-md p-1 text-zinc-400 transition hover:text-white"
                        >
                          <Copy className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        </button>
                      </dd>
                    </div>
                  ))}
              </dl>
            ) : (
              <p className="text-sm text-zinc-400">Payment details have not been published yet. Please check back soon.</p>
            )}
            {settings?.instructions && <p className="mt-3 text-xs leading-relaxed text-zinc-400">{settings.instructions}</p>}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="eft-name" className={LABEL_CLASS}>Full name</label>
              <input id="eft-name" className={INPUT_CLASS} value={form.name} onChange={updateField('name')} required maxLength={120} />
            </div>
            <div>
              <label htmlFor="eft-email" className={LABEL_CLASS}>Email address</label>
              <input id="eft-email" type="email" className={INPUT_CLASS} value={form.email} onChange={updateField('email')} required />
            </div>
            <div>
              <label htmlFor="eft-reference" className={LABEL_CLASS}>Payment reference</label>
              <input
                id="eft-reference"
                className={`${INPUT_CLASS} font-mono uppercase`}
                value={form.reference}
                onChange={updateField('reference')}
                required
                maxLength={40}
              />
            </div>
            {listing.price_zar != null && listing.price_usd != null && (
              <div>
                <label htmlFor="eft-currency" className={LABEL_CLASS}>Currency</label>
                <select id="eft-currency" className={INPUT_CLASS} value={form.currency} onChange={updateField('currency')}>
                  <option value="ZAR">ZAR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="eft-proof" className={LABEL_CLASS}>Proof of payment (optional)</label>
            <input
              id="eft-proof"
              type="file"
              accept={PROOF_ACCEPT}
              onChange={(event) => setProof(event.target.files?.[0] ?? null)}
              className="w-full text-sm text-zinc-400 file:mr-3 file:rounded-lg file:border-0 file:bg-white/10 file:px-3 file:py-2 file:text-zinc-200"
            />
          </div>

          <button type="submit" className={BUTTON_PRIMARY} disabled={busy || !settings?.bank_name}>
            {busy ? 'Submitting…' : 'Submit EFT Payment Request'}
          </button>
        </form>
      )}
    </Modal>
  )
}
