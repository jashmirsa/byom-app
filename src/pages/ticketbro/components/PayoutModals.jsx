import { useState } from 'react'
import Modal from '../../../components/Modal'
import { requestFastPayout, savePayoutProfile } from '../../../lib/ticketbro/data'
import { registerPaystackSubaccount } from '../../../lib/ticketbro/paystackProvider'
import { ACCOUNT_TYPES, ENTITY_TYPES, SA_BANKS, isValidAccountNumber, isValidBranchCode, maskAccountNumber } from '../../../lib/ticketbro/banks'
import { formatCents } from '../../../lib/ticketbro/money'
import { BTN_PRIMARY, BTN_SECONDARY, ErrorNote, Field, INPUT } from './TicketBroUi'

export function BankDetailsModal({ userId, profile, onClose, onSaved }) {
  const [entityType, setEntityType] = useState(profile?.entityType ?? 'sole_proprietor')
  const [bankName, setBankName] = useState(profile?.bankName ?? '')
  const [bankCode, setBankCode] = useState(profile?.bankCode ?? '')
  const [accountType, setAccountType] = useState(profile?.accountType ?? 'cheque')
  const [accountNumber, setAccountNumber] = useState(profile?.accountNumber ?? '')
  const [holderName, setHolderName] = useState(profile?.accountHolderName ?? '')
  const [idOrReg, setIdOrReg] = useState(profile?.idOrRegNumber ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Picking a bank fills its branch code, which stays editable.
  const onBankChange = (name) => {
    setBankName(name)
    const bank = SA_BANKS.find((item) => item.name === name)
    if (bank) setBankCode(bank.branchCode)
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!holderName.trim()) return setError('Enter the account holder name.')
    if (!idOrReg.trim()) return setError(entityType === 'company' ? 'Enter the CIPC registration number.' : 'Enter your South African ID number.')
    if (!bankName) return setError('Choose your bank.')
    if (!isValidBranchCode(bankCode)) return setError('The branch code must be 6 digits.')
    if (!isValidAccountNumber(accountNumber)) return setError('The account number must be 6 to 16 digits, with no spaces.')

    setSaving(true)
    setError('')
    try {
      const saved = await savePayoutProfile(userId, {
        entityType,
        accountHolderName: holderName.trim(),
        idOrRegNumber: idOrReg.trim(),
        bankName,
        bankCode,
        accountType,
        accountNumber,
      })
      // Subaccount registration is non-blocking; the bank details are already saved.
      const registration = await registerPaystackSubaccount()
      setNotice(registration.status === 'unavailable' ? 'Saved. Card payouts are not yet connected, so this account is pending verification.' : '')
      onSaved(saved)
      if (registration.status === 'unavailable') return
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Bank details"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="submit" form="ticketbro-bank-form" disabled={saving} className={BTN_PRIMARY}>
            {saving ? 'Saving…' : 'Save bank details'}
          </button>
        </>
      }
    >
      <form id="ticketbro-bank-form" onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <fieldset className="sm:col-span-2">
          <legend className="mb-2 text-xs font-medium text-[#8A8F98]">Account owner</legend>
          <div className="flex flex-wrap gap-2">
            {ENTITY_TYPES.map((type) => (
              <label
                key={type.id}
                className={`cursor-pointer rounded-xl border px-3.5 py-2 text-sm transition ${
                  entityType === type.id ? 'border-violet-400/50 bg-violet-500/15 text-white' : 'border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <input type="radio" name="entityType" value={type.id} checked={entityType === type.id} onChange={() => setEntityType(type.id)} className="sr-only" />
                {type.label}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="Account holder name" className="sm:col-span-2">
          {(id) => <input id={id} className={INPUT} value={holderName} onChange={(e) => setHolderName(e.target.value)} autoFocus />}
        </Field>
        <Field label={entityType === 'company' ? 'CIPC registration number' : 'South African ID number'}>
          {(id) => <input id={id} className={`${INPUT} tabular-nums`} value={idOrReg} onChange={(e) => setIdOrReg(e.target.value)} />}
        </Field>
        <Field label="Bank">
          {(id) => (
            <select id={id} className={INPUT} value={bankName} onChange={(e) => onBankChange(e.target.value)}>
              <option value="">Choose a bank</option>
              {SA_BANKS.map((bank) => <option key={bank.name} value={bank.name}>{bank.name}</option>)}
            </select>
          )}
        </Field>
        <Field label="Branch code" hint="Filled from the bank. Edit only if your bank issued a different code.">
          {(id) => <input id={id} inputMode="numeric" className={`${INPUT} font-mono tabular-nums`} value={bankCode} onChange={(e) => setBankCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />}
        </Field>
        <Field label="Account type">
          {(id) => (
            <select id={id} className={INPUT} value={accountType} onChange={(e) => setAccountType(e.target.value)}>
              {ACCOUNT_TYPES.map((type) => <option key={type.id} value={type.id}>{type.label}</option>)}
            </select>
          )}
        </Field>
        <Field label="Account number" hint="Digits only.">
          {(id) => (
            <input
              id={id}
              inputMode="numeric"
              className={`${INPUT} font-mono tabular-nums`}
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 16))}
            />
          )}
        </Field>
        {error && <div className="sm:col-span-2"><ErrorNote>{error}</ErrorNote></div>}
        {notice && <p className="text-xs text-amber-200 sm:col-span-2">{notice}</p>}
      </form>
    </Modal>
  )
}

export function FastPayoutModal({ eventId, balance, profile, onClose, onDone }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const available = balance?.availableCents ?? 0

  const confirm = async () => {
    setBusy(true)
    setError('')
    try {
      await requestFastPayout(eventId)
      onDone()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Request fast payout"
      onClose={onClose}
      footer={
        <>
          <button type="button" onClick={onClose} className={BTN_SECONDARY}>Cancel</button>
          <button type="button" onClick={confirm} disabled={busy || available <= 0} className={BTN_PRIMARY}>
            {busy ? 'Requesting…' : `Request ${formatCents(available)}`}
          </button>
        </>
      }
    >
      <div className="space-y-4 text-sm">
        <div className="rounded-xl border border-white/[0.08] bg-black/30 p-4">
          <p className="text-xs text-[#8A8F98]">Available to payout</p>
          <p className="mt-1 text-2xl font-semibold text-white tabular-nums">{formatCents(available)}</p>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-black/30 p-4">
          <p className="text-xs text-[#8A8F98]">Destination</p>
          <p className="mt-1 text-white">
            {profile?.bankName || 'No bank'} <span className="font-mono text-zinc-400 tabular-nums">{maskAccountNumber(profile?.accountNumber)}</span>
          </p>
        </div>
        <p className="text-xs text-zinc-400">Estimate: Instant EFT / Paystack T+2 settlement. Confirming records the request; it does not move money by itself.</p>
        {error && <ErrorNote>{error}</ErrorNote>}
      </div>
    </Modal>
  )
}
