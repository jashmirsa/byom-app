import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import CardDownloads from '../../components/CardDownloads'
import CardProfile from '../../components/CardProfile'
import CardPressFolders from '../../components/CardPressFolders'
import TextField from '../../components/TextField'
import { useAdmin } from '../../context/AdminContext'
import { CURRENCIES, isValidEmail } from '../../lib/bookings'
import { BUTTON_PRIMARY, BUTTON_GHOST } from '../../lib/classes'
import { normalizeSlug } from '../../lib/brandKit'
import { toAdminCardOwner } from '../../lib/adminCard'
import { sendBookingEmail } from '../../lib/bookingEmail'
import { hasPressKitContent } from '../../lib/mediaRows'
import { fetchCardOwner, fetchUpcomingGigCount, submitBookingEnquiry, useCardMedia } from '../../lib/publicCard'
import { fetchPublicPressFolders } from '../../lib/pressFolders'
import { useAuth } from '../../context/AuthContext'

const EMPTY_FORM = {
  clientName: '',
  email: '',
  phone: '',
  eventName: '',
  venue: '',
  city: '',
  eventDate: '',
  budget: '',
  currency: 'ZAR',
  message: '',
}

const EMPTY_INFLUENCER_FORM = {
  brandName: '',
  email: '',
  phone: '',
  campaignType: '',
  deliverables: '',
  campaignTimeline: '',
  budget: '',
  currency: 'ZAR',
  message: '',
}

function validateInquiry(form, isDJ) {
  const errors = {}
  if (isDJ) {
    if (!form.clientName.trim()) errors.clientName = 'Enter your name.'
    if (!isValidEmail(form.email.trim())) errors.email = 'Enter a valid email.'
    if (!form.eventName.trim()) errors.eventName = 'Enter an event or campaign name.'
    if (!form.venue.trim()) errors.venue = 'Enter the venue.'
    if (!form.city.trim()) errors.city = 'Enter the city.'
    if (!form.eventDate) errors.eventDate = 'Choose a date.'
  } else {
    if (!form.brandName.trim()) errors.brandName = 'Enter brand or agency name.'
    if (!isValidEmail(form.email.trim())) errors.email = 'Enter a valid email.'
    if (!form.campaignType.trim()) errors.campaignType = 'Enter campaign type.'
    if (!form.deliverables.trim()) errors.deliverables = 'Describe needed deliverables.'
    if (!form.campaignTimeline.trim()) errors.campaignTimeline = 'Enter campaign timeline.'
  }
  return errors
}

function CardMessage({ title, body }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--app-bg)] p-6">
      <div className="glass max-w-md rounded-3xl p-8 text-center">
        <h1 className="font-display text-lg font-semibold text-white">{title}</h1>
        <p className="mt-3 text-sm text-zinc-400">{body}</p>
      </div>
    </div>
  )
}

