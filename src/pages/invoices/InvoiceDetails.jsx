import PageHeader from '../../components/PageHeader'
import GlassCard from '../../components/GlassCard'
import TextField from '../../components/TextField'
import LogoDropzone from '../../components/LogoDropzone'
import SaveChangesButton from '../../components/SaveChangesButton'
import { useAccount } from '../../context/AccountContext'
import { useInvoices } from '../../context/InvoiceContext'
import { useToast } from '../../context/ToastContext'
import { useSaveAction } from '../../hooks/useSaveAction'
import { ACCOUNT_TYPES, DUE_WINDOWS, REFERENCE_FORMATS } from '../../lib/invoices'
import { BUTTON_GHOST } from '../../lib/classes'

// Edits stay local until Save Changes, which uploads the logo and writes details and banking to the profile.
// The preview reads the same local state, so it updates while typing.
export default function InvoiceDetails() {
  const { details, updateDetails, detailsDirty, saveDetails } = useInvoices()
  const { brandKit } = useAccount()
  const { notify } = useToast()
  const saveAction = useSaveAction(saveDetails, detailsDirty)
  const hasOverride = Boolean(details.logoDataUrl)
  const logoNote = hasOverride
    ? brandKit.logo
      ? 'Using a custom invoice logo. It overrides your profile logo.'
      : 'Using a custom invoice logo.'
    : brandKit.logo
      ? 'Inheriting your profile logo. Upload a logo below to override it for invoices.'
      : 'No profile logo yet. Add one in the Profile & Press Kit builder or add an invoice logo here.'

  const field = (key) => ({
    value: details[key],
    onChange: (event) => updateDetails({ [key]: event.target.value }),
  })

  return (
    <>
      <PageHeader
        eyebrow="Invoices"
        title="Invoice Details & Assets"
        description="Business information, banking and assets that appear on every invoice."
        actions={<SaveChangesButton status={saveAction.status} dirty={detailsDirty} onClick={saveAction.run} />}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <GlassCard className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold text-white">Logo</h2>
          <p className="text-xs text-zinc-400">{logoNote}</p>
          {hasOverride && brandKit.logo && (
            <button
              type="button"
              onClick={() => {
                updateDetails({ logoDataUrl: '' })
                notify('Invoices now use the profile logo.')
              }}
              className={`${BUTTON_GHOST} w-fit`}
            >
              Use profile logo
            </button>
          )}
          <LogoDropzone
            value={details.logoDataUrl}
            onChange={(logoDataUrl) => {
              updateDetails({ logoDataUrl })
              if (logoDataUrl) notify('Logo updated.')
            }}
          />
        </GlassCard>

        <GlassCard className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold text-white">Business</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Business name" {...field('businessName')} wide />
            <TextField label="Address" {...field('address')} wide />
            <TextField label="City" {...field('city')} />
            <TextField label="Cell" type="tel" {...field('cell')} />
            <TextField label="Email" type="email" {...field('email')} />
            <TextField label="Website" {...field('website')} />
            <TextField label="VAT number" {...field('vatNumber')} />
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold text-white">Banking</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField label="Bank name" {...field('bankName')} />
            <TextField label="Account holder" {...field('accountHolder')} />
            <TextField label="Account number" {...field('accountNumber')} />
            <TextField label="Account type" options={ACCOUNT_TYPES} {...field('accountType')} />
            <TextField label="Branch code" {...field('branchCode')} />
            <TextField label="Reference format" options={REFERENCE_FORMATS} {...field('referenceFormat')} />
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col gap-4 p-5">
          <h2 className="text-sm font-semibold text-white">Terms</h2>
          <TextField
            label="Default due in (days)"
            options={DUE_WINDOWS.map((days) => ({ value: days, label: `${days} days` }))}
            value={details.dueDays}
            onChange={(event) => updateDetails({ dueDays: Number(event.target.value) })}
          />
          <TextField label="Payment notes" rows={3} {...field('paymentNotes')} wide />
          <TextField label="Footer terms" rows={3} {...field('footerTerms')} wide />
        </GlassCard>
      </div>

      <div className="sticky bottom-4 mt-6 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-white/10 bg-[#09090B]/90 p-4 backdrop-blur">
        <p className="mr-auto text-xs text-zinc-400">{detailsDirty ? 'You have unsaved changes.' : 'No unsaved changes.'}</p>
        <SaveChangesButton status={saveAction.status} dirty={detailsDirty} onClick={saveAction.run} />
      </div>
    </>
  )
}
