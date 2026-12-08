import { toHref } from '../lib/media'

// Read-only list of admin-curated picks shown on networking pages.
export default function CuratedDirectory({ title, items, emptyText }) {
  return (
    <section className="glass mb-6 flex flex-col gap-4 rounded-2xl p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <span className="text-xs text-zinc-500">{items.length} featured</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-zinc-400">{emptyText}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-sm font-semibold text-white">{item.name}</p>
              <p className="text-xs text-zinc-400">{[item.city, item.type, item.category].filter(Boolean).join(' · ')}</p>
              {item.note && <p className="text-xs text-zinc-300">{item.note}</p>}
              {item.link && (
                <a href={toHref(item.link)} target="_blank" rel="noreferrer" className="text-xs text-zinc-200 underline hover:text-white">
                  Visit
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
