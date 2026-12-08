import FormField from './FormField'
import { FIELD_INPUT } from '../lib/classes'

// Shared input wrapper for text, textarea and select fields.
// Options can be plain strings or { value, label } objects.
export default function TextField({ label, value, onChange, error, wide = false, type = 'text', placeholder, rows, options }) {
  return (
    <FormField label={label} error={error} wide={wide}>
      {(id) => {
        const common = { id, value, onChange, className: FIELD_INPUT, 'aria-invalid': Boolean(error) }
        if (options) {
          return (
            <select {...common}>
              {options.map((option) => {
                const optionValue = typeof option === 'object' ? option.value : option
                const optionLabel = typeof option === 'object' ? option.label : option
                return (
                  <option key={optionValue} value={optionValue}>
                    {optionLabel}
                  </option>
                )
              })}
            </select>
          )
        }
        if (rows) {
          return <textarea {...common} rows={rows} placeholder={placeholder} className={`${FIELD_INPUT} resize-none`} />
        }
        return <input {...common} type={type} placeholder={placeholder} />
      }}
    </FormField>
  )
}
