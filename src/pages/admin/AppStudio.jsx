import { useState } from 'react'
import PageHeader from '../../components/PageHeader'
import TextField from '../../components/TextField'
import { useAdmin } from '../../context/AdminContext'
import { useToast } from '../../context/ToastContext'
import { CURRENCY_OPTIONS, EMPTY_BRAND_FORM, EMPTY_VENUE_FORM } from '../../lib/adminSettings'
import { RotateCcw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useNavigationOrder } from '../../context/NavigationOrderContext'
import { BUTTON_GHOST, BUTTON_PRIMARY } from '../../lib/classes'
import { BrandingPanel, ModulePanel, SplashPanel } from './AppStudioPanels'

const COPY_FIELDS = [
  { key: 'appSubtitle', label: 'App subtitle' },
  { key: 'loginHeadline', label: 'Login headline' },
  { key: 'loginTagline', label: 'Login tagline' },
  { key: 'welcomeBanner', label: 'Home welcome banner', rows: 2 },
  { key: 'supportEmail', label: 'Support email' },
]

const TOGGLE_FIELDS = [
  { key: 'allowSignups', label: 'Allow self sign-up', hint: 'Shows the sign-up page to visitors.' },
  { key: 'requireApproval', label: 'Require approval for new accounts', hint: 'New sign-ups stay pending until approved.' },
  { key: 'publicCards', label: 'Public cards enabled', hint: 'Turns public card links on or off.' },
  { key: 'pdfExports', label: 'PDF exports enabled', hint: 'Pauses gig guide and press kit downloads when off.' },
]

