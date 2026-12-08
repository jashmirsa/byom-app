import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, Copy, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../../components/PageHeader'
import Segmented from '../../components/Segmented'
import TextField from '../../components/TextField'
import { useNetworking } from '../../context/NetworkingContext'
import { useToast } from '../../context/ToastContext'
import { BUTTON_GHOST, BUTTON_PRIMARY, FIELD_INPUT } from '../../lib/classes'
import { splitList } from '../../lib/media'
import {
  CAMPAIGN_PLATFORMS,
  POST_STATUSES,
  VAULT_KINDS,
  buildMonthGrid,
  checklistPercent,
  isOverdue,
} from '../../lib/networking'
import { toIsoDate } from '../../lib/format'

const TABS = [
  { value: 'campaigns', label: 'Campaigns' },
  { value: 'calendar', label: 'Content Calendar' },
  { value: 'vault', label: 'Caption Vault' },
]
const PLATFORM_OPTIONS = CAMPAIGN_PLATFORMS.map((value) => ({ value, label: value }))
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

// Campaigns: each campaign is a checklist with a progress bar.
function CampaignsPanel() {
  const { notify } = useToast()
  const { socialCampaigns, addCampaign, toggleCampaignStep, addCampaignStep, deleteCampaign } = useNetworking()
  const [title, setTitle] = useState('')
  const [platform, setPlatform] = useState('Instagram')
  const [targetDate, setTargetDate] = useState('')
  const [stepDrafts, setStepDrafts] = useState({})

  const handleAdd = (event) => {
    event.preventDefault()
    if (!title.trim()) {
      notify('Enter a campaign name.', 'error')
      return
    }
    addCampaign({ title: title.trim(), platform, targetDate, checklist: [] })
    setTitle('')
    setTargetDate('')
    notify('Campaign created')
  }

  const handleAddStep = (campaignId) => {
    const label = (stepDrafts[campaignId] ?? '').trim()
    if (!label) return
    addCampaignStep(campaignId, label)
    setStepDrafts((current) => ({ ...current, [campaignId]: '' }))
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleAdd} className="glass grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-[2fr_1fr_1fr_auto] md:items-end">
        <TextField label="Campaign name" value={title} onChange={(event) => setTitle(event.target.value)} />
        <TextField label="Platform" value={platform} onChange={(event) => setPlatform(event.target.value)} options={PLATFORM_OPTIONS} />
        <TextField label="Target date" type="date" value={targetDate} onChange={(event) => setTargetDate(event.target.value)} />
        <button type="submit" className={BUTTON_PRIMARY}>
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          New campaign
        </button>
      </form>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {socialCampaigns.map((campaign) => {
          const percent = checklistPercent(campaign.checklist)
          return (
            <section key={campaign.id} className="glass flex flex-col gap-4 rounded-2xl p-5">
              <header className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-white">{campaign.title}</h2>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {campaign.platform}
                    {campaign.targetDate ? ` · Target ${campaign.targetDate}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteCampaign(campaign.id)}
                  aria-label={`Delete ${campaign.title}`}
                  className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </header>

              <div>
                <div className="mb-1.5 flex justify-between text-xs text-zinc-400">
                  <span>Progress</span>
                  <span>{percent}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-white transition-all" style={{ width: `${percent}%` }} />
                </div>
              </div>

              <ul className="flex flex-col gap-2">
                {campaign.checklist.map((step) => (
                  <li key={step.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm text-zinc-200 hover:bg-white/5">
                      <input
                        type="checkbox"
                        checked={step.done}
                        onChange={() => toggleCampaignStep(campaign.id, step.id)}
                        className="h-4 w-4 accent-white"
                      />
                      <span className={step.done ? 'text-zinc-500 line-through' : ''}>{step.label}</span>
                    </label>
                  </li>
                ))}
              </ul>

              <div className="flex gap-2">
                <input
                  value={stepDrafts[campaign.id] ?? ''}
                  onChange={(event) => setStepDrafts((current) => ({ ...current, [campaign.id]: event.target.value }))}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      handleAddStep(campaign.id)
                    }
                  }}
                  placeholder="Add a checklist step"
                  aria-label={`New step for ${campaign.title}`}
                  className={FIELD_INPUT}
                />
                <button type="button" onClick={() => handleAddStep(campaign.id)} className={BUTTON_GHOST}>
                  Add
                </button>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}

// Calendar: a month grid of posts. Status changes from the list below the grid.
function CalendarPanel() {
  const { notify } = useToast()
  const { contentCalendar, addPost, setPostStatus, deletePost } = useNetworking()
  const [today] = useState(() => new Date())
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [title, setTitle] = useState('')
  const [platform, setPlatform] = useState('Instagram')
  const [date, setDate] = useState(toIsoDate(today))
  const [status, setStatus] = useState('Idea')

  const grid = useMemo(() => buildMonthGrid(cursor.getFullYear(), cursor.getMonth()), [cursor])
  const postsByDate = useMemo(() => {
    const map = new Map()
    contentCalendar.forEach((post) => map.set(post.date, [...(map.get(post.date) ?? []), post]))
    return map
  }, [contentCalendar])
  const monthPosts = useMemo(
    () =>
      contentCalendar
        .filter((post) => post.date.slice(0, 7) === toIsoDate(cursor).slice(0, 7))
        .sort((a, b) => a.date.localeCompare(b.date)),
    [contentCalendar, cursor],
  )

  const monthLabel = cursor.toLocaleDateString('en-ZA', { month: 'long', year: 'numeric' })
  const shiftMonth = (offset) => setCursor((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))

  const handleAdd = (event) => {
    event.preventDefault()
    if (!title.trim() || !date) {
      notify('Add a title and a date.', 'error')
      return
    }
    addPost({ title: title.trim(), platform, date, status })
    setTitle('')
    notify('Post added to calendar')
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleAdd} className="glass grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_auto] xl:items-end">
        <TextField label="Post title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <TextField label="Platform" value={platform} onChange={(event) => setPlatform(event.target.value)} options={CAMPAIGN_PLATFORMS} />
        <TextField label="Date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        <TextField label="Status" value={status} onChange={(event) => setStatus(event.target.value)} options={POST_STATUSES} />
        <button type="submit" className={BUTTON_PRIMARY}>
          <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          Add post
        </button>
      </form>

      <section className="glass rounded-2xl p-5">
        <header className="mb-4 flex items-center justify-between">
          <button type="button" onClick={() => shiftMonth(-1)} aria-label="Previous month" className="rounded-lg p-2 text-zinc-300 hover:bg-white/10">
            <ChevronLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <h2 className="text-sm font-semibold text-white">{monthLabel}</h2>
          <button type="button" onClick={() => shiftMonth(1)} aria-label="Next month" className="rounded-lg p-2 text-zinc-300 hover:bg-white/10">
            <ChevronRight className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </header>
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-white/10 bg-white/10 text-xs">
          {WEEKDAYS.map((day) => (
            <div key={day} className="bg-zinc-950 px-2 py-2 text-center text-zinc-400">
              {day}
            </div>
          ))}
          {grid.map((cell) => {
            const posts = postsByDate.get(cell.iso) ?? []
            const isToday = cell.iso === toIsoDate(today)
            return (
              <div key={cell.iso} className={`flex min-h-24 flex-col gap-1 bg-zinc-950 p-2 ${cell.inMonth ? '' : 'opacity-40'}`}>
                <span className={`text-[11px] ${isToday ? 'font-semibold text-white' : 'text-zinc-400'}`}>{cell.day}</span>
                {posts.map((post) => (
                  <span key={post.id} className="truncate rounded-md bg-white/10 px-1.5 py-0.5 text-[11px] text-zinc-200" title={`${post.title} (${post.status})`}>
                    {post.title}
                  </span>
                ))}
              </div>
            )
          })}
        </div>
      </section>

      <section className="glass flex flex-col gap-3 rounded-2xl p-5">
        <h2 className="text-xs font-semibold tracking-[0.14em] text-zinc-300 uppercase">Posts this month</h2>
        {monthPosts.length === 0 ? (
          <p className="text-sm text-zinc-400">No posts this month.</p>
        ) : (
          monthPosts.map((post) => (
            <div key={post.id} className="flex flex-col gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-3 md:flex-row md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-white">{post.title}</p>
                <p className="mt-0.5 text-xs text-zinc-400">
                  {post.date} · {post.platform}
                  {isOverdue(post.date) && post.status !== 'Posted' ? ' · Past date' : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Status for ${post.title}`}
                  value={post.status}
                  onChange={(event) => setPostStatus(post.id, event.target.value)}
                  className={FIELD_INPUT}
                >
                  {POST_STATUSES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => deletePost(post.id)}
                  aria-label={`Delete ${post.title}`}
                  className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))
        )}
      </section>
    </div>
  )
}

