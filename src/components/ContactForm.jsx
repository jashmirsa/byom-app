import { useState } from 'react'
import FormField from './FormField'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../lib/classes'
import { CONTACT_TYPES, EMPTY_CONTACT, isPromoter, validateContact } from '../lib/bookings'

// initial: existing contact to edit. Type and links are fixed in edit mode so link sides stay consistent.
export default function ContactForm({ contacts = [], initial = null, isSaving = false, submitLabel = 'Add contact', onSubmit, onCancel }) {
  const [values, setValues] = useState(() =>
    initial ? { ...EMPTY_CONTACT, ...initial, pastBookings: String(initial.pastBookings ?? 0), linkedIds: [] } : EMPTY_CONTACT,
  )
  const [errors, setErrors] = useState({})
  const linkable = initial ? [] : contacts.filter((contact) => isPromoter(contact) !== (values.type === 'Promoter'))

  const handleTypeChange = (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, type: value, linkedIds: [] }))
  }

  const toggleLink = (id) => {
    setValues((current) => ({
      ...current,
      linkedIds: current.linkedIds.includes(id)
        ? current.linkedIds.filter((item) => item !== id)
        : [...current.linkedIds, id],
    }))
  }

  const setField = (field) => (event) => {
    const { value } = event.target
    setValues((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    const nextErrors = validateContact(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length === 0) onSubmit(values)
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <FormField label="Name" error={errors.name} wide>
        {(id) => (
          <input
            id={id}
            type="text"
            value={values.name}
            onChange={setField('name')}
            placeholder="Velvet Room"
            className={FIELD_INPUT}
            aria-invalid={Boolean(errors.name)}
          />
        )}
      </FormField>

      <FormField label="Type">
        {(id) => (
          <select id={id} value={values.type} onChange={handleTypeChange} disabled={Boolean(initial)} className={FIELD_INPUT}>
            {CONTACT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        )}
      </FormField>

      <FormField label="City" error={errors.city}>
        {(id) => (
          <input
            id={id}
            type="text"
            value={values.city}
            onChange={setField('city')}
            placeholder="Cape Town"
            className={FIELD_INPUT}
            aria-invalid={Boolean(errors.city)}
          />
        )}
      </FormField>

      <FormField label="Phone">
        {(id) => (
          <input id={id} type="tel" value={values.phone} onChange={setField('phone')} placeholder="e.g. +27 00 000 0000" className={FIELD_INPUT} />
        )}
      </FormField>

      <FormField label="Email">
        {(id) => (
          <input id={id} type="email" value={values.email} onChange={setField('email')} placeholder="bookings@yourdomain.com" className={FIELD_INPUT} />
        )}
      </FormField>

      <FormField label="Past bookings">
        {(id) => (
          <input id={id} type="number" min="0" value={values.pastBookings} onChange={setField('pastBookings')} className={FIELD_INPUT} />
        )}
      </FormField>

      {linkable.length > 0 && (
        <fieldset className="flex flex-col gap-2 md:col-span-2">
          <legend className="mb-1.5 text-[11px] font-semibold tracking-[0.14em] text-zinc-300 uppercase">
            {values.type === 'Promoter' ? 'Link to venues' : 'Link to organizer'}
          </legend>
          <div className="flex flex-wrap gap-2">
            {linkable.map((contact) => {
              const checked = values.linkedIds.includes(contact.id)
              return (
                <label
                  key={contact.id}
                  className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                    checked ? 'border-white bg-white text-zinc-950' : 'border-white/20 bg-white/10 text-zinc-200 hover:bg-white/20'
                  }`}
                >
                  <input type="checkbox" className="sr-only" checked={checked} onChange={() => toggleLink(contact.id)} />
                  {contact.name}
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      <FormField label="Notes" wide>
        {(id) => (
          <textarea
            id={id}
            rows={3}
            value={values.notes}
            onChange={setField('notes')}
            placeholder="Who to ask for, preferred set length"
            className={`${FIELD_INPUT} resize-none`}
          />
        )}
      </FormField>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end md:col-span-2">
        <button type="button" onClick={onCancel} className={BUTTON_GHOST}>
          Cancel
        </button>
        <button type="submit" disabled={isSaving} className={BUTTON_PRIMARY}>
          {isSaving ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  )
}