function InquiryForm({ brandKit, recipientEmail, ownerId, isDJ, onSubmitted }) {
  const initialForm = isDJ ? EMPTY_FORM : EMPTY_INFLUENCER_FORM
  const [form, setForm] = useState({ ...initialForm, currency: brandKit.defaultCurrency || 'ZAR' })
  const [errors, setErrors] = useState({})
  const [sending, setSending] = useState(false)

  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }))

  const handleSubmit = async (event) => {
    event.preventDefault()
    const nextErrors = validateInquiry(form, isDJ)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    const inquiry = { ...form, status: 'new', submittedAt: new Date().toISOString() }
    setSending(true)
    // Saves the enquiry to the owner's notifications. The official card has no owner row, so it is email-only.
    if (ownerId) await submitBookingEnquiry(ownerId, inquiry)
    let outcome = 'received'
    try {
      const result = await sendBookingEmail({ inquiry, recipient: recipientEmail, artistName: brandKit.displayName })
      if (result.delivered) outcome = 'sent'
    } catch {
      outcome = 'saved'
    }
    setSending(false)
    onSubmitted(outcome)
  }

  if (isDJ) {
    return (
      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
        <TextField label="Name" value={form.clientName} onChange={set('clientName')} error={errors.clientName} />
        <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
        <TextField label="Phone" value={form.phone} onChange={set('phone')} />
        <TextField label="Event / campaign name" value={form.eventName} onChange={set('eventName')} error={errors.eventName} />
        <TextField label="Venue" value={form.venue} onChange={set('venue')} error={errors.venue} />
        <TextField label="City" value={form.city} onChange={set('city')} error={errors.city} />
        <TextField label="Event date" type="date" value={form.eventDate} onChange={set('eventDate')} error={errors.eventDate} />
        <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
          <TextField label="Budget / offer" type="number" value={form.budget} onChange={set('budget')} />
          <TextField label="Currency" value={form.currency} onChange={set('currency')} options={CURRENCIES} />
        </div>
        <TextField label="Message" value={form.message} onChange={set('message')} rows={4} wide />
        <div className="flex md:col-span-2 sm:justify-end">
          <button type="submit" disabled={sending} className={`${BUTTON_PRIMARY} w-full sm:w-auto`}>
            {sending ? 'Sending...' : `Book ${brandKit.displayName}`}
          </button>
        </div>
      </form>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2" noValidate>
      <TextField label="Brand / Agency name" value={form.brandName} onChange={set('brandName')} error={errors.brandName} />
      <TextField label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} />
      <TextField label="Phone" value={form.phone} onChange={set('phone')} />
      <TextField label="Campaign type" value={form.campaignType} onChange={set('campaignType')} placeholder="e.g. Instagram Reel, TikTok Series, Brand Ambassador" error={errors.campaignType} />
      <TextField label="Deliverables needed" value={form.deliverables} onChange={set('deliverables')} placeholder="e.g. 3 Reels, 2 Stories, 1 Bio link" error={errors.deliverables} />
      <TextField label="Campaign timeline" value={form.campaignTimeline} onChange={set('campaignTimeline')} placeholder="e.g. 2 weeks, 1 month" error={errors.campaignTimeline} />
      <div className="grid grid-cols-[minmax(0,1fr)_120px] gap-3">
        <TextField label="Budget / offer" type="number" value={form.budget} onChange={set('budget')} />
        <TextField label="Currency" value={form.currency} onChange={set('currency')} options={CURRENCIES} />
      </div>
      <TextField label="Message" value={form.message} onChange={set('message')} rows={4} wide />
      <div className="flex md:col-span-2 sm:justify-end">
        <button type="submit" disabled={sending} className={`${BUTTON_PRIMARY} w-full sm:w-auto`}>
          {sending ? 'Sending...' : `Book ${brandKit.displayName}`}
        </button>
      </div>
    </form>
  )
}

function Confirmation({ outcome, brandKit, recipientEmail, onReset }) {
  const message =
    outcome === 'sent'
      ? `Booking sent to ${recipientEmail}.`
      : outcome === 'saved'
        ? 'Enquiry received, but the email could not be delivered. It is saved for review.'
        : `Enquiry received by ${brandKit.displayName}.`

  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <h2 className="font-display text-lg font-semibold text-white">Thank you</h2>
      <p className="text-sm text-zinc-300">{message}</p>
      <button type="button" onClick={onReset} className={BUTTON_GHOST}>
        Send another enquiry
      </button>
    </div>
  )
}

