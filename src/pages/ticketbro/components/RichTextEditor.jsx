import { useEffect, useRef } from 'react'
import { Bold, Heading1, Heading2, Heading3, Italic, Link as LinkIcon, List, ListOrdered, Underline } from 'lucide-react'
import { sanitizeRichHtml } from '../../../lib/ticketbro/money'

const TOOLS = [
  { label: 'Bold', icon: Bold, run: () => document.execCommand('bold') },
  { label: 'Italic', icon: Italic, run: () => document.execCommand('italic') },
  { label: 'Underline', icon: Underline, run: () => document.execCommand('underline') },
  { label: 'Heading 1', icon: Heading1, run: () => document.execCommand('formatBlock', false, 'H1') },
  { label: 'Heading 2', icon: Heading2, run: () => document.execCommand('formatBlock', false, 'H2') },
  { label: 'Heading 3', icon: Heading3, run: () => document.execCommand('formatBlock', false, 'H3') },
  { label: 'Bulleted list', icon: List, run: () => document.execCommand('insertUnorderedList') },
  { label: 'Numbered list', icon: ListOrdered, run: () => document.execCommand('insertOrderedList') },
  {
    label: 'Link',
    icon: LinkIcon,
    run: () => {
      const url = window.prompt('Link address (https://…)')
      if (url && /^(https?:\/\/|mailto:)/i.test(url.trim())) document.execCommand('createLink', false, url.trim())
    },
  },
]

// Uncontrolled on purpose: the editor writes its own sanitised HTML upward and never re-sets innerHTML while typing.
// Mount it with a key per event so it reloads when the organizer switches events.
export default function RichTextEditor({ initialHtml, onChange, label }) {
  const ref = useRef(null)

  useEffect(() => {
    if (ref.current) ref.current.innerHTML = sanitizeRichHtml(initialHtml ?? '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/30 focus-within:border-violet-400/60">
      <div className="flex flex-wrap gap-1 border-b border-white/[0.08] bg-white/[0.02] p-1.5" role="toolbar" aria-label="Formatting">
        {TOOLS.map((tool) => {
          const Icon = tool.icon
          return (
            <button
              key={tool.label}
              type="button"
              title={tool.label}
              aria-label={tool.label}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                tool.run()
                ref.current?.focus()
                onChange(sanitizeRichHtml(ref.current?.innerHTML ?? ''))
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-300 transition hover:bg-white/10 hover:text-white"
            >
              <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )
        })}
      </div>
      <div
        ref={ref}
        role="textbox"
        aria-label={label}
        aria-multiline="true"
        contentEditable
        suppressContentEditableWarning
        onInput={(event) => onChange(sanitizeRichHtml(event.currentTarget.innerHTML))}
        className="prose-invert min-h-40 px-3 py-2.5 text-sm leading-relaxed text-zinc-200 outline-none [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:text-white [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-white [&_h3]:mb-1 [&_h3]:font-semibold [&_h3]:text-white [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_a]:text-violet-300 [&_a]:underline"
      />
    </div>
  )
}
