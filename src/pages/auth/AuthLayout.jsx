import BrandLogo from '../../components/BrandLogo'

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--app-bg)] px-4 py-8 sm:p-6">
      <main className="glass w-full min-w-0 max-w-md rounded-3xl p-6 sm:p-8">
        <BrandLogo height={48} className="mx-auto" />
        <h1 className="mt-6 text-center font-display text-2xl font-semibold text-white">{title}</h1>
        {subtitle && <p className="mt-2 text-center text-sm text-zinc-400">{subtitle}</p>}
        <div className="mt-8">{children}</div>
        {footer && <div className="mt-6 text-center text-xs text-zinc-500">{footer}</div>}
      </main>
    </div>
  )
}
