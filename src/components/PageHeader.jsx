export default function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-medium tracking-[0.2em] text-zinc-500 uppercase">{eyebrow}</p>
        )}
        <h2 className="mt-1 text-xl font-semibold break-words text-white sm:text-2xl md:text-3xl">{title}</h2>
        {description && <p className="mt-2 max-w-2xl text-sm text-zinc-400">{description}</p>}
      </div>
      {actions}
    </div>
  )
}
