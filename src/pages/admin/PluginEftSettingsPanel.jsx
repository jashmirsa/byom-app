import { useEffect, useState } from 'react'
import { BUTTON_PRIMARY } from '../../lib/classes'
import { useToast } from '../../context/ToastContext'
import { fetchPaymentSettings, savePaymentSettings } from '../../lib/plugins'

const FIELDS = [
  ['bank_name', 'Bank name'],
  ['account_holder', 'Account holder'],
  ['account_number', 'Account number'],
  ['branch_code', 'Branch code'],
  ['account_type', 'Account type'],
  ['reference_prefix', 'Reference prefix (e.g. BYODJ)'],
]

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:border-white/40 focus:outline-none'

export default function PluginEftSettingsPanel() {
  const { notify } = useToast()
  const [form, setForm] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    fetchPaymentSettings()
      .then((settings) => {
        if (active) setForm(settings ?? {})
      })
      .catch((error) => notify(error.message, 'error'))
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [notify])

  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }))

  const submit = async (event) => {
    event.preventDefault()
    setSaving(true)
    try {
      const fields = Object.fromEntries([...FIELDS.map(([key]) => [key, form[key]?.trim() || null]), ['instructions', form.instructions?.trim() || null]])
      setForm(await savePaymentSettings(fields))
      notify('EFT bank details saved')
    } catch (error) {
      notify(error.message, 'error')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-zinc-400">Loading bank details…</p>

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <p className="text-xs leading-relaxed text-zinc-400">
        These details are shown to buyers on the public Plugins page when they choose EFT. Leave the bank name empty to hide EFT checkout.
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(([key, label]) => (
          <div key={key}>
            <label htmlFor={`eft-${key}`} className="mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase">
              {label}
            </label>
            <input id={`eft-${key}`} className={INPUT_CLASS} value={form[key] ?? ''} onChange={update(key)} />
          </div>
        ))}
      </div>
      <div>
        <label htmlFor="eft-instructions" className="mb-1.5 block text-xs tracking-[0.2em] text-zinc-500 uppercase">
          Instructions for buyers
        </label>
        <textarea id="eft-instructions" rows={3} className={INPUT_CLASS} value={form.instructions ?? ''} onChange={update('instructions')} />
      </div>
      <div className="flex justify-end">
        <button type="submit" className={BUTTON_PRIMARY} disabled={saving}>
          {saving ? 'Saving…' : 'Save bank details'}
        </button>
      </div>
    </form>
  )
}
