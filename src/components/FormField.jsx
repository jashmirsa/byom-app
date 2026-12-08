import { useId } from 'react'

export default function FormField({ label, error, children, wide = false }) {
  const id = useId()
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? 'md:col-span-2' : ''}`}>
      <label htmlFor={id} className="text-[11px] font-semibold tracking-[0.14em] text-zinc-300 uppercase">
        {label}
      </label>
      {children(id)}
      {error && (
        <p role="alert" className="text-xs text-rose-300">
          {error}
        </p>
      )}
    </div>
  )
}