// Vault: reusable captions, hashtag sets, and links with one-click copy.
function VaultPanel() {
  const { notify } = useToast()
  const { contentVault, addVaultItem, deleteVaultItem } = useNetworking()
  const [kind, setKind] = useState('Caption')
  const [title, setTitle] = useState('')
  const [value, setValue] = useState('')
  const [tags, setTags] = useState('')

  const handleAdd = (event) => {
    event.preventDefault()
    if (!title.trim() || !value.trim()) {
      notify('Add a title and content.', 'error')
      return
    }
    addVaultItem({ kind, title: title.trim(), value: value.trim(), tags: splitList(tags) })
    setTitle('')
    setValue('')
    setTags('')
    notify('Saved to Caption Vault')
  }

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text)
      notify('Copied to clipboard')
    } catch {
      notify('Could not copy. Select the text and copy it manually.', 'error')
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleAdd} className="glass grid grid-cols-1 gap-4 rounded-2xl p-5 md:grid-cols-2">
        <TextField label="Type" value={kind} onChange={(event) => setKind(event.target.value)} options={VAULT_KINDS} />
        <TextField label="Title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <TextField label={kind === 'Link' ? 'URL' : 'Content'} value={value} onChange={(event) => setValue(event.target.value)} rows={3} wide />
        <TextField label="Tags (comma separated)" value={tags} onChange={(event) => setTags(event.target.value)} />
        <div className="flex items-end justify-end">
          <button type="submit" className={BUTTON_PRIMARY}>
            <Plus className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            Save to vault
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {contentVault.map((item) => (
          <article key={item.id} className="glass flex flex-col gap-3 rounded-2xl p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] tracking-[0.14em] text-zinc-400 uppercase">{item.kind}</span>
                <h3 className="truncate text-sm font-semibold text-white">{item.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => deleteVaultItem(item.id)}
                aria-label={`Delete ${item.title}`}
                className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
            <p className="line-clamp-4 text-xs leading-relaxed break-words text-zinc-300">{item.value}</p>
            {item.tags?.length > 0 && <p className="text-[11px] text-zinc-500">{item.tags.map((tag) => `#${tag}`).join(' ')}</p>}
            <button type="button" onClick={() => copy(item.value)} className={`${BUTTON_GHOST} mt-auto self-start`}>
              <Copy className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              Copy
            </button>
          </article>
        ))}
      </div>
      {contentVault.length === 0 && <p className="text-sm text-zinc-400">Your vault is empty. Save captions, hashtags, or links above.</p>}
    </div>
  )
}

export default function SocialTools() {
  const [tab, setTab] = useState('campaigns')

  return (
    <>
      <PageHeader
        eyebrow="Networking"
        title="Social Media Tools"
        description="Plan campaigns, schedule posts, and keep your best captions and hashtags ready to use."
      />

      <div className="mb-6">
        <Segmented label="Social tools" options={TABS} value={tab} onChange={setTab} />
      </div>

      {tab === 'campaigns' && <CampaignsPanel />}
      {tab === 'calendar' && <CalendarPanel />}
      {tab === 'vault' && <VaultPanel />}
    </>
  )
}
