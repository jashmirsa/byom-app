import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'

export default function CardPressFolders({ owner, folders }) {
  if (!folders || folders.length === 0) {
    return null
  }

  return (
    <section className="glass rounded-3xl p-6 md:p-8">
      <h2 className="mb-5 font-display text-lg font-semibold text-white">Press Galleries</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {folders.map((folder) => (
          <Link
            key={folder.id}
            to={`/card/${owner.username}/gallery/${folder.slug}`}
            className="group relative overflow-hidden rounded-2xl border border-white/10 bg-black/20 backdrop-blur-sm transition hover:border-white/20 hover:bg-black/30"
          >
            {folder.cover_image_url ? (
              <img
                src={folder.cover_image_url}
                alt={folder.title}
                className="h-40 w-full object-cover"
              />
            ) : (
              <div className="h-40 w-full bg-gradient-to-br from-zinc-900 to-black" />
            )}

            <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent" />

            <div className="absolute bottom-0 left-0 right-0 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <h3 className="font-medium text-white truncate">{folder.title}</h3>
                  {folder.description && (
                    <p className="text-xs text-zinc-300 truncate">{folder.description}</p>
                  )}
                </div>
                <ChevronRight className="h-5 w-5 shrink-0 text-zinc-400 transition group-hover:text-white group-hover:translate-x-0.5" />
              </div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  )
}
