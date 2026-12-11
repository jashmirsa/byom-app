// BYOM DJ Studio renderer: deck, Web Audio playback, waveforms, library, and inspector.
// Classic script (the plugin CSP blocks inline and module scripts). Requires analysis.js (window.DJAnalysis).
(function () {
  'use strict'

  const $ = (id) => document.getElementById(id)
  const ZOOM_SECONDS = [4, 6, 8, 12, 16, 24, 32, 48]
  const LOOP_SIZES = [0.5, 1, 2, 4, 8, 16, 32]
  const LOOP_LABELS = ['1/2', '1', '2', '4', '8', '16', '32']
  const CUE_LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']
  const CUE_COLORS = ['#ef4444', '#f59e0b', '#10b981', '#38bdf8', '#a78bfa', '#f472b6', '#facc15', '#34d399']
  const CAMELOT = [
    ['1A', 'Abm'], ['1B', 'B'], ['2A', 'Ebm'], ['2B', 'F#'], ['3A', 'Bbm'], ['3B', 'Db'],
    ['4A', 'Fm'], ['4B', 'Ab'], ['5A', 'Cm'], ['5B', 'Eb'], ['6A', 'Gm'], ['6B', 'Bb'],
    ['7A', 'Dm'], ['7B', 'F'], ['8A', 'Am'], ['8B', 'C'], ['9A', 'Em'], ['9B', 'G'],
    ['10A', 'Bm'], ['10B', 'D'], ['11A', 'F#m'], ['11B', 'A'], ['12A', 'C#m'], ['12B', 'E'],
  ]
  const MODE_NOTES = {
    'CREATE DJ EDIT': 'Trim and extend overlays update live on the waveform.',
    'SET CUE / LOOP': 'Click the main waveform to set the trim point.',
    'FADE CURVE': 'Shapes the intro fade-in and outro loop crossfades on render.',
  }
  const FADE_CURVES = ['Linear', 'Exponential', 'S-Curve']
  const SEED_OPTIONS = [4, 8, 16]
  const SAVE_DEBOUNCE_MS = 600
  const EXTEND_OPTIONS = [
    { bars: 0, label: 'OFF' },
    { bars: 8, label: '+8 Bars' },
    { bars: 16, label: '+16 Bars Loop' },
    { bars: 32, label: '+32 Bars Loop' },
  ]
  const AUDIO_FILE = /\.(mp3|wav|aiff?|flac|m4a)$/i
  const ICONS = {
    music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    right: '<path d="M9 6l6 6-6 6"/>',
    usb: '<path d="M12 2v14"/><circle cx="12" cy="20" r="2"/><path d="M8 6h8l-4-4z"/>',
    gig: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    layers: '<path d="M12 2 2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/>',
    sync: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    export: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  }

  const state = {
    tracks: [],
    containers: new Map(),
    gigs: [],
    nav: 'collection',
    open: { playlists: true, gigs: true, customs: true, folders: true, devices: true },
    search: '',
    genre: '',
    view: 'list',
    selectedId: null,
    zoomIndex: 3,
    quantize: true,
    master: true,
    showRemaining: true,
    mode: 'CREATE DJ EDIT',
    fadeCurve: 'S-Curve',
    seedBars: 4,
    tab: 'edit',
    pitch: 0,
    link: false,
    rec: false,
    sync: false,
    gigPickId: null,
    newPlaylistOpen: false,
  }
  const deck = { track: null, playing: false, source: null, anchorCtx: 0, anchorPos: 0, pausedPos: 0 }
  const overview = { key: '', low: null, mid: null, high: null }

  // ---------- desktop bridge (USB, file scan, render save and export run in Electron main via the host page) ----------
  const hostCalls = new Map()
  let usbDrives = []

  function isDesktopHost() {
    return window.parent !== window
  }

  function callHost(method, args, transfer) {
    if (!isDesktopHost()) return Promise.reject(new Error('Desktop features need the BYOM desktop app.'))
    const requestId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
    return new Promise((resolve, reject) => {
      hostCalls.set(requestId, { resolve, reject })
      window.parent.postMessage({ type: 'byom-dj:invoke', requestId, method, args }, '*', transfer || [])
    })
  }

  const CAMELOT_MAJOR = ['8B', '3B', '10B', '5B', '12B', '7B', '2B', '9B', '4B', '11B', '6B', '1B']
  const CAMELOT_MINOR = ['5A', '12A', '7A', '2A', '9A', '4A', '11A', '6A', '1A', '8A', '3A', '10A']
  const PITCH_CLASS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }

  // Converts names such as "Am", "F# minor" or "Db" to Camelot codes. Codes already in Camelot form pass through.
  function toCamelot(raw) {
    if (!raw) return null
    const text = String(raw).trim()
    if (/^\d{1,2}[AB]$/i.test(text)) return text.toUpperCase()
    const match = text.replace(/\s+/g, '').match(/^([A-Ga-g])([#b♯♭]?)(m|min|minor)?/)
    if (!match) return null
    const shift = /[#♯]/.test(match[2]) ? 1 : /[b♭]/.test(match[2]) ? -1 : 0
    const pitch = (PITCH_CLASS[match[1].toUpperCase()] + shift + 12) % 12
    return match[3] ? CAMELOT_MINOR[pitch] : CAMELOT_MAJOR[pitch]
  }

  function sliceChannels(buffer, startSec, endSec) {
    const sr = buffer.sampleRate
    const start = Math.max(0, Math.round(startSec * sr))
    const end = Math.max(start, Math.min(buffer.length, Math.round(endSec * sr)))
    const out = []
    for (let c = 0; c < buffer.numberOfChannels; c++) out.push(buffer.getChannelData(c).slice(start, end))
    return out
  }

  // Maps a linear position t (0..1) through the selected fade curve. Linear keeps the original equal-power ramp.
  function curveGain(t, curve) {
    if (curve === 'Exponential') return t * t
    if (curve === 'S-Curve') return (1 - Math.cos(Math.PI * t)) / 2
    return t
  }

  // Equal-power pair for a crossfade at position t: incoming² + outgoing² stays 1 for every curve.
  function fadeGains(t, curve) {
    const shaped = curveGain(t, curve) * (Math.PI / 2)
    return { incoming: Math.sin(shaped), outgoing: Math.cos(shaped) }
  }

  // Fade-in from silence to remove clicks at the new start point.
  function applyFadeIn(channel, frames, curve) {
    const length = Math.min(frames, channel.length)
    for (let i = 0; i < length; i++) channel[i] *= fadeGains(i / length, curve).incoming
  }

  // Appends loop frames built from the last `seedFrames` of the body. Each seam uses a 15 ms crossfade shaped by the fade curve.
  function appendLoop(channels, seedFrames, extraFrames, sampleRate, curve) {
    const bodyLength = channels[0].length
    const seed = Math.min(seedFrames, bodyLength)
    const seedStart = bodyLength - seed
    const xfade = Math.min(Math.round(0.015 * sampleRate), Math.floor(seed / 2))
    return channels.map((source) => {
      const out = new Float32Array(bodyLength + extraFrames)
      out.set(source)
      for (let i = 0; i < extraFrames; i++) {
        const pos = i % seed
        let sample = source[seedStart + pos]
        if (xfade > 0 && pos < xfade) {
          const gains = fadeGains(pos / xfade, curve)
          const outgoing = source[seedStart + seed - xfade + pos]
          sample = outgoing * gains.outgoing + sample * gains.incoming
        }
        out[bodyLength + i] = sample
      }
      return out
    })
  }

  // 24-bit PCM WAV encoder for rendered edits and transcoded exports.
  function encodeWav24(channels, sampleRate) {
    const channelCount = channels.length
    const frames = channelCount ? channels[0].length : 0
    const dataSize = frames * channelCount * 3
    const buffer = new ArrayBuffer(44 + dataSize)
    const view = new DataView(buffer)
    const bytes = new Uint8Array(buffer)
    const text = (offset, value) => {
      for (let i = 0; i < value.length; i++) bytes[offset + i] = value.charCodeAt(i)
    }
    text(0, 'RIFF')
    view.setUint32(4, 36 + dataSize, true)
    text(8, 'WAVE')
    text(12, 'fmt ')
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, channelCount, true)
    view.setUint32(24, sampleRate, true)
    view.setUint32(28, sampleRate * channelCount * 3, true)
    view.setUint16(32, channelCount * 3, true)
    view.setUint16(34, 24, true)
    text(36, 'data')
    view.setUint32(40, dataSize, true)
    let offset = 44
    for (let i = 0; i < frames; i++) {
      for (let c = 0; c < channelCount; c++) {
        const sample = Math.max(-1, Math.min(1, channels[c][i]))
        const value = Math.round(sample < 0 ? sample * 8388608 : sample * 8388607)
        const unsigned = value < 0 ? value + 16777216 : value
        bytes[offset] = unsigned & 0xff
        bytes[offset + 1] = (unsigned >> 8) & 0xff
        bytes[offset + 2] = (unsigned >> 16) & 0xff
        offset += 3
      }
    }
    return buffer
  }
  let ctx = null
  let masterGain = null
  let toastTimer = 0

  // ---------- helpers ----------

  function svgIcon(name) {
    return `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`
  }

  function el(tag, className, text) {
    const node = document.createElement(tag)
    if (className) node.className = className
    if (text !== undefined) node.textContent = text
    return node
  }

  function pad(n) {
    return String(n).padStart(2, '0')
  }

  function fmtTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '--:--.--'
    const m = Math.floor(sec / 60)
    const s = sec - m * 60
    return `${pad(m)}:${s.toFixed(2).padStart(5, '0')}`
  }

  function fmtClock(sec) {
    if (!Number.isFinite(sec) || sec < 0) return '--:--'
    const total = Math.floor(sec)
    return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`
  }

  function hueFor(text) {
    let h = 0
    for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) % 360
    return h
  }

  function camelotPill(code) {
    const hue = ((parseInt(code, 10) - 1) * 30) % 360
    const pill = el('span', 'camelot', code)
    pill.style.color = `hsl(${hue}, 80%, 66%)`
    return pill
  }

  function harmonicMatch(a, b) {
    if (!a || !b || a === b) return true
    const na = parseInt(a, 10)
    const nb = parseInt(b, 10)
    const sameLetter = a.slice(-1) === b.slice(-1)
    const dist = Math.min(Math.abs(na - nb), 12 - Math.abs(na - nb))
    if (dist === 0) return true
    return dist === 1 && sameLetter
  }

  function beatPeriod(track) {
    return 60 / (track.bpm || 120)
  }

  function barLength(track) {
    return beatPeriod(track) * 4
  }

  function toast(message) {
    let node = document.querySelector('.toast')
    if (!node) {
      node = el('div', 'toast')
      document.body.appendChild(node)
    }
    node.textContent = message
    clearTimeout(toastTimer)
    toastTimer = setTimeout(() => node.remove(), 2800)
  }

  function findTrack(id) {
    return state.tracks.find((track) => track.id === id) || null
  }

  function editStatus(track) {
    if (track.editLabel) return track.editLabel
    const trimmed = track.trimSec > 0
    const extended = track.extendBars > 0
    if (trimmed && extended) return 'DJ EDIT: Trimmed & Extended'
    if (trimmed) return 'DJ EDIT: Trimmed'
    if (extended) return 'DJ EDIT: Extended'
    return 'Original'
  }

  function isEdited(track) {
    return editStatus(track) !== 'Original'
  }

  function ensureContainer(key, label, type) {
    if (!state.containers.has(key)) {
      state.containers.set(key, { key, label, type, trackIds: new Set() })
    }
    return state.containers.get(key)
  }

  // `file` is a browser File (web fallback). `desktop` is a scanned or rendered track from the Electron main process.
  // `saved` restores a persisted track; its fields replace the defaults (see restoreLibrary).
  function makeTrack(file, folder, desktop, saved) {
    const fileName = desktop ? desktop.fileName : file.name
    const base = fileName.replace(/\.[^.]+$/, '')
    const parts = base.split(' - ')
    const tagBpm = desktop && Number(desktop.bpm) > 0 ? Number(desktop.bpm) : null
    const track = {
      id: `trk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      file: file || null,
      desktopId: desktop ? desktop.id : null,
      fileName,
      title: desktop && desktop.title ? desktop.title : parts.length > 1 ? parts.slice(1).join(' - ').trim() : base,
      artist: desktop && desktop.artist ? desktop.artist : parts.length > 1 ? parts[0].trim() : '',
      genre: '',
      rating: 0,
      duration: 0,
      buffer: null,
      peaks: null,
      bucketFrames: 512,
      sampleRate: 44100,
      bpm: tagBpm,
      bpmManual: tagBpm !== null,
      firstBeat: 0,
      gridLocked: false,
      editLabel: null,
      key: toCamelot(desktop && desktop.key),
      cueMain: 0,
      cues: Array(8).fill(null),
      loop: { in: null, out: null, active: false, size: null },
      trimSec: 0,
      extendBars: 0,
      syncedTo: {},
      preview: null,
      missing: false,
    }
    if (saved) {
      Object.assign(track, saved)
      state.tracks.push(track)
      return track
    }
    state.tracks.push(track)
    ensureContainer(`folder:${folder}`, folder, 'folder').trackIds.add(track.id)
    return track
  }

  function importFiles(fileList, fallbackFolder) {
    const files = Array.from(fileList || []).filter((file) => AUDIO_FILE.test(file.name))
    if (!files.length) {
      toast('No supported audio files found (mp3, wav, aiff, flac, m4a)')
      return []
    }
    const added = files.map((file) => {
      const rel = file.webkitRelativePath || ''
      const folder = rel.includes('/') ? rel.split('/')[0] : fallbackFolder
      return makeTrack(file, folder)
    })
    toast(`Added ${files.length} track${files.length === 1 ? '' : 's'} to the library`)
    renderAll()
    return added
  }

  // ---------- library persistence (main process writes userData/dj-studio/library.json) ----------

  const PERSISTED_TRACK_FIELDS = [
    'id', 'desktopId', 'fileName', 'title', 'artist', 'genre', 'rating', 'duration', 'bpm', 'bpmManual',
    'firstBeat', 'gridLocked', 'editLabel', 'key', 'cueMain', 'cues', 'loop', 'trimSec', 'extendBars',
    'syncedTo', 'preview',
  ]
  let libraryReady = false
  let saveTimer = null
  let saveChain = Promise.resolve()

  function serializeTrack(track) {
    const out = {}
    for (const field of PERSISTED_TRACK_FIELDS) out[field] = track[field]
    return out
  }

  // Only desktop tracks are saved; browser-only files have no path the app can reopen.
  function buildLibraryState() {
    const tracks = state.tracks.filter((t) => t.desktopId).map(serializeTrack)
    const ids = new Set(tracks.map((t) => t.id))
    const containers = [...state.containers.values()].map((c) => ({
      key: c.key,
      label: c.label,
      type: c.type,
      trackIds: [...c.trackIds].filter((id) => ids.has(id)),
    }))
    return { tracks, containers, prefs: { fadeCurve: state.fadeCurve, seedBars: state.seedBars } }
  }

  // Tracks whose file is missing still load, flagged, so their cues and playlists survive.
  function restoreLibrary(saved, missingIds) {
    const restored = new Set()
    for (const item of Array.isArray(saved.tracks) ? saved.tracks : []) {
      if (!item || typeof item.id !== 'string' || typeof item.desktopId !== 'string' || typeof item.fileName !== 'string') continue
      const fields = {}
      for (const field of PERSISTED_TRACK_FIELDS) if (field in item) fields[field] = item[field]
      fields.missing = missingIds.has(item.desktopId)
      makeTrack(null, 'Imported', { id: item.desktopId, fileName: item.fileName }, fields)
      restored.add(item.id)
    }
    for (const c of Array.isArray(saved.containers) ? saved.containers : []) {
      if (!c || typeof c.key !== 'string' || typeof c.label !== 'string') continue
      const container = ensureContainer(c.key, c.label, c.type)
      for (const id of Array.isArray(c.trackIds) ? c.trackIds : []) {
        if (restored.has(id)) container.trackIds.add(id)
      }
    }
    const prefs = saved.prefs || {}
    if (FADE_CURVES.includes(prefs.fadeCurve)) state.fadeCurve = prefs.fadeCurve
    if (SEED_OPTIONS.includes(prefs.seedBars)) state.seedBars = prefs.seedBars
  }

  // Saves are enabled only after a successful load, so an unreadable file is never overwritten.
  async function loadSavedLibrary() {
    if (!isDesktopHost()) return
    try {
      const result = await callHost('loadLibrary')
      if (result.error) {
        toast(result.error)
      } else {
        if (result.state) restoreLibrary(result.state, new Set(result.missing || []))
        if (result.missing && result.missing.length) {
          toast(`${result.missing.length} saved track file${result.missing.length === 1 ? ' is' : 's are'} missing from disk`)
        }
        libraryReady = true
      }
    } catch (err) {
      toast(`Could not load the DJ library: ${err.message}`)
    }
    renderAll()
  }

  function saveNow() {
    if (!libraryReady) return
    clearTimeout(saveTimer)
    saveTimer = null
    const payload = buildLibraryState()
    saveChain = saveChain
      .then(() => callHost('saveLibrary', { state: payload }))
      .catch((err) => toast(`Library save failed: ${err.message}`))
  }

  function scheduleSave() {
    if (!libraryReady) return
    clearTimeout(saveTimer)
    saveTimer = setTimeout(saveNow, SAVE_DEBOUNCE_MS)
  }

  // ---------- desktop features: folder scan, USB state, Quick DJ Edit render, device export ----------

  const NATIVE_EXPORT_EXT = new Set(['mp3', 'wav', 'aif', 'aiff'])

  function extOf(name) {
    return (name.split('.').pop() || '').toLowerCase()
  }

  function primaryDrive() {
    return usbDrives[0] || null
  }

  function freeSpaceLabel(drive) {
    return drive && Number.isFinite(drive.freeBytes) ? `${(drive.freeBytes / 1e9).toFixed(1)} GB` : 'n/a'
  }

  async function addMusicFolder() {
    if (!isDesktopHost()) {
      $('folder-input').click()
      return
    }
    try {
      const result = await callHost('pickAndScanFolder')
      if (result.canceled) return
      // Scanned ids are stable per file, so re-scanning a folder skips tracks already in the library.
      const known = new Set(state.tracks.map((t) => t.desktopId).filter(Boolean))
      const fresh = result.tracks.filter((item) => !known.has(item.id))
      for (const item of fresh) makeTrack(null, item.folder || 'Imported', item)
      const skipped = result.tracks.length - fresh.length
      const limit = result.truncated ? ' (folder scan limit reached)' : ''
      const dupes = skipped ? `, ${skipped} already in library` : ''
      toast(`Added ${fresh.length} track${fresh.length === 1 ? '' : 's'}${dupes}${limit}`)
      renderAll()
    } catch (err) {
      toast(`Folder scan failed: ${err.message}`)
    }
  }

  function applyUsb(drives) {
    usbDrives = Array.isArray(drives) ? drives : []
    renderAll()
  }

  async function refreshUsb() {
    if (!isDesktopHost()) return
    try {
      applyUsb(await callHost('listUsbDrives'))
    } catch {
      // Keep the last known drive list if the lookup fails.
    }
  }

  async function trackBytes(track) {
    if (track.file) return track.file.arrayBuffer()
    // Desktop tracks stream through byom-media (CORS-enabled in main); IPC readTrack is the fallback.
    try {
      const response = await fetch(`byom-media://track/${encodeURIComponent(track.desktopId)}`)
      if (response.ok) return response.arrayBuffer()
    } catch {
      // Media scheme unavailable; use the IPC path below.
    }
    return callHost('readTrack', track.desktopId)
  }

  // Resamples channel data with an OfflineAudioContext (used to reach the 44.1 kHz CDJ target).
  async function toRate(channels, fromRate, toSampleRate) {
    if (fromRate === toSampleRate) return { channels, sampleRate: fromRate }
    const frames = channels[0].length
    const source = new AudioBuffer({ numberOfChannels: channels.length, length: frames, sampleRate: fromRate })
    channels.forEach((data, i) => source.copyToChannel(data, i))
    const offline = new OfflineAudioContext(channels.length, Math.ceil((frames * toSampleRate) / fromRate), toSampleRate)
    const node = offline.createBufferSource()
    node.buffer = source
    node.connect(offline.destination)
    node.start()
    const out = await offline.startRendering()
    const resampled = []
    for (let c = 0; c < out.numberOfChannels; c++) resampled.push(out.getChannelData(c))
    return { channels: resampled, sampleRate: toSampleRate }
  }

  // Decodes any supported file and returns 24-bit 44.1 kHz WAV bytes for CDJ and Serato playback.
  async function transcodeToWav24(track) {
    const decoded = await ensureCtx().decodeAudioData(await trackBytes(track))
    const channels = sliceChannels(decoded, 0, decoded.duration)
    const out = await toRate(channels, decoded.sampleRate, 44100)
    return encodeWav24(out.channels, out.sampleRate)
  }

  // Quick DJ Edit: beat-snapped trim, optional seamless outro loop, cue shift, then save as a new library track.
  async function renderDjEdit() {
    const track = deck.track
    if (!track || !track.buffer) return toast('Load a track first')
    if (!(track.trimSec > 0) && !(track.extendBars > 0)) return toast('Set a trim or an outro extension first')
    if (!isDesktopHost()) return toast('Rendering needs the BYOM desktop app')

    const btn = $('render-btn')
    const label = btn.textContent
    btn.disabled = true
    btn.textContent = 'RENDERING...'
    try {
      const sr = track.buffer.sampleRate
      const period = beatPeriod(track)
      const barLen = barLength(track)
      const onGrid = (t) => track.firstBeat + Math.round((t - track.firstBeat) / period) * period
      const trimStart = track.trimSec > 0 ? Math.max(0, onGrid(track.trimSec)) : 0
      let bodyEnd = track.duration
      if (track.extendBars > 0) {
        bodyEnd = track.firstBeat + Math.floor((track.duration - track.firstBeat) / barLen) * barLen
      }
      if (bodyEnd - trimStart < barLen) throw new Error('Not enough audio left after the trim.')

      let channels = sliceChannels(track.buffer, trimStart, bodyEnd)
      if (track.extendBars > 0) {
        // The outro loop repeats the last seed bars (4, 8 or 16, capped by the extension length) out to the requested length.
        const seedBars = Math.min(state.seedBars, track.extendBars)
        const seedFrames = Math.round(seedBars * barLen * sr)
        const extraFrames = Math.round(track.extendBars * barLen * sr)
        channels = appendLoop(channels, seedFrames, extraFrames, sr, state.fadeCurve)
      }
      const fadeFrames = Math.round(0.01 * sr)
      for (const channel of channels) applyFadeIn(channel, fadeFrames, state.fadeCurve)

      const out = await toRate(channels, sr, 44100)
      const bytes = encodeWav24(out.channels, out.sampleRate)
      const title = `${track.title} [BYOM DJ Edit]`
      const saved = await callHost('saveRender', { fileName: `${title}.wav`, bytes }, [bytes])

      const edit = makeTrack(null, 'BYOM DJ Edits', {
        id: saved.id,
        fileName: saved.fileName,
        title,
        artist: track.artist,
        bpm: track.bpm,
        key: track.key,
      })
      edit.genre = track.genre
      edit.rating = track.rating
      edit.duration = out.channels[0].length / out.sampleRate
      edit.cues = track.cues.map((cue) => (cue !== null && cue >= trimStart ? cue - trimStart : null))
      edit.firstBeat = ((track.firstBeat - trimStart) % period + period) % period
      edit.gridLocked = true
      const labels = []
      if (track.trimSec > 0) labels.push('Trimmed')
      if (track.extendBars > 0) labels.push('Extended')
      edit.editLabel = `DJ EDIT: ${labels.join(' & ')}`
      renderAll()
      toast(`Saved "${title}" to BYOM DJ Edits`)
    } catch (err) {
      toast(`Render failed: ${err.message}`)
    } finally {
      btn.textContent = label
      btn.disabled = !deck.track
    }
  }

  // Analysis fills the waveform preview, BPM, key and beatgrid that the USB library index needs.
  const PREVIEW_COLUMNS = 400

  // Each preview byte: bits 0-4 are the column height (0-31), bits 5-7 the high-band brightness (0-7). Peaks are 0..1.
  function buildPreview(peaks) {
    if (!peaks || !peaks.low || !peaks.low.length) return null
    const { low, mid, high } = peaks
    const total = low.length
    const columns = []
    for (let col = 0; col < PREVIEW_COLUMNS; col++) {
      const start = Math.floor((col * total) / PREVIEW_COLUMNS)
      const end = Math.min(total, Math.max(start + 1, Math.floor(((col + 1) * total) / PREVIEW_COLUMNS)))
      let height = 0
      let brightness = 0
      for (let i = start; i < end; i++) {
        height = Math.max(height, low[i], mid[i] || 0, high[i] || 0)
        brightness = Math.max(brightness, high[i] || 0)
      }
      const h = Math.min(31, Math.round(Math.min(1, height) * 31))
      const w = Math.min(7, Math.round(Math.min(1, brightness) * 7))
      columns.push((w << 5) | h)
    }
    return columns
  }

  // A manual BPM and a user-adjusted grid are kept; analysis only fills what is still automatic.
  function applyAnalysis(track, buffer) {
    const analysis = window.DJAnalysis.analyzeBuffer(buffer)
    track.peaks = analysis.peaks
    track.bucketFrames = analysis.bucketFrames
    track.sampleRate = analysis.sampleRate
    track.duration = analysis.duration
    if (!track.bpmManual) track.bpm = analysis.bpm
    if (!track.gridLocked) track.firstBeat = analysis.beatOffset
    track.preview = buildPreview(analysis.peaks)
  }

  // Tracks with a saved preview are not decoded again. Otherwise the buffer is decoded once and dropped after analysis.
  async function ensureAnalysis(track) {
    if (track.preview) return
    const buffer = track.buffer || (await ensureCtx().decodeAudioData(await trackBytes(track)))
    applyAnalysis(track, buffer)
  }

  let exportBusy = false

  function cuesFor(track) {
    return track.cues.map((sec, num) => (sec === null ? null : { num, sec })).filter(Boolean)
  }

  function libraryEntry(track, relPath) {
    return {
      relPath,
      title: track.title,
      artist: track.artist,
      album: '',
      genre: track.genre,
      rating: track.rating,
      bpm: track.bpm || 0,
      key: track.key || '',
      durationSec: track.duration,
      firstBeat: track.firstBeat,
      cues: cuesFor(track),
      preview: track.preview || [],
    }
  }

  function seratoPayload(track) {
    return {
      bpm: track.bpm || 0,
      firstBeat: track.firstBeat,
      durationSec: track.duration,
      cues: cuesFor(track),
      preview: track.preview || [],
    }
  }

  // Native CDJ formats are copied as-is (Serato tags added to the USB copy); other formats are transcoded to 24-bit WAV.
  async function copyTrackToDrive(drive, track) {
    const ext = extOf(track.fileName)
    const folder = track.artist || 'Unknown Artist'
    const serato = seratoPayload(track)
    if (NATIVE_EXPORT_EXT.has(ext) && track.desktopId) {
      return callHost('exportCopyTrack', {
        driveId: drive.id, folder, fileName: track.fileName, sourceId: track.desktopId, serato,
      })
    }
    if (NATIVE_EXPORT_EXT.has(ext)) {
      const bytes = await trackBytes(track)
      return callHost('exportCopyTrack', {
        driveId: drive.id, folder, fileName: track.fileName, bytes, serato,
      }, [bytes])
    }
    const bytes = await transcodeToWav24(track)
    const wavName = `${track.fileName.replace(/\.[^.]+$/, '')}.wav`
    return callHost('exportCopyTrack', {
      driveId: drive.id, folder, fileName: wavName, bytes, serato,
    }, [bytes])
  }

  // Writes the library index (XML, export.pdb, ANLZ, crates) for every track synced to this drive.
  async function writeDriveLibrary(drive) {
    const synced = state.tracks.filter((t) => t.syncedTo[drive.id])
    const byId = new Map(synced.map((t) => [t.id, t]))
    const relOf = (track) => track.syncedTo[drive.id]
    const playlists = [...state.containers.values()]
      .filter((c) => c.type === 'playlist' || c.type === 'gig')
      .map((c) => ({
        name: c.label,
        relPaths: [...c.trackIds].map((id) => byId.get(id)).filter(Boolean).map(relOf),
      }))
    playlists.push({ name: 'My DJ Edits / Trims', relPaths: synced.filter(isEdited).map(relOf) })
    await callHost('exportWriteLibrary', {
      driveId: drive.id,
      tracks: synced.map((t) => libraryEntry(t, relOf(t))),
      playlists,
    })
  }

  // Copies tracks to a USB drive one at a time, then rewrites the library index once. Used by the export button and drag-to-drive.
  async function exportTracksTo(drive, list) {
    if (!drive) return toast('Connect a USB drive to export')
    if (!isDesktopHost()) return toast('Export needs the BYOM desktop app')
    if (exportBusy) return toast('An export is already running')
    const tracks = list.filter(Boolean)
    if (!tracks.length) return toast('No tracks to export')

    exportBusy = true
    const btn = $('export-btn')
    btn.disabled = true
    let copied = 0
    let failed = 0
    let firstError = ''
    try {
      for (const track of tracks) {
        if (track.missing) {
          failed += 1
          if (!firstError) firstError = `${track.title} is missing on disk`
          continue
        }
        try {
          await ensureAnalysis(track)
          const copy = await copyTrackToDrive(drive, track)
          track.syncedTo[drive.id] = copy.relPath
          copied += 1
        } catch (err) {
          failed += 1
          if (!firstError) firstError = err.message
          if (/free space/i.test(err.message)) break
        }
      }
      if (copied) await writeDriveLibrary(drive)
      await refreshUsb()
      const summary = `Exported ${copied} track${copied === 1 ? '' : 's'} to ${drive.name}`
      toast(failed ? `${summary}, ${failed} failed: ${firstError}` : summary)
    } catch (err) {
      toast(`Export failed: ${err.message}`)
    } finally {
      exportBusy = false
      btn.disabled = false
      renderAll()
    }
  }

  // ---------- audio engine ----------

  function ensureCtx() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)()
      masterGain = ctx.createGain()
      masterGain.gain.value = state.master ? 1 : 0
      masterGain.connect(ctx.destination)
      $('engine-info').textContent = `${(ctx.sampleRate / 1000).toFixed(1)} kHz output, Web Audio`
    }
    if (ctx.state !== 'running') ctx.resume()
    return ctx
  }

  function rateNow() {
    return 1 + state.pitch / 100
  }

  function loopActive(track) {
    const L = track.loop
    return L.active && L.in !== null && L.out !== null && L.out > L.in
  }

  function currentPos() {
    const track = deck.track
    if (!track) return 0
    if (!deck.playing || !ctx) return deck.pausedPos
    let p = deck.anchorPos + (ctx.currentTime - deck.anchorCtx) * rateNow()
    if (loopActive(track) && p >= track.loop.out) {
      const len = track.loop.out - track.loop.in
      p = track.loop.in + ((p - track.loop.in) % len)
    }
    return Math.min(p, track.duration)
  }

  function stopSource() {
    const source = deck.source
    deck.source = null
    if (source) {
      try {
        source.stop()
      } catch {
        // Source already stopped.
      }
    }
  }

  function startAt(pos) {
    const track = deck.track
    if (!track || !track.buffer) return
    const audio = ensureCtx()
    stopSource()
    const source = audio.createBufferSource()
    source.buffer = track.buffer
    source.playbackRate.value = rateNow()
    let start = pos
    if (loopActive(track)) {
      const len = track.loop.out - track.loop.in
      source.loop = true
      source.loopStart = track.loop.in
      source.loopEnd = track.loop.out
      if (start >= track.loop.out) start = track.loop.in + ((start - track.loop.in) % len)
    }
    source.connect(masterGain)
    source.onended = () => {
      if (deck.source !== source) return
      deck.source = null
      deck.playing = false
      deck.pausedPos = track.duration
      renderTransport()
    }
    deck.anchorCtx = audio.currentTime
    deck.anchorPos = start
    deck.playing = true
    deck.source = source
    source.start(0, Math.max(0, Math.min(start, track.duration - 0.001)))
    renderTransport()
  }

  function pause() {
    if (!deck.playing) return
    deck.pausedPos = currentPos()
    stopSource()
    deck.playing = false
    renderTransport()
  }

  function play() {
    const track = deck.track
    if (!track) {
      toast('Load a track first (double-click it in the table)')
      return
    }
    if (deck.playing) {
      pause()
      return
    }
    let pos = deck.pausedPos
    if (pos >= track.duration - 0.01) pos = 0
    startAt(pos)
  }

  function seek(pos) {
    const track = deck.track
    if (!track) return
    const clamped = Math.max(0, Math.min(pos, track.duration))
    if (deck.playing) startAt(clamped)
    else deck.pausedPos = clamped
  }

  function snap(track, pos) {
    if (!state.quantize || !track.bpm) return pos
    const period = beatPeriod(track)
    const k = Math.round((pos - track.firstBeat) / period)
    return Math.max(0, track.firstBeat + k * period)
  }

  // Applies a loop mutation while keeping the current playhead and playing state.
  function changeLoop(mutate) {
    const track = deck.track
    if (!track) return
    const pos = currentPos()
    mutate(track.loop)
    if (deck.playing) startAt(pos)
    else deck.pausedPos = pos
    renderAll()
  }

  async function loadTrack(id) {
    const track = findTrack(id)
    if (!track) return
    state.selectedId = id
    if (!track.buffer) {
      toast(`Analysing ${track.title}...`)
      try {
        const audio = ensureCtx()
        const data = await trackBytes(track)
        track.buffer = await audio.decodeAudioData(data)
      } catch {
        toast(`Could not decode ${track.title}`)
        return
      }
      applyAnalysis(track, track.buffer)
    }
    stopSource()
    deck.playing = false
    deck.track = track
    deck.pausedPos = track.cueMain || 0
    state.loadedId = id
    renderAll()
  }

  // ---------- drawing ----------

  function fitCanvas(canvas) {
    const dpr = window.devicePixelRatio || 1
    const w = Math.max(1, canvas.clientWidth)
    const h = Math.max(1, canvas.clientHeight)
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
    }
    const g = canvas.getContext('2d')
    g.setTransform(dpr, 0, 0, dpr, 0, 0)
    return { g, w, h }
  }

  // Draws three stacked frequency bands centred on c: high (blue), mid (green-yellow), low (orange-red).
  function drawBands(g, cols, w, c) {
    const bands = [
      ['high', '#38bdf8', 0.5, 0.95],
      ['mid', '#a3e635', 0.75, 0.8],
      ['low', '#f97316', 0.92, 0.7],
    ]
    for (const [name, color, alpha, scale] of bands) {
      g.globalAlpha = alpha
      g.fillStyle = color
      const values = cols[name]
      for (let x = 0; x < w; x += 1) {
        const amp = values[x] * c * scale
        if (amp > 0.4) g.fillRect(x, c - amp, 1, amp * 2)
      }
    }
    g.globalAlpha = 1
  }

  function drawMain(pos) {
    const { g, w, h } = fitCanvas($('main-wave'))
    g.fillStyle = '#080a0f'
    g.fillRect(0, 0, w, h)
    const track = deck.track
    if (!track || !track.peaks) {
      g.fillStyle = '#52525b'
      g.font = '12px "Inter Variable", Inter, sans-serif'
      g.textAlign = 'center'
      g.fillText('Load a track to see its waveform', w / 2, h / 2)
      g.textAlign = 'start'
      return
    }
    const rulerH = 16
    const area = h - rulerH
    const c = area / 2
    const span = ZOOM_SECONDS[state.zoomIndex]
    const perPx = span / w
    const start = pos - span / 2
    const sr = track.sampleRate
    const bf = track.bucketFrames
    const cols = { low: new Float32Array(w), mid: new Float32Array(w), high: new Float32Array(w) }
    for (let x = 0; x < w; x += 1) {
      const time = start + x * perPx
      if (time < 0 || time >= track.duration) continue
      const b = Math.floor((time * sr) / bf)
      cols.low[x] = track.peaks.low[b] || 0
      cols.mid[x] = track.peaks.mid[b] || 0
      cols.high[x] = track.peaks.high[b] || 0
    }
    const xOf = (time) => (time - start) / perPx
    const period = beatPeriod(track)

    // Trim overlay (cut area dimmed).
    if (track.trimSec > 0) {
      const x1 = xOf(track.trimSec)
      g.fillStyle = 'rgba(0,0,0,0.6)'
      g.fillRect(0, 0, Math.max(0, Math.min(w, x1)), area)
    }

    // Loop region.
    if (track.loop.in !== null && track.loop.out !== null && track.loop.out > track.loop.in) {
      const lx1 = xOf(track.loop.in)
      const lx2 = xOf(track.loop.out)
      g.fillStyle = track.loop.active ? 'rgba(92,225,230,0.12)' : 'rgba(255,255,255,0.04)'
      g.fillRect(lx1, 0, lx2 - lx1, area)
    }

    drawBands(g, cols, w, c)

    // Beatgrid and bar ruler.
    const kStart = Math.ceil((start - track.firstBeat) / period)
    const kEnd = Math.floor((start + span - track.firstBeat) / period)
    g.fillStyle = '#0b0e14'
    g.fillRect(0, area, w, rulerH)
    g.font = '9px "Inter Variable", Inter, sans-serif'
    for (let k = kStart; k <= kEnd; k += 1) {
      const x = xOf(track.firstBeat + k * period)
      if (x < 0 || x > w) continue
      const down = ((k % 4) + 4) % 4 === 0
      g.strokeStyle = down ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.1)'
      g.beginPath()
      g.moveTo(x + 0.5, 0)
      g.lineTo(x + 0.5, area)
      g.stroke()
      if (down) {
        const bar = Math.floor(k / 4) + 1
        if (bar >= 1) {
          g.fillStyle = '#a1a1aa'
          g.fillText(String(bar), x + 3, h - 4)
        }
      }
    }

    // Quick DJ Edit extension overlay.
    if (track.extendBars > 0) {
      const outro = outroStart(track)
      const extLen = track.extendBars * barLength(track)
      const ex1 = xOf(outro)
      const ex2 = xOf(outro + extLen)
      g.fillStyle = 'rgba(167,139,250,0.12)'
      g.fillRect(ex1, 0, ex2 - ex1, area)
      g.setLineDash([4, 3])
      g.strokeStyle = '#a78bfa'
      g.beginPath()
      g.moveTo(ex1 + 0.5, 0)
      g.lineTo(ex1 + 0.5, area)
      g.moveTo(ex2 + 0.5, 0)
      g.lineTo(ex2 + 0.5, area)
      g.stroke()
      g.setLineDash([])
      g.fillStyle = '#c4b5fd'
      g.font = '600 10px "Inter Variable", Inter, sans-serif'
      g.fillText(`[EXTEND OUTRO: +${track.extendBars} bars loop]`, Math.max(4, ex1 + 4), 14)
      g.fillStyle = '#a78bfa'
      g.font = '9px "Inter Variable", Inter, sans-serif'
      g.fillText(`QUICK DJ EDIT: ${track.extendBars}-BAR EXTENSION`, Math.max(4, ex1 + 4), 27)
    }

    // Trim start bracket.
    if (track.trimSec > 0) {
      const tx = xOf(track.trimSec)
      g.strokeStyle = '#38bdf8'
      g.lineWidth = 2
      g.beginPath()
      g.moveTo(tx, 0)
      g.lineTo(tx, area)
      g.stroke()
      g.lineWidth = 1
      g.fillStyle = '#5ce1e6'
      g.font = '600 10px "Inter Variable", Inter, sans-serif'
      g.fillText(`[TRIM START: ${fmtTime(track.trimSec)}]`, Math.max(4, tx + 6), area - 26)
    }

    // Hot cues.
    track.cues.forEach((cue, i) => {
      if (cue === null) return
      const x = xOf(cue)
      if (x < -10 || x > w + 10) return
      g.fillStyle = CUE_COLORS[i]
      g.fillRect(x, 0, 1.5, area)
      g.fillRect(x, 0, 12, 12)
      g.fillStyle = '#04070b'
      g.font = '700 9px "Inter Variable", Inter, sans-serif'
      g.fillText(CUE_LETTERS[i], x + 3, 9.5)
    })

    // Playhead.
    g.fillStyle = '#ffffff'
    g.fillRect(w / 2 - 0.75, 0, 1.5, area)
    g.globalAlpha = 1
  }

  function outroStart(track) {
    if (track.loop.out !== null) return track.loop.out
    return snap(track, track.duration * 0.8)
  }

  function drawOverview(pos) {
    const { g, w, h } = fitCanvas($('overview-wave'))
    g.fillStyle = '#080a0f'
    g.fillRect(0, 0, w, h)
    const track = deck.track
    if (!track || !track.peaks) return
    const key = `${track.id}:${w}`
    if (overview.key !== key) {
      const bucketCount = track.peaks.low.length
      overview.low = new Float32Array(w)
      overview.mid = new Float32Array(w)
      overview.high = new Float32Array(w)
      for (let x = 0; x < w; x += 1) {
        const b0 = Math.floor((x / w) * bucketCount)
        const b1 = Math.max(b0 + 1, Math.floor(((x + 1) / w) * bucketCount))
        for (let b = b0; b < b1 && b < bucketCount; b += 1) {
          overview.low[x] = Math.max(overview.low[x], track.peaks.low[b])
          overview.mid[x] = Math.max(overview.mid[x], track.peaks.mid[b])
          overview.high[x] = Math.max(overview.high[x], track.peaks.high[b])
        }
      }
      overview.key = key
    }
    const area = h
    const c = area / 2
    const xOfTime = (time) => (time / track.duration) * w

    if (track.trimSec > 0) {
      g.fillStyle = 'rgba(0,0,0,0.55)'
      g.fillRect(0, 0, xOfTime(track.trimSec), area)
    }
    drawBands(g, overview, w, c)
    if (track.extendBars > 0) {
      const outro = outroStart(track)
      const x1 = xOfTime(outro)
      const x2 = xOfTime(outro + track.extendBars * barLength(track))
      g.fillStyle = 'rgba(167,139,250,0.25)'
      g.fillRect(x1, 0, x2 - x1, area)
    }
    track.cues.forEach((cue, i) => {
      if (cue === null) return
      g.fillStyle = CUE_COLORS[i]
      g.fillRect(xOfTime(cue), 0, 2, 6)
    })
    g.fillStyle = '#ffffff'
    g.fillRect(xOfTime(pos) - 0.75, 0, 1.5, area)
  }

  function updateReadouts(pos) {
    const track = deck.track
    if (!track) return
    const remaining = track.duration - pos
    $('time-readout').textContent = state.showRemaining
      ? `-${fmtTime(remaining)} / ${fmtTime(track.duration)}`
      : `${fmtTime(pos)} / ${fmtTime(track.duration)}`
  }

  function frame() {
    const pos = currentPos()
    drawMain(pos)
    drawOverview(pos)
    updateReadouts(pos)
    requestAnimationFrame(frame)
  }

  // ---------- rendering: library tree and table ----------

  function treeRow(options) {
    const row = el('div', 'tree-row')
    if (options.indent) row.classList.add(`indent-${options.indent}`)
    if (options.active) row.classList.add('active')
    row.innerHTML = options.icon ? svgIcon(options.icon) : ''
    row.append(el('span', '', options.label))
    if (options.count !== undefined) row.append(el('span', 'count mono', String(options.count)))
    if (options.onClick) row.addEventListener('click', options.onClick)
    if (options.dropKey) attachDrop(row, options.dropKey)
    return row
  }

  function groupHeader(label, openKey, indent) {
    const row = el('div', 'tree-section')
    if (indent) row.style.paddingLeft = `${10 + indent * 12}px`
    row.style.cursor = 'pointer'
    row.innerHTML = svgIcon(state.open[openKey] ? 'down' : 'right')
    row.append(el('span', '', label))
    row.addEventListener('click', () => {
      state.open[openKey] = !state.open[openKey]
      renderTree()
    })
    return row
  }

  function attachDrop(node, key) {
    node.addEventListener('dragover', (event) => {
      if (!event.dataTransfer.types.includes('text/byom-track')) return
      event.preventDefault()
      node.classList.add('drop')
    })
    node.addEventListener('dragleave', () => node.classList.remove('drop'))
    node.addEventListener('drop', (event) => {
      event.preventDefault()
      node.classList.remove('drop')
      const id = event.dataTransfer.getData('text/byom-track')
      if (!id) return
      if (key === 'device') {
        toast('Connect a USB drive to export')
        return
      }
      if (key.startsWith('device:')) {
        const drive = usbDrives.find((d) => `device:${d.id}` === key)
        const track = findTrack(id)
        if (!drive) toast('That USB drive is no longer connected')
        else if (track) exportTracksTo(drive, [track])
        return
      }
      const container = state.containers.get(key)
      if (!container) return
      if (container.trackIds.has(id)) {
        toast(`Already in ${container.label}`)
      } else {
        container.trackIds.add(id)
        toast(`Added to ${container.label}`)
      }
      renderAll()
    })
  }

  function setNav(key) {
    state.nav = key
    state.selectedId = null
    renderAll()
  }

  function renderTree() {
    const tree = $('tree')
    tree.textContent = ''
    tree.append(treeRow({
      label: 'Collection',
      icon: 'music',
      count: state.tracks.length,
      active: state.nav === 'collection',
      onClick: () => setNav('collection'),
    }))

    tree.append(groupHeader('Playlists', 'playlists'))
    if (state.open.playlists) {
      tree.append(groupHeader('Gigs & Venues', 'gigs', 1))
      if (state.open.gigs) {
        const gigContainers = [...state.containers.values()].filter((c) => c.type === 'gig')
        if (!gigContainers.length) {
          const note = el('div', 'note', 'No gigs synced yet')
          note.style.padding = '4px 10px 4px 36px'
          tree.append(note)
        }
        for (const container of gigContainers) {
          tree.append(treeRow({
            label: container.label,
            icon: 'gig',
            indent: 2,
            count: container.trackIds.size,
            active: state.nav === container.key,
            dropKey: container.key,
            onClick: () => {
              state.gigPickId = container.key.slice(4)
              setNav(container.key)
            },
          }))
        }
      }
      tree.append(groupHeader('Custom Playlists', 'customs', 1))
      if (state.open.customs) {
        tree.append(treeRow({
          label: 'My DJ Edits / Trims',
          icon: 'layers',
          indent: 2,
          count: state.tracks.filter(isEdited).length,
          active: state.nav === 'edits',
          onClick: () => setNav('edits'),
        }))
        for (const container of state.containers.values()) {
          if (container.type !== 'playlist') continue
          tree.append(treeRow({
            label: container.label,
            icon: 'music',
            indent: 2,
            count: container.trackIds.size,
            active: state.nav === container.key,
            dropKey: container.key,
            onClick: () => setNav(container.key),
          }))
        }
        tree.append(treeRow({
          label: '+ New Playlist',
          icon: 'plus',
          indent: 2,
          onClick: () => {
            state.newPlaylistOpen = !state.newPlaylistOpen
            $('new-playlist-row').style.display = state.newPlaylistOpen ? 'flex' : 'none'
            if (state.newPlaylistOpen) $('new-playlist-input').focus()
          },
        }))
      }
    }

    tree.append(groupHeader('Folders & Local Library', 'folders'))
    if (state.open.folders) {
      tree.append(treeRow({
        label: '+ Add Music Folder',
        icon: 'plus',
        indent: 1,
        onClick: addMusicFolder,
      }))
      for (const container of state.containers.values()) {
        if (container.type !== 'folder') continue
        tree.append(treeRow({
          label: container.label,
          icon: 'folder',
          indent: 1,
          count: container.trackIds.size,
          active: state.nav === container.key,
          dropKey: container.key,
          onClick: () => setNav(container.key),
        }))
      }
    }

    tree.append(groupHeader('Devices (USB EXPORT)', 'devices'))
    if (state.open.devices) {
      if (!usbDrives.length) {
        const row = treeRow({ label: 'No USB detected', icon: 'usb', indent: 1, dropKey: 'device' })
        row.querySelector('svg').style.color = 'var(--muted)'
        row.prepend(el('span', 'dot'))
        row.querySelector('.dot').style.marginRight = '2px'
        tree.append(row)
      }
      for (const drive of usbDrives) {
        const row = treeRow({
          label: `${drive.name} (${drive.fs}) · ${freeSpaceLabel(drive)} free`,
          icon: 'usb',
          indent: 1,
          dropKey: `device:${drive.id}`,
        })
        row.prepend(el('span', 'dot'))
        row.querySelector('.dot').style.background = '#10B981'
        row.querySelector('.dot').style.marginRight = '2px'
        tree.append(row)
      }
    }

    tree.append(treeRow({
      label: 'Gig Planner & Suggestions',
      icon: 'gig',
      onClick: () => setTab('gig'),
    }))
  }

  function containerLabelFor(nav) {
    if (nav === 'collection') return 'Collection'
    if (nav === 'edits') return 'My DJ Edits / Trims'
    const container = state.containers.get(nav)
    return container ? container.label : 'Collection'
  }

  function visibleTracks() {
    let list
    if (state.nav === 'collection') list = state.tracks
    else if (state.nav === 'edits') list = state.tracks.filter(isEdited)
    else {
      const container = state.containers.get(state.nav)
      list = container ? state.tracks.filter((t) => container.trackIds.has(t.id)) : []
    }
    const q = state.search.trim().toLowerCase()
    return list.filter((track) => {
      if (state.genre && track.genre !== state.genre) return false
      if (!q) return true
      const haystack = [track.title, track.artist, track.genre, track.key || ''].join(' ').toLowerCase()
      return haystack.includes(q)
    })
  }

  function starsFor(track, selected) {
    const wrap = el('span', 'stars')
    for (let n = 1; n <= 5; n += 1) {
      const button = el('button', n <= track.rating ? '' : 'off')
      button.type = 'button'
      button.setAttribute('aria-label', `Rate ${n} star${n === 1 ? '' : 's'}`)
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:12px;height:12px;fill:${n <= track.rating ? 'currentColor' : 'none'};stroke:currentColor;stroke-width:1.8"><polygon points="12 2 15.1 8.6 22 9.3 17 14.1 18.2 21 12 17.6 5.8 21 7 14.1 2 9.3 8.9 8.6 12 2"/></svg>`
      button.addEventListener('click', (event) => {
        event.stopPropagation()
        track.rating = track.rating === n ? 0 : n
        renderAll()
      })
      wrap.append(button)
    }
    void selected
    return wrap
  }

  function startGenreEdit(cell, track) {
    const input = el('input')
    input.type = 'text'
    input.value = track.genre
    input.style.height = '22px'
    input.style.width = '100%'
    cell.textContent = ''
    cell.append(input)
    input.focus()
    const commit = () => {
      track.genre = input.value.trim().slice(0, 40)
      renderAll()
    }
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') commit()
      if (event.key === 'Escape') renderAll()
    })
    input.addEventListener('blur', commit)
    input.addEventListener('click', (event) => event.stopPropagation())
    input.addEventListener('dblclick', (event) => event.stopPropagation())
  }

  function trackRow(track, index) {
    const tr = el('tr')
    tr.draggable = true
    tr.dataset.id = track.id
    if (track.id === state.selectedId) tr.classList.add('selected')
    if (track.id === state.loadedId) tr.classList.add('loaded')
    tr.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/byom-track', track.id)
      event.dataTransfer.effectAllowed = 'copy'
    })
    tr.addEventListener('click', () => {
      state.selectedId = track.id
      renderTable()
    })
    tr.addEventListener('dblclick', () => loadTrack(track.id))

    tr.append(el('td', 'mono', String(index + 1)))
    const previewCell = el('td')
    const thumb = el('div', 'preview-thumb', (track.title[0] || '?').toUpperCase())
    thumb.style.background = `hsl(${hueFor(track.title)}, 45%, 26%)`
    previewCell.append(thumb)
    tr.append(previewCell)
    tr.append(el('td', '', track.missing ? `${track.title} (missing)` : track.title))
    tr.append(el('td', '', track.artist || '-'))
    tr.append(el('td', 'mono', track.bpm ? track.bpm.toFixed(2) : '-'))
    const keyCell = el('td')
    if (track.key) keyCell.append(camelotPill(track.key))
    else keyCell.textContent = '-'
    tr.append(keyCell)
    tr.append(el('td', 'mono', fmtClock(track.duration)))
    const ratingCell = el('td')
    ratingCell.append(starsFor(track, track.id === state.selectedId))
    tr.append(ratingCell)
    const genreCell = el('td', '', track.genre || '-')
    genreCell.title = 'Double-click to edit genre'
    genreCell.addEventListener('dblclick', (event) => {
      event.stopPropagation()
      startGenreEdit(genreCell, track)
    })
    tr.append(genreCell)
    const statusCell = el('td')
    const status = editStatus(track)
    statusCell.append(el('span', `status-chip${status === 'Original' ? '' : ' edit'}`, status))
    tr.append(statusCell)
    const syncCell = el('td')
    const syncDrive = primaryDrive()
    if (syncDrive && track.syncedTo[syncDrive.id]) {
      syncCell.append(el('span', 'status-chip synced', 'SYNCED - Pioneer/Serato'))
    } else {
      syncCell.append(el('span', 'status-chip', 'NOT SYNCED'))
    }
    tr.append(syncCell)
    return tr
  }

  function gridCard(track) {
    const card = el('div', 'track-card')
    card.style.cssText = 'border:1px solid var(--line);border-radius:8px;padding:10px;background:var(--panel);display:grid;gap:6px;cursor:default'
    if (track.id === state.selectedId) card.style.borderColor = 'var(--cyan-bright)'
    card.draggable = true
    card.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData('text/byom-track', track.id)
      event.dataTransfer.effectAllowed = 'copy'
    })
    card.addEventListener('click', () => {
      state.selectedId = track.id
      renderTable()
    })
    card.addEventListener('dblclick', () => loadTrack(track.id))
    const thumb = el('div', 'artwork', (track.title[0] || '?').toUpperCase())
    thumb.style.width = '100%'
    thumb.style.height = '96px'
    thumb.style.background = `hsl(${hueFor(track.title)}, 45%, 26%)`
    card.append(thumb, el('div', 'track-title', track.title), el('div', 'track-sub', track.artist || 'Unknown artist'))
    const meta = el('div', 'track-sub mono', `${track.bpm ? track.bpm.toFixed(2) : '-'} BPM  ${track.key || '-'}`)
    card.append(meta)
    return card
  }

  function renderTable() {
    const tracks = visibleTracks()
    $('table-title').textContent = containerLabelFor(state.nav)
    $('table-count').textContent = `${tracks.length} track${tracks.length === 1 ? '' : 's'}`
    $('view-toggle-btn').innerHTML = `${svgIcon(state.view === 'list' ? 'grid' : 'list')}<span>${state.view === 'list' ? 'GRID' : 'LIST'}</span>`

    const table = document.querySelector('table.tracks')
    let grid = document.querySelector('.track-grid')
    if (!grid) {
      grid = el('div', 'track-grid')
      grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;padding:12px'
      document.querySelector('.table-wrap').insertBefore(grid, $('table-empty'))
    }
    const body = $('track-rows')
    body.textContent = ''
    grid.textContent = ''
    const isGrid = state.view === 'grid'
    table.classList.toggle('hidden', isGrid)
    grid.classList.toggle('hidden', !isGrid)
    tracks.forEach((track, index) => {
      if (isGrid) grid.append(gridCard(track))
      else body.append(trackRow(track, index))
    })
    const isEmptyLibrary = state.tracks.length === 0
    $('table-empty').classList.toggle('hidden', tracks.length > 0)
    if (!tracks.length) {
      $('table-empty').textContent = isEmptyLibrary
        ? 'No tracks yet. Use + Add Music Folder to scan audio files into your library, or drag files here.'
        : 'No tracks in this view. Add tracks or drag them here from the library.'
    }
  }

  // ---------- rendering: deck, transport, inspector ----------

  function renderTrackInfo() {
    const track = deck.track
    const artwork = $('artwork')
    if (!track) {
      artwork.replaceChildren(el('img', null, null))
      artwork.querySelector('img').src = 'assets/byo-dj-insignia.png'
      artwork.querySelector('img').alt = ''
      artwork.style.background = 'var(--panel-raised)'
      $('track-title').textContent = 'No track loaded'
      $('track-sub').textContent = 'Load a track from the library (double-click it or press Enter)'
      $('bpm-input').value = ''
      $('bpm-input').disabled = true
      $('key-select').value = ''
      $('key-select').disabled = true
      $('time-readout').textContent = '--:--.-- / --:--.--'
    } else {
      artwork.textContent = (track.title[0] || '?').toUpperCase()
      artwork.style.background = `hsl(${hueFor(track.title)}, 45%, 26%)`
      $('track-title').textContent = track.artist ? `${track.artist} \u2014 ${track.title}` : track.title
      $('track-sub').textContent = `${track.genre || 'No genre'} \u2022 ${fmtTime(track.duration)} \u2022 ${editStatus(track)}`
      $('bpm-input').disabled = false
      $('bpm-input').value = track.bpm ? track.bpm.toFixed(2) : ''
      $('key-select').disabled = false
      $('key-select').value = track.key || ''
    }
    const pitch = state.pitch
    $('pitch-readout').textContent = `${pitch >= 0 ? '+' : ''}${pitch.toFixed(2)}%`
    $('pitch-slider').value = String(pitch)
    $('quantize-btn').classList.toggle('active', state.quantize)
    $('quantize-btn').setAttribute('aria-pressed', String(state.quantize))
    $('master-btn').classList.toggle('active', state.master)
    $('master-btn').textContent = state.master ? 'ON' : 'OFF'
  }

  function renderPads() {
    const track = deck.track
    const pads = $('cue-pads')
    pads.textContent = ''
    CUE_LETTERS.forEach((letter, i) => {
      const button = el('button', 'pad', letter)
      button.type = 'button'
      button.title = track && track.cues[i] !== null ? `Jump to ${letter} (Shift-click or right-click to delete)` : `Set ${letter} at playhead`
      button.disabled = !track
      if (track && track.cues[i] !== null) {
        button.style.borderColor = CUE_COLORS[i]
        button.style.color = CUE_COLORS[i]
      }
      button.addEventListener('click', (event) => padClick(i, event.shiftKey))
      button.addEventListener('contextmenu', (event) => {
        event.preventDefault()
        padClick(i, true)
      })
      pads.append(button)
    })
  }

  function padClick(i, remove) {
    const track = deck.track
    if (!track) return
    if (remove) {
      track.cues[i] = null
      toast(`Deleted cue ${CUE_LETTERS[i]}`)
    } else if (track.cues[i] === null) {
      track.cues[i] = snap(track, currentPos())
      toast(`Cue ${CUE_LETTERS[i]} set at ${fmtTime(track.cues[i])}`)
    } else {
      seek(track.cues[i])
    }
    renderAll()
  }

  function renderLoopControls() {
    const track = deck.track
    const sizes = $('loop-sizes')
    sizes.textContent = ''
    LOOP_SIZES.forEach((beats, i) => {
      const button = el('button', '', LOOP_LABELS[i])
      button.type = 'button'
      button.disabled = !track
      button.style.height = '26px'
      button.style.padding = '0 7px'
      if (track && track.loop.active && track.loop.size === beats) button.classList.add('active')
      button.addEventListener('click', () => loopSize(beats))
      sizes.append(button)
    })
    $('loop-in-btn').disabled = !track
    $('loop-out-btn').disabled = !track
  }

  function loopSize(beats) {
    const track = deck.track
    if (!track) return
    changeLoop((loop) => {
      if (loop.active && loop.size === beats) {
        loop.active = false
        loop.size = null
        return
      }
      const inPoint = snap(track, currentPos())
      loop.in = inPoint
      loop.out = inPoint + beats * beatPeriod(track)
      loop.size = beats
      loop.active = true
    })
  }

  function renderTransport() {
    const playButton = $('play-btn')
    playButton.textContent = deck.playing ? 'PAUSE' : 'PLAY'
    playButton.setAttribute('aria-pressed', String(deck.playing))
    renderLoopControls()
    renderPads()
    const track = deck.track
    $('loop-in-btn').classList.toggle('active', Boolean(track && track.loop.in !== null))
    $('loop-out-btn').classList.toggle('active', Boolean(track && track.loop.out !== null))
    $('cue-btn').classList.toggle('active', false)
  }

  function renderInspector() {
    const track = deck.track
    $('trim-slider').disabled = !track
    $('render-btn').disabled = !track
    if (track) {
      $('trim-slider').max = String(Math.max(1, Math.min(60, track.duration)))
      $('trim-slider').value = String(Math.min(track.trimSec, Number($('trim-slider').max)))
    }
    $('trim-readout').textContent = fmtTime(track ? track.trimSec : 0)
    $('trim-bars').textContent = track
      ? `Trim ${(track.trimSec / barLength(track)).toFixed(1)} bars from the start`
      : 'Load a track to trim the intro'
    const extendLabel = track && track.extendBars > 0 ? `+${track.extendBars} bars` : 'OFF'
    $('extend-readout').textContent = extendLabel

    const extendBox = $('extend-pills')
    extendBox.textContent = ''
    for (const option of EXTEND_OPTIONS) {
      const button = el('button', track && track.extendBars === option.bars ? 'active' : '', option.label)
      button.type = 'button'
      button.disabled = !track
      button.addEventListener('click', () => {
        track.extendBars = option.bars
        renderAll()
      })
      extendBox.append(button)
    }

    const seedBox = $('seed-pills')
    seedBox.textContent = ''
    $('seed-readout').textContent = `${state.seedBars} bars`
    for (const bars of SEED_OPTIONS) {
      const button = el('button', state.seedBars === bars ? 'active' : '', `${bars} bars`)
      button.type = 'button'
      button.addEventListener('click', () => {
        state.seedBars = bars
        renderAll()
      })
      seedBox.append(button)
    }

    const curveBox = $('curve-pills')
    curveBox.textContent = ''
    $('curve-readout').textContent = state.fadeCurve
    for (const curve of FADE_CURVES) {
      const button = el('button', state.fadeCurve === curve ? 'active' : '', curve)
      button.type = 'button'
      button.addEventListener('click', () => {
        state.fadeCurve = curve
        renderAll()
      })
      curveBox.append(button)
    }

    const modeBox = $('mode-pills')
    modeBox.textContent = ''
    for (const mode of Object.keys(MODE_NOTES)) {
      const button = el('button', state.mode === mode ? 'active' : '', mode)
      button.type = 'button'
      button.addEventListener('click', () => {
        state.mode = mode
        renderInspector()
      })
      modeBox.append(button)
    }
    $('mode-note').textContent = MODE_NOTES[state.mode]
    $('edit-status').textContent = track
      ? `${track.title}: ${editStatus(track)}. Rendering writes a 24-bit WAV to BYOM DJ Edits.`
      : 'Load a track to create a quick DJ edit.'
  }

  function gigTrackIds(gigId) {
    const container = state.containers.get(`gig:${gigId}`)
    return container ? container.trackIds : new Set()
  }

  function renderGigs() {
    const box = $('gig-list')
    box.textContent = ''
    if (!state.gigs.length) {
      box.append(el('div', 'note', 'No gigs synced yet. Gigs come from BYOM Booking and sync when DJ Studio opens. Use SYNC MANAGER to refresh.'))
      return
    }
    const pickedId = state.gigs.some((g) => g.id === state.gigPickId) ? state.gigPickId : state.gigs[0].id
    state.gigPickId = pickedId
    const select = el('select')
    select.setAttribute('aria-label', 'Gig')
    for (const gig of state.gigs) {
      const option = el('option', '', gig.date ? `${gig.name} (${gig.date})` : gig.name)
      option.value = gig.id
      select.append(option)
    }
    select.value = pickedId
    select.addEventListener('change', () => {
      state.gigPickId = select.value
      renderGigs()
    })
    box.append(select)

    const reference = deck.track && deck.track.bpm ? deck.track : null
    const inGig = gigTrackIds(pickedId)
    const referenceFromGig = !reference
      ? state.tracks.find((t) => inGig.has(t.id) && t.bpm)
      : null
    const ref = reference || referenceFromGig || null
    if (!ref) {
      box.append(el('div', 'note', 'Load a track or add an analysed track to this gig to see harmonic and BPM matches.'))
      return
    }
    box.append(el('div', 'note', `Reference: ${ref.title} \u2022 ${ref.bpm.toFixed(2)} BPM \u2022 ${ref.key || 'no key'}`))
    const matches = state.tracks.filter((t) => t.id !== ref.id && t.bpm && Math.abs(t.bpm - ref.bpm) <= 4 && harmonicMatch(ref.key, t.key))
    if (!matches.length) {
      box.append(el('div', 'note', 'No BPM and harmonic matches yet. Analysed tracks within 4 BPM appear here.'))
      return
    }
    for (const track of matches.slice(0, 30)) {
      const card = el('div', 'suggestion')
      const row = el('div', 'row')
      row.append(el('span', 'grow', track.artist ? `${track.artist} \u2014 ${track.title}` : track.title))
      card.append(row)
      const meta = el('div', 'row')
      meta.append(el('span', 'mono note', `${track.bpm.toFixed(2)} BPM`))
      if (track.key) meta.append(camelotPill(track.key))
      const add = el('button', '', inGig.has(track.id) ? 'IN GIG' : '+ ADD TO GIG')
      add.type = 'button'
      add.style.marginLeft = 'auto'
      add.disabled = inGig.has(track.id)
      add.addEventListener('click', () => {
        const container = state.containers.get(`gig:${pickedId}`)
        if (!container) return
        container.trackIds.add(track.id)
        toast(`Added to ${container.label}`)
        renderAll()
      })
      meta.append(add)
      card.append(meta)
      box.append(card)
    }
  }

  function renderFooter() {
    const drive = primaryDrive()
    $('footer-synced').textContent = String(drive ? state.tracks.filter((t) => t.syncedTo[drive.id]).length : 0)
    $('footer-space').textContent = drive ? freeSpaceLabel(drive) : 'n/a'
    $('footer-device').textContent = drive ? `${drive.name} (${drive.fs})` : 'None'
  }

  function renderTopbar() {
    $('link-btn').classList.toggle('active', state.link)
    $('sync-btn').classList.toggle('active', state.sync)
    $('rec-btn').classList.toggle('active', state.rec)
    $('genre-filter').value = state.genre
    const drive = primaryDrive()
    $('usb-pill').classList.toggle('none', !drive)
    $('usb-text').textContent = drive
      ? `USB: ${drive.name} (${drive.fs}) — CONNECTED • EXPORT READY`
      : 'NO USB DETECTED'
  }

  function renderTabs() {
    const edit = state.tab === 'edit'
    $('tab-edit').classList.toggle('active', edit)
    $('tab-gig').classList.toggle('active', !edit)
    $('panel-edit').classList.toggle('hidden', !edit)
    $('panel-gig').classList.toggle('hidden', edit)
  }

  function setTab(tab) {
    state.tab = tab
    renderTabs()
    if (tab === 'gig') renderGigs()
  }

  function renderAll() {
    renderTree()
    renderTable()
    renderTrackInfo()
    renderTransport()
    renderInspector()
    renderGigs()
    renderTabs()
    renderFooter()
    renderTopbar()
    scheduleSave()
  }

  // ---------- gigs bridge (host posts gigs in response to a request) ----------

  function requestGigs() {
    window.parent.postMessage({ type: 'byom-plugin:request-gigs' }, '*')
  }

  function applyGigs(list) {
    const gigs = Array.isArray(list) ? list.slice(0, 200) : []
    state.gigs = gigs.map((gig) => ({
      id: String(gig.id),
      name: String(gig.name || 'Untitled gig').slice(0, 120),
      date: String(gig.date || '').slice(0, 20),
      venue: String(gig.venue || '').slice(0, 120),
    }))
    for (const gig of state.gigs) ensureContainer(`gig:${gig.id}`, gig.name, 'gig').label = gig.name
    renderAll()
  }

  // ---------- wiring ----------

  function bindCanvasInteractions() {
    const main = $('main-wave')
    let dragging = false
    let lastX = 0
    let downX = 0
    main.addEventListener('pointerdown', (event) => {
      if (!deck.track) return
      dragging = true
      lastX = event.clientX
      downX = event.clientX
      main.setPointerCapture(event.pointerId)
    })
    main.addEventListener('pointermove', (event) => {
      if (!dragging || !deck.track) return
      const span = ZOOM_SECONDS[state.zoomIndex]
      const dx = event.clientX - lastX
      lastX = event.clientX
      seek(currentPos() - (dx * span) / main.clientWidth)
    })
    main.addEventListener('pointerup', (event) => {
      if (!dragging) return
      dragging = false
      const track = deck.track
      if (!track) return
      const moved = Math.abs(event.clientX - downX) > 3
      const span = ZOOM_SECONDS[state.zoomIndex]
      const rect = main.getBoundingClientRect()
      const time = currentPos() + ((event.clientX - rect.left) / rect.width - 0.5) * span
      if (state.mode === 'SET CUE / LOOP' && !moved) {
        track.trimSec = Math.max(0, Math.min(time, Math.min(60, track.duration)))
        renderAll()
        return
      }
      if (!moved) seek(time)
    })

    const overviewCanvas = $('overview-wave')
    overviewCanvas.addEventListener('click', (event) => {
      const track = deck.track
      if (!track) return
      const rect = overviewCanvas.getBoundingClientRect()
      seek(((event.clientX - rect.left) / rect.width) * track.duration)
    })
  }

  function bindControls() {
    $('play-btn').addEventListener('click', play)
    $('cue-btn').addEventListener('click', () => {
      const track = deck.track
      if (!track) return
      if (deck.playing) {
        pause()
        seek(track.cueMain)
      } else {
        track.cueMain = snap(track, currentPos())
        deck.pausedPos = track.cueMain
        toast(`Cue set at ${fmtTime(track.cueMain)}`)
      }
      renderAll()
    })
    $('beat-back-btn').addEventListener('click', () => jumpBeats(-4))
    $('beat-fwd-btn').addEventListener('click', () => jumpBeats(4))
    $('zoom-in-btn').addEventListener('click', () => setZoom(-1))
    $('zoom-out-btn').addEventListener('click', () => setZoom(1))
    $('grid-back-btn').addEventListener('click', () => nudgeGrid(-0.01))
    $('grid-fwd-btn').addEventListener('click', () => nudgeGrid(0.01))
    $('grid-here-btn').addEventListener('click', setDownbeat)
    $('loop-in-btn').addEventListener('click', () => {
      const track = deck.track
      if (!track) return
      changeLoop((loop) => {
        loop.in = snap(track, currentPos())
        if (loop.out !== null && loop.out <= loop.in) {
          loop.out = null
          loop.active = false
          loop.size = null
        }
      })
    })
    $('loop-out-btn').addEventListener('click', () => {
      const track = deck.track
      if (!track) return
      const outPoint = snap(track, currentPos())
      if (track.loop.in === null || outPoint <= track.loop.in) {
        toast('Set LOOP IN before LOOP OUT')
        return
      }
      changeLoop((loop) => {
        loop.out = outPoint
        loop.active = true
        loop.size = null
      })
    })
    $('pitch-slider').addEventListener('input', (event) => {
      const value = Number(event.target.value)
      const pos = currentPos()
      state.pitch = value
      if (deck.playing) startAt(pos)
      renderTrackInfo()
    })
    $('quantize-btn').addEventListener('click', () => {
      state.quantize = !state.quantize
      renderTrackInfo()
    })
    $('master-btn').addEventListener('click', () => {
      state.master = !state.master
      if (masterGain) masterGain.gain.value = state.master ? 1 : 0
      renderTrackInfo()
    })
    $('time-readout').addEventListener('click', () => {
      state.showRemaining = !state.showRemaining
    })

    $('bpm-input').addEventListener('change', (event) => {
      const track = deck.track
      const value = Number(event.target.value)
      if (!track) return
      if (!(value >= 60 && value <= 200)) {
        toast('BPM must be between 60 and 200')
        renderTrackInfo()
        return
      }
      track.bpm = Math.round(value * 100) / 100
      track.bpmManual = true
      renderAll()
    })
    $('key-select').addEventListener('change', (event) => {
      if (deck.track) deck.track.key = event.target.value || null
      renderAll()
    })

    const keySelect = $('key-select')
    keySelect.append(new Option('-', ''))
    for (const [code, name] of CAMELOT) keySelect.append(new Option(`${code} / ${name}`, code))

    $('search').addEventListener('input', (event) => {
      state.search = event.target.value
      renderTable()
    })
    $('tag-btn').addEventListener('click', () => {
      const select = $('genre-filter')
      const genres = [...new Set(state.tracks.map((t) => t.genre).filter(Boolean))].sort()
      select.textContent = ''
      select.append(new Option('All genres', ''))
      for (const genre of genres) select.append(new Option(genre, genre))
      select.value = state.genre
      select.classList.toggle('hidden')
    })
    $('genre-filter').addEventListener('change', (event) => {
      state.genre = event.target.value
      $('genre-filter').classList.add('hidden')
      renderAll()
    })
    $('view-toggle-btn').addEventListener('click', () => {
      state.view = state.view === 'list' ? 'grid' : 'list'
      renderTable()
    })
    $('add-tracks-btn').addEventListener('click', addMusicFolder)
    $('add-files-btn').addEventListener('click', () => $('tracks-input').click())
    $('tracks-input').addEventListener('change', (event) => {
      const added = importFiles(event.target.files, 'Imported')
      if (added.length) loadTrack(added[0].id)
      event.target.value = ''
    })
    $('folder-input').addEventListener('change', (event) => {
      importFiles(event.target.files, 'Imported')
      event.target.value = ''
    })

    $('new-playlist-save').addEventListener('click', savePlaylist)
    $('new-playlist-input').addEventListener('keydown', (event) => {
      if (event.key === 'Enter') savePlaylist()
    })

    $('tab-edit').addEventListener('click', () => setTab('edit'))
    $('tab-gig').addEventListener('click', () => setTab('gig'))
    $('render-btn').addEventListener('click', renderDjEdit)

    $('sync-manager-btn').addEventListener('click', () => {
      requestGigs()
      toast('Requested the latest gigs from BYOM')
    })
    $('export-btn').addEventListener('click', () => exportTracksTo(primaryDrive(), visibleTracks()))

    $('link-btn').addEventListener('click', () => {
      state.link = !state.link
      renderTopbar()
    })
    $('sync-btn').addEventListener('click', () => {
      state.sync = !state.sync
      renderTopbar()
    })
    $('rec-btn').addEventListener('click', () => {
      state.rec = !state.rec
      renderTopbar()
    })
    $('player-mode-btn').addEventListener('click', (event) => {
      event.stopPropagation()
      $('player-mode-menu').classList.toggle('hidden')
    })
    $('settings-btn').addEventListener('click', (event) => {
      event.stopPropagation()
      $('settings-menu').classList.toggle('hidden')
    })
    document.addEventListener('click', (event) => {
      if (!event.target.closest('#player-mode-menu') && !event.target.closest('#player-mode-btn')) {
        $('player-mode-menu').classList.add('hidden')
      }
      if (!event.target.closest('#settings-menu') && !event.target.closest('#settings-btn')) {
        $('settings-menu').classList.add('hidden')
      }
    })

    $('new-playlist-row').style.display = 'none'
    const table = document.querySelector('.table-wrap')
    const deck = document.querySelector('.deck')
    table.addEventListener('dragover', (event) => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault()
    })
    table.addEventListener('drop', (event) => {
      if (!event.dataTransfer.files.length) return
      event.preventDefault()
      importFiles(event.dataTransfer.files, 'Dropped')
    })
    // Dropping audio onto the deck imports it and loads the first dropped track into the deck.
    deck.addEventListener('dragover', (event) => {
      if (event.dataTransfer.types.includes('Files')) event.preventDefault()
    })
    deck.addEventListener('drop', (event) => {
      if (!event.dataTransfer.files.length) return
      event.preventDefault()
      const added = importFiles(event.dataTransfer.files, 'Dropped')
      if (added.length) loadTrack(added[0].id)
    })
    window.addEventListener('dragover', (event) => event.preventDefault())
    window.addEventListener('drop', (event) => event.preventDefault())

    document.addEventListener('keydown', handleKey)
    window.addEventListener('message', (event) => {
      if (event.source !== window.parent || !event.data) return
      const data = event.data
      if (data.type === 'byom:gigs') {
        applyGigs(data.gigs)
      } else if (data.type === 'byom-dj:usb') {
        applyUsb(data.drives)
      } else if (data.type === 'byom-dj:result') {
        const pending = hostCalls.get(data.requestId)
        if (!pending) return
        hostCalls.delete(data.requestId)
        if (data.ok) pending.resolve(data.result)
        else pending.reject(new Error(data.error || 'Request failed.'))
      }
    })
    window.addEventListener('resize', () => {
      overview.key = ''
    })
  }

  function savePlaylist() {
    const input = $('new-playlist-input')
    const name = input.value.trim().slice(0, 60)
    if (!name) return
    const id = `pl-${Date.now().toString(36)}`
    ensureContainer(`pl:${id}`, name, 'playlist')
    input.value = ''
    state.newPlaylistOpen = false
    $('new-playlist-row').style.display = 'none'
    state.nav = `pl:${id}`
    renderAll()
  }

  function jumpBeats(beats) {
    const track = deck.track
    if (!track) return
    seek(currentPos() + beats * beatPeriod(track))
  }

  function setZoom(delta) {
    state.zoomIndex = Math.max(0, Math.min(ZOOM_SECONDS.length - 1, state.zoomIndex + delta))
    $('zoom-readout').textContent = `${ZOOM_SECONDS[state.zoomIndex]} s view`
  }

  function nudgeGrid(delta) {
    const track = deck.track
    if (!track) return
    track.firstBeat += delta
    track.gridLocked = true
    renderAll()
  }

  function setDownbeat() {
    const track = deck.track
    if (!track) return
    const period = beatPeriod(track)
    const pos = currentPos()
    track.firstBeat = ((pos % period) + period) % period
    track.gridLocked = true
    toast('Downbeat set at the playhead')
    renderAll()
  }

  function handleKey(event) {
    const target = event.target
    if (target.closest && target.closest('input, select, textarea')) return
    if (event.key === 'Escape') {
      $('player-mode-menu').classList.add('hidden')
      $('settings-menu').classList.add('hidden')
      return
    }
    if (target.closest && target.closest('.table-wrap') && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault()
      const list = visibleTracks()
      const index = list.findIndex((t) => t.id === state.selectedId)
      const next = list[Math.max(0, Math.min(list.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]
      if (next) {
        state.selectedId = next.id
        renderTable()
      }
      return
    }
    if (target.closest && target.closest('.table-wrap') && event.key === 'Enter' && state.selectedId) {
      event.preventDefault()
      loadTrack(state.selectedId)
      return
    }
    if (event.code === 'Space') {
      event.preventDefault()
      play()
    } else if (event.code === 'KeyC') {
      $('cue-btn').click()
    } else if (event.key === 'ArrowLeft') {
      jumpBeats(-4)
    } else if (event.key === 'ArrowRight') {
      jumpBeats(4)
    }
  }

  function startClock() {
    const tick = () => {
      $('clock-time').textContent = new Date().toLocaleTimeString([], { hour12: false })
    }
    tick()
    setInterval(tick, 1000)
  }

  function init() {
    bindControls()
    bindCanvasInteractions()
    startClock()
    renderAll()
    loadSavedLibrary()
    window.addEventListener('pagehide', saveNow)
    requestGigs()
    refreshUsb()
    requestAnimationFrame(frame)
  }

  init()
})()
