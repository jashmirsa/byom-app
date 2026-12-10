import { useState } from 'react'
import FormField from './FormField'
import FlyerUploader from './FlyerUploader'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'
import { COMPLETED_STATUS, CURRENCIES, EMPTY_GIG, GIG_STATUSES, validateGig } from '../lib/bookings'
import { uploadMediaFile } from '../lib/storage'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { errorMessage } from '../lib/persistRows'

const FLYER_BUCKET = 'gig-flyers'

export default function GigForm({
  initialValues = EMPTY_GIG,
  submitLabel = 'Save gig',
  onSubmit,
  onCancel,
  secondaryLabel,
  onSecondarySubmit,
  saving = false,
}) {
  const { currentUser } = useAuth()
  const { notify } = useToast()
  const [values, setValues] = useState(initialValues)
  const [errors, setErrors] = useState({})
  const [flyer, setFlyer] = useState({ file: null, url: initialValues.flyerUrl ?? '' })
  const [uploading, setUploading] = useState(false)

  const busy = saving || uploading

  const setField = (field) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [field]: value }))
  }

  // Uploads a pending flyer first so the gig row is only saved with a URL that exists.
  const runSubmit = async (handler) => {
    const nextErrors = validateGig(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    let flyerUrl = flyer.url
    if (flyer.file) {
      setUploading(true)
      try {
        flyerUrl = await uploadMediaFile(flyer.file, `${currentUser?.id}/${crypto.randomUUID()}.jpg`, {
          bucket: FLYER_BUCKET,
          maxDimension: 1200,
        })
      } catch (error) {
        notify(`Flyer not uploaded: ${errorMessage(error)}`, 'error')
        return
      } finally {
        setUploading(false)
      }
      setFlyer({ file: null, url: flyerUrl })
    }

    handler({ ...values, flyerUrl })
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    runSubmit(onSubmit)
  }

  const textField = (field, label, props = {}, wide = false) => (
    <FormField label={label} error={errors[field]} wide={wide}>
      {(id) => (
        <input
          id={id}
          type="text"
          value={values[field]}
          onChange={setField(field)}
          className={FIELD_INPUT}
          aria-invalid={Boolean(errors[field])}
          {...props}
        />
      )}
    </FormField>
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 md:grid-cols-2">
      {textField('eventName', 'Event name', { placeholder: 'Sunset Sessions' }, true)}
      {textField('venue', 'Venue name', { placeholder: 'The Rooftop' })}
      {textField('city', 'City', { placeholder: 'e.g. Cape Town' })}

      <FormField label="Date" error={errors.date}>
        {(id) => (
          <input
            id={id}
            type="date"
            value={values.date}
            onChange={setField('date')}
            className={FIELD_INPUT}
            aria-invalid={Boolean(errors.date)}
          />
        )}
      </FormField>

      <FormField label="Start Time" error={errors.time}>
        {(id) => (
          <input id={id} type="time" value={values.time} onChange={setField('time')} className={FIELD_INPUT} aria-invalid={Boolean(errors.time)} />
        )}
      </FormField>

      <FormField label="End Time" error={errors.endTime}>
        {(id) => (
          <input id={id} type="time" value={values.endTime} onChange={setField('endTime')} className={FIELD_INPUT} aria-invalid={Boolean(errors.endTime)} />
        )}
      </FormField>

      {textField('promoterName', 'Promoter name', { placeholder: 'e.g. Promoter or agency name' })}
      {textField('promoterPhone', 'Promoter phone', { type: 'tel', placeholder: 'e.g. +27 00 000 0000' })}
      {textField('promoterEmail', 'Promoter email', { type: 'email', placeholder: 'e.g. promoter@yourdomain.com' }, true)}

      <FormField label="Fee amount" error={errors.fee}>
        {(id) => (
          <input
            id={id}
            type="number"
            min="0"
            step="any"
            inputMode="decimal"
            value={values.fee}
            onChange={setField('fee')}
            className={FIELD_INPUT}
            aria-invalid={Boolean(errors.fee)}
          />
        )}
      </FormField>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <FormField label="Currency">
          {(id) => (
            <select id={id} value={values.currency} onChange={setField('currency')} className={FIELD_INPUT}>
              {CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Status">
          {(id) => (
            <select id={id} value={values.status} onChange={setField('status')} className={FIELD_INPUT}>
              {[...GIG_STATUSES, ...(values.status === COMPLETED_STATUS ? [COMPLETED_STATUS] : [])].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          )}
        </FormField>
      </div>

      <FormField label="Notes" wide>
        {(id) => (
          <textarea
            id={id}
            rows={3}
            value={values.notes}
            onChange={setField('notes')}
            placeholder="Load-in time, dress code, deposit reference"
            className={`${FIELD_INPUT} resize-none`}
          />
        )}
      </FormField>

      <FormField label="Event flyer" wide>
        {() => <FlyerUploader value={flyer} onChange={setFlyer} disabled={busy} />}
      </FormField>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end md:col-span-2">
        {onCancel && (
          <button type="button" onClick={onCancel} className={BUTTON_GHOST}>
            Cancel
          </button>
        )}
        {secondaryLabel && onSecondarySubmit && (
          <button
            type="button"
            disabled={busy}
            onClick={() => runSubmit(onSecondarySubmit)}
            className={BUTTON_GHOST}
          >
            {secondaryLabel}
          </button>
        )}
        <button type="submit" disabled={busy} className={BUTTON_PRIMARY}>
          {uploading ? 'Uploading flyer...' : saving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  )
}
