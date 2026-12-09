import { Link } from 'react-router-dom'

// Accent-coloured button, driven by the --hp-accent variables set on the homepage root.
export const ACCENT_BUTTON_PROPS = {
  className: 'inline-flex items-center justify-center gap-2 rounded-xl border border-transparent px-5 py-3 text-sm font-semibold transition hover:opacity-90',
  style: { backgroundColor: 'var(--hp-accent)', color: 'var(--hp-accent-text)' },
}

const AUTH_PREFIX = 'auth:'

// auth:signin and auth:signup open the sign-in dialog on the live page. In the Studio preview they do nothing.
export default function HomepageLink({ href, onOpenAuth, children, ...props }) {
  const target = (href ?? '').trim()
  if (!target) return <span {...props}>{children}</span>

  if (target.startsWith(AUTH_PREFIX)) {
    return <button type="button" onClick={() => onOpenAuth?.(target.slice(AUTH_PREFIX.length))} {...props}>{children}</button>
  }
  if (target.startsWith('/')) return <Link to={target} {...props}>{children}</Link>
  if (target.startsWith('#')) return <a href={target} {...props}>{children}</a>
  if (/^mailto:/i.test(target)) return <a href={target} {...props}>{children}</a>
  return <a href={target} target="_blank" rel="noreferrer" {...props}>{children}</a>
}