export default function AppStudio() {
  const { settings, updateSettings, updateToggle, featuredVenues, featuredBrands } = useAdmin()
  const { notify } = useToast()
  const { resetOrder } = useNavigationOrder()
  const [draft, setDraft] = useState(() => ({
    appSubtitle: settings.appSubtitle,
    loginHeadline: settings.loginHeadline,
    loginTagline: settings.loginTagline,
    welcomeBanner: settings.welcomeBanner,
    supportEmail: settings.supportEmail,
    defaultCurrency: settings.defaultCurrency,
    announcement: { ...settings.announcement },
  }))

  const setDraftField = (key) => (event) => setDraft((current) => ({ ...current, [key]: event.target.value }))
  const setAnnouncementField = (key, value) => setDraft((current) => ({ ...current, announcement: { ...current.announcement, [key]: value } }))

  const saveCopy = (event) => {
    event.preventDefault()
    updateSettings({
      appSubtitle: draft.appSubtitle.trim(),
      loginHeadline: draft.loginHeadline.trim(),
      loginTagline: draft.loginTagline.trim(),
      welcomeBanner: draft.welcomeBanner.trim(),
      supportEmail: draft.supportEmail.trim(),
      defaultCurrency: draft.defaultCurrency,
      announcement: { ...draft.announcement, text: draft.announcement.text.trim(), link: draft.announcement.link.trim() },
    })
    notify('Platform settings saved')
  }

  return (
    <>
      <PageHeader
        eyebrow="Admin Studio"
        title="App Studio"
        description="Edit platform copy, feature switches, the announcement bar and curated networking lists."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <BrandingPanel />
        <SplashPanel />
        <ModulePanel />

        <form onSubmit={saveCopy} className="glass flex flex-col gap-5 rounded-2xl p-6" noValidate>
          <h2 className="text-sm font-semibold text-white">Platform copy</h2>
          {COPY_FIELDS.map((field) => (
            <TextField key={field.key} label={field.label} value={draft[field.key]} onChange={setDraftField(field.key)} rows={field.rows} />
          ))}
          <TextField label="Default currency" value={draft.defaultCurrency} onChange={setDraftField('defaultCurrency')} options={CURRENCY_OPTIONS} />

          <div className="flex flex-col gap-4 border-t border-white/10 pt-5">
            <h2 className="text-sm font-semibold text-white">Announcement bar</h2>
            <label className="flex items-center gap-2 text-sm text-zinc-300">
              <input
                type="checkbox"
                checked={draft.announcement.enabled}
                onChange={(event) => setAnnouncementField('enabled', event.target.checked)}
                className="h-4 w-4 accent-white"
              />
              Show announcement bar
            </label>
            <TextField label="Announcement text" value={draft.announcement.text} onChange={(event) => setAnnouncementField('text', event.target.value)} />
            <TextField label="Announcement link" value={draft.announcement.link} onChange={(event) => setAnnouncementField('link', event.target.value)} placeholder="https://" />
          </div>

          <div className="flex justify-end">
            <button type="submit" className={BUTTON_PRIMARY}>
              Save platform settings
            </button>
          </div>
        </form>

        <section className="glass flex flex-col gap-5 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Platform switches</h2>
          <ul className="flex flex-col divide-y divide-white/10">
            {TOGGLE_FIELDS.map((toggle) => {
              const on = Boolean(settings.toggles[toggle.key])
              return (
                <li key={toggle.key} className="flex items-center justify-between gap-4 py-3">
                  <div>
                    <p className="text-sm text-white">{toggle.label}</p>
                    <p className="text-xs text-zinc-500">{toggle.hint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    onClick={() => updateToggle(toggle.key, !on)}
                    className={`relative h-6 w-11 shrink-0 rounded-full border border-white/20 transition ${on ? 'bg-white' : 'bg-white/10'}`}
                  >
                    <span
                      className={`absolute top-1 h-4 w-4 rounded-full transition-transform ${on ? 'translate-x-5 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'}`}
                      aria-hidden="true"
                    />
                    <span className="sr-only">{toggle.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="glass flex flex-col gap-4 rounded-2xl p-6">
          <h2 className="text-sm font-semibold text-white">Sidebar menu</h2>
          <p className="text-xs text-zinc-500">Artist / DJ, Influencer and Admin Studio menus are managed independently in Menu Manager. Reset restores the default order for your account type.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Link to="/admin/menu" className={BUTTON_PRIMARY}>
              Open Menu Manager
            </Link>
            <button type="button" onClick={() => resetOrder()} className={`${BUTTON_GHOST} inline-flex items-center gap-2`}>
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset My Account Type Order
            </button>
          </div>
        </section>

        <CuratedEditor
          title="Featured venues"
          listKey="featuredVenues"
          items={featuredVenues}
          emptyForm={EMPTY_VENUE_FORM}
          fields={[
            { key: 'name', label: 'Venue name' },
            { key: 'city', label: 'City' },
            { key: 'type', label: 'Type' },
            { key: 'note', label: 'Note', wide: true },
            { key: 'link', label: 'Link', wide: true },
          ]}
        />

        <CuratedEditor
          title="Featured brands"
          listKey="featuredBrands"
          items={featuredBrands}
          emptyForm={EMPTY_BRAND_FORM}
          fields={[
            { key: 'name', label: 'Brand name' },
            { key: 'category', label: 'Category' },
            { key: 'note', label: 'Note', wide: true },
            { key: 'link', label: 'Link', wide: true },
          ]}
        />
      </div>
    </>
  )
}

function CuratedEditor({ title, listKey, items, emptyForm, fields }) {
  const { addItem, removeItem } = useAdmin()
  const { notify } = useToast()
  const [form, setForm] = useState(emptyForm)

  const handleAdd = (event) => {
    event.preventDefault()
    const name = form.name.trim()
    if (!name) {
      notify('Add a name first.', 'error')
      return
    }
    addItem(listKey, { ...form, name })
    setForm(emptyForm)
    notify(`${name} added`)
  }

  return (
    <section className="glass flex flex-col gap-5 rounded-2xl p-6">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <span className="text-xs text-zinc-500">{items.length} listed</span>
      </div>
      <form onSubmit={handleAdd} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
        {fields.map((field) => (
          <TextField
            key={field.key}
            label={field.label}
            value={form[field.key] ?? ''}
            onChange={(event) => setForm((current) => ({ ...current, [field.key]: event.target.value }))}
            wide={field.wide}
          />
        ))}
        <div className="flex justify-end md:col-span-2">
          <button type="submit" className={BUTTON_GHOST}>
            Add to list
          </button>
        </div>
      </form>
      <ul className="flex flex-col divide-y divide-white/10">
        {items.map((item) => (
          <li key={item.id} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="truncate text-sm text-white">{item.name}</p>
              <p className="truncate text-xs text-zinc-500">{[item.city, item.type, item.category].filter(Boolean).join(' · ')}</p>
            </div>
            <button
              type="button"
              onClick={() => removeItem(listKey, item.id)}
              className="shrink-0 rounded-lg border border-rose-300/30 px-2.5 py-1 text-xs text-rose-200 transition hover:bg-rose-400/10"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