export default function PublicCard({ username: routeUsername } = {}) {
  const { username: paramUsername } = useParams()
  const username = routeUsername || paramUsername || 'byom'
  const { settings, adminCard } = useAdmin()
  const { currentUser } = useAuth()
  const [outcome, setOutcome] = useState(null)
  const [formKey, setFormKey] = useState(0)
  const [lookup, setLookup] = useState({ slug: null, owner: null })
  const [pressFolders, setPressFolders] = useState([])
  const [upcomingCount, setUpcomingCount] = useState(0)

  const slug = normalizeSlug(username)
  const isOfficial = slug === 'byom' || slug === adminCard.slug

  // The official card comes from admin settings. Any other card is looked up by username.
  useEffect(() => {
    if (isOfficial) return undefined
    let cancelled = false
    fetchCardOwner(slug).then((result) => {
      if (!cancelled) setLookup({ slug, owner: result })
    })
    return () => {
      cancelled = true
    }
  }, [slug, isOfficial])

  const lookedUp = !isOfficial && lookup.slug === slug
  const fetchedOwner = lookedUp ? lookup.owner : null
  const ownerId = fetchedOwner?.id ?? null

  useEffect(() => {
    if (!ownerId) {
      setPressFolders([])
      return undefined
    }
    let cancelled = false
    fetchPublicPressFolders(ownerId).then((folders) => {
      if (!cancelled) setPressFolders(folders)
    })
    return () => {
      cancelled = true
    }
  }, [ownerId])

  useEffect(() => {
    if (!ownerId) return undefined
    let cancelled = false
    fetchUpcomingGigCount(ownerId).then((count) => {
      if (!cancelled) setUpcomingCount(count)
    })
    return () => {
      cancelled = true
    }
  }, [ownerId])

  const media = useCardMedia(ownerId)
  const owner = isOfficial
    ? {
        ...toAdminCardOwner(adminCard),
        brandKit: {
          ...toAdminCardOwner(adminCard).brandKit,
          displayName: 'B.Y.O.M',
          username: 'byom',
          tagline: 'Be Your Own Manager · Artist & Creator Hub',
          bio: 'B.Y.O.M (Be Your Own Manager) gives artists, DJs and creators the tools to manage their creative careers with confidence. Build a live Talent Card, organize bookings and campaigns, track invoices and revenue, and share a polished media kit with the people who book and support your work.',
        },
      }
    : fetchedOwner
  const isDJ = !owner || owner.accountType === 'dj'

  if (!isOfficial && !lookedUp) return <div className="min-h-screen bg-[var(--app-bg)]" />
  if (!owner) {
    return <CardMessage title="Card not found" body={`No booking card exists at /card/${username}.`} />
  }
  if (isOfficial && !adminCard.cardVisible) {
    return <CardMessage title="Card not public" body="The official B.Y.O.M card is currently hidden." />
  }
  if (!settings.toggles.publicCards) {
    return <CardMessage title="Cards are paused" body="Public booking cards are temporarily offline." />
  }

  const { brandKit } = owner
  const recipientEmail = brandKit.bookingEmail?.trim() || owner.email || ''
  const cardVisibility = owner.cardVisibility
  const featuredMixes = isOfficial ? [] : (media?.youtubeMixes ?? []).filter((mix) => mix.featured)
  const supportContact = isOfficial && adminCard.sections.supportContact

  const handleReset = () => {
    setOutcome(null)
    setFormKey((key) => key + 1)
  }

  return (
    <div className="min-h-screen bg-[var(--app-bg)] px-4 pb-6 pt-16 sm:px-6 sm:pb-10 md:pb-16">
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <CardProfile
          owner={owner}
          upcomingCount={upcomingCount}
          featuredMixes={featuredMixes}
          roleLabel={isOfficial ? 'Official' : undefined}
          hasPressLink={hasPressKitContent(media)}
        />

        {isOfficial && (
          <section className="glass rounded-3xl p-6 md:p-8">
            <p className="text-[10px] font-medium tracking-[0.2em] text-zinc-500 uppercase">Be Your Own Manager</p>
            <h2 className="mt-3 font-display text-lg font-semibold text-white">A hub for the work behind your creative career.</h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">BYOM brings your bookings, campaigns, invoices, revenue, networking and press materials into one practical workspace. Your public Talent Card gives promoters, brands and collaborators one link to learn about your work and get in touch.</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {['Bookings & campaign planning', 'Invoices and revenue tracking', 'Press media and shareable Talent Cards'].map((item) => <div key={item} className="rounded-xl border border-white/10 bg-white/[0.03] p-3 text-xs text-zinc-300">{item}</div>)}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/signup" className={BUTTON_PRIMARY}>Create your BYOM account</Link>
              {currentUser ? <Link to="/overview/home" className={BUTTON_GHOST}>Go to your dashboard</Link> : <Link to="/login" className={BUTTON_GHOST}>Sign in</Link>}
              <Link to="/#features" className={BUTTON_GHOST}>Platform features</Link>
            </div>
          </section>
        )}

        {!isOfficial && <CardDownloads owner={owner} media={media} />}

        {pressFolders.length > 0 && <CardPressFolders owner={owner} folders={pressFolders} />}

        {supportContact && (
          <section className="glass rounded-3xl p-6 md:p-8">
            <h2 className="mb-2 font-display text-lg font-semibold text-white">Support & partnerships</h2>
            <p className="text-sm text-zinc-400">
              For platform support, partnership or press enquiries, email{' '}
              <a href={`mailto:${brandKit.bookingEmail}`} className="text-white underline hover:text-zinc-200">
                {brandKit.bookingEmail}
              </a>
            </p>
          </section>
        )}

        {cardVisibility.bookingForm && (
          <section className="glass rounded-3xl p-6 md:p-8">
            <h2 className="mb-5 font-display text-lg font-semibold text-white">{isDJ ? 'Booking enquiry' : 'Campaign enquiry'}</h2>
            {outcome ? (
              <Confirmation outcome={outcome} brandKit={brandKit} recipientEmail={recipientEmail} onReset={handleReset} />
            ) : (
              <InquiryForm
                key={formKey}
                brandKit={brandKit}
                recipientEmail={recipientEmail}
                ownerId={ownerId}
                isDJ={isDJ}
                onSubmitted={setOutcome}
              />
            )}
          </section>
        )}

        <p className="text-center text-xs text-zinc-600">
          <Link to="/" className="hover:text-zinc-400">
            Powered by B.Y.O.M
          </Link>
        </p>
      </main>
    </div>
  )
}
