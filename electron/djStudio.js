import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { access, copyFile, mkdir, open, readdir, readFile, rename, stat, statfs, writeFile } from 'node:fs/promises'
import { basename, dirname, extname, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import {
  anlzRelDir,
  applySeratoAiff,
  applySeratoId3,
  buildAnlzFile,
  buildExportPdb,
  fileTypeFor,
} from './djExportFormats.js'

// Main-process services for the DJ Studio plugin. The plugin never receives raw paths: tracks are addressed by
// registry ids, and drives by ids that are only valid while the drive is connected.
const execFileAsync = promisify(execFile)

const AUDIO_EXTENSIONS = new Set(['.mp3', '.wav', '.aiff', '.flac', '.m4a'])
const MAX_TRACKS = 5000
const MAX_DEPTH = 8
const MAX_TAG_BYTES = 4 * 1024 * 1024
const MAX_COVER_BYTES = 200 * 1024
const MAX_READ_BYTES = 512 * 1024 * 1024
const MAX_WRITE_BYTES = 1024 * 1024 * 1024
const MIN_FREE_MARGIN_BYTES = 64 * 1024 * 1024
const USB_POLL_MS = 3000

let deps = { getWindow: () => null, getUserDataPath: () => '', dialog: null }
const LIBRARY_VERSION = 1
const LIBRARY_MAX_BYTES = 32 * 1024 * 1024
const SERATO_TAGGABLE = new Set(['.mp3', '.aif', '.aiff'])
const TRACK_ID_PATTERN = /^trk-[0-9a-f]{16}$/

const registry = new Map()
// Library entries whose file was missing at load time. They are kept so a later save does not drop them.
const persistedFiles = new Map()
let usbDrives = new Map()
let usbSignature = ''
let windowsDriveKey = ''
let windowsRemovable = new Map()
let watchTimer = null
let polling = false

export function configureDjStudio(options) {
  deps = { ...deps, ...options }
}

// ---------- helpers ----------

function toBuffer(bytes) {
  if (bytes instanceof ArrayBuffer) return Buffer.from(bytes)
  if (ArrayBuffer.isView(bytes)) return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  throw new Error('Invalid audio payload.')
}

function safeFileName(name) {
  // Strips control characters on purpose so filenames are safe on FAT32, exFAT and NTFS.
  const cleaned = String(name || '')
    // oxlint-disable-next-line no-control-regex
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[. ]+$/, '')
    .slice(0, 180)
  return cleaned || 'Track'
}

// Folder names must not start with dots, so '..' can never escape the target directory.
function safeSegment(name) {
  return safeFileName(name).replace(/^\.+/, '_')
}

function assertInside(root, target) {
  const base = resolve(root)
  const full = resolve(target)
  const prefix = base.endsWith(sep) ? base : base + sep
  if (!full.startsWith(prefix)) throw new Error('Destination is outside the USB drive.')
}

// The id is a hash of the resolved path, so a file keeps the same id across scans and app restarts.
function registerTrack(path, size) {
  const id = `trk-${createHash('sha1').update(resolve(path)).digest('hex').slice(0, 16)}`
  registry.set(id, { path, size })
  persistedFiles.delete(id)
  return id
}

// Only ids issued by the registry resolve to a file path, so the media scheme never exposes arbitrary paths.
export function resolveRegisteredTrackPath(id) {
  return registry.get(id)?.path ?? null
}

// ---------- ID3 metadata ----------

const syncsafe = (buf, offset) =>
  (buf[offset] << 21) | (buf[offset + 1] << 14) | (buf[offset + 2] << 7) | buf[offset + 3]

function swapUtf16(buf) {
  const out = Buffer.from(buf)
  for (let i = 0; i + 1 < out.length; i += 2) {
    const first = out[i]
    out[i] = out[i + 1]
    out[i + 1] = first
  }
  return out
}

function decodeId3Text(buf) {
  if (!buf || buf.length === 0) return ''
  const encoding = buf[0]
  const data = buf.subarray(1)
  let text
  if (encoding === 0) text = data.toString('latin1')
  else if (encoding === 1) {
    if (data[0] === 0xfe && data[1] === 0xff) text = swapUtf16(data.subarray(2)).toString('utf16le')
    else if (data[0] === 0xff && data[1] === 0xfe) text = data.subarray(2).toString('utf16le')
    else text = data.toString('utf16le')
  } else if (encoding === 2) text = swapUtf16(data).toString('utf16le')
  else text = data.toString('utf8')
  // v2.4 can separate multiple values with NUL; the first value is the one we use.
  return text.split('\u0000')[0].trim()
}

function parseId3Frames(body, version, extended) {
  const frames = {}
  let pos = 0
  if (extended) pos = version === 4 ? syncsafe(body, 0) : 4 + body.readUInt32BE(0)
  while (pos + 10 <= body.length) {
    const id = body.toString('latin1', pos, pos + 4)
    if (!/^[A-Z0-9]{4}$/.test(id)) break
    const size = version === 4 ? syncsafe(body, pos + 4) : body.readUInt32BE(pos + 4)
    const start = pos + 10
    const end = start + size
    if (size <= 0 || end > body.length) break
    if (!(id in frames)) frames[id] = body.subarray(start, end)
    pos = end
  }
  return frames
}

// APIC: encoding, MIME type (NUL-terminated), picture type byte, description (NUL-terminated), then image bytes.
function parseCover(data) {
  if (!data || data.length < 4) return null
  const encoding = data[0]
  const mimeEnd = data.indexOf(0, 1)
  if (mimeEnd < 0) return null
  const mime = data.toString('latin1', 1, mimeEnd) || 'image/jpeg'
  let pos = mimeEnd + 2
  if (encoding === 1 || encoding === 2) {
    while (pos + 1 < data.length && !(data[pos] === 0 && data[pos + 1] === 0)) pos += 2
    pos += 2
  } else {
    const descEnd = data.indexOf(0, pos)
    if (descEnd < 0) return null
    pos = descEnd + 1
  }
  const image = data.subarray(pos)
  if (!image.length || image.length > MAX_COVER_BYTES) return null
  return `data:${mime};base64,${image.toString('base64')}`
}

async function readId3Tags(path) {
  const handle = await open(path, 'r')
  try {
    const head = Buffer.alloc(10)
    const { bytesRead } = await handle.read(head, 0, 10, 0)
    if (bytesRead < 10 || head.toString('latin1', 0, 3) !== 'ID3') return {}
    const version = head[3]
    if (version !== 3 && version !== 4) return {}
    const extended = Boolean(head[5] & 0x40)
    const size = Math.min(syncsafe(head, 6), MAX_TAG_BYTES)
    const body = Buffer.alloc(size)
    await handle.read(body, 0, size, 10)
    const frames = parseId3Frames(body, version, extended)
    const text = (frame) => (frame ? decodeId3Text(frame) : '')
    return {
      title: text(frames.TIT2),
      artist: text(frames.TPE1),
      album: text(frames.TALB),
      bpm: text(frames.TBPM),
      key: text(frames.TKEY),
      cover: parseCover(frames.APIC),
    }
  } finally {
    await handle.close()
  }
}

// ID3 is read only from files that start with an ID3v2 tag (MP3). Other formats fall back to "Artist - Title" names.
function parseFileName(path) {
  const base = basename(path, extname(path))
  const match = base.match(/^(.+?)\s+-\s+(.+)$/)
  return match ? { artist: match[1].trim(), title: match[2].trim() } : { artist: '', title: base.trim() }
}

async function readTrackMetadata(path) {
  const fallback = parseFileName(path)
  let tags = {}
  try {
    tags = await readId3Tags(path)
  } catch {
    tags = {}
  }
  const bpm = parseFloat(tags.bpm)
  return {
    title: tags.title || fallback.title,
    artist: tags.artist || fallback.artist,
    album: tags.album || '',
    bpm: Number.isFinite(bpm) && bpm > 0 ? Math.round(bpm * 100) / 100 : null,
    key: tags.key || '',
    cover: tags.cover || null,
  }
}

// ---------- folder scan & track access ----------

async function collectAudioFiles(dir, out, depth = 0) {
  if (depth > MAX_DEPTH || out.length >= MAX_TRACKS) return
  let entries
  try {
    entries = await readdir(dir, { withFileTypes: true })
  } catch {
    return
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))
  for (const entry of entries) {
    if (out.length >= MAX_TRACKS) return
    if (entry.name.startsWith('.')) continue
    const full = join(dir, entry.name)
    if (entry.isDirectory()) await collectAudioFiles(full, out, depth + 1)
    else if (entry.isFile() && AUDIO_EXTENSIONS.has(extname(entry.name).toLowerCase())) out.push(full)
  }
}

async function scanFolder(root) {
  const files = []
  await collectAudioFiles(root, files)
  const tracks = []
  for (const path of files) {
    const info = await stat(path).catch(() => null)
    if (!info) continue
    const meta = await readTrackMetadata(path)
    tracks.push({
      id: registerTrack(path, info.size),
      ...meta,
      fileName: basename(path),
      ext: extname(path).slice(1).toLowerCase(),
      size: info.size,
      folder: relative(root, dirname(path)) || basename(root),
    })
  }
  return { folder: basename(root), truncated: files.length >= MAX_TRACKS, tracks }
}

async function pickAndScanFolder() {
  const win = deps.getWindow()
  const options = { title: 'Choose a music folder', properties: ['openDirectory'] }
  const result = win ? await deps.dialog.showOpenDialog(win, options) : await deps.dialog.showOpenDialog(options)
  if (result.canceled || result.filePaths.length === 0) {
    return { canceled: true, folder: '', truncated: false, tracks: [] }
  }
  return { canceled: false, ...(await scanFolder(result.filePaths[0])) }
}

async function readTrack(id) {
  const entry = registry.get(String(id))
  if (!entry) throw new Error('Unknown track.')
  if (entry.size > MAX_READ_BYTES) throw new Error('Track is too large to load.')
  const buffer = await readFile(entry.path)
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
}

async function saveRender({ fileName, bytes }) {
  const data = toBuffer(bytes)
  if (data.length > MAX_WRITE_BYTES) throw new Error('Rendered file is too large.')
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('Rendered output is not a valid WAV file.')
  }
  const dir = join(deps.getUserDataPath(), 'dj-studio', 'BYOM DJ Edits')
  await mkdir(dir, { recursive: true })
  const base = safeFileName(fileName).replace(/\.wav$/i, '')
  const name = `${base}.wav`
  const path = join(dir, name)
  await writeFile(path, data)
  return { id: registerTrack(path, data.length), fileName: name }
}

// ---------- USB drives ----------

async function queryWindowsRemovable() {
  const script =
    'Get-CimInstance Win32_LogicalDisk -Filter "DriveType=2" | Select-Object DeviceID,VolumeName,FileSystem | ConvertTo-Json -Compress'
  try {
    const { stdout } = await execFileAsync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-Command', script],
      { timeout: 10000, windowsHide: true },
    )
    const text = stdout.trim()
    if (!text) return new Map()
    const parsed = JSON.parse(text)
    const rows = Array.isArray(parsed) ? parsed : [parsed]
    return new Map(
      rows.map((row) => [
        String(row.DeviceID).replace(':', '').toUpperCase(),
        { label: row.VolumeName || '', fs: row.FileSystem || '' },
      ]),
    )
  } catch {
    return new Map()
  }
}

async function probeWindowsDrives() {
  const letters = []
  for (let code = 67; code <= 90; code += 1) {
    const letter = String.fromCharCode(code)
    try {
      await access(`${letter}:\\`)
      letters.push(letter)
    } catch {
      continue
    }
  }
  const key = letters.join('')
  // The WMI query is slow, so it only runs when the set of mounted letters changes.
  if (key !== windowsDriveKey) {
    windowsDriveKey = key
    windowsRemovable = await queryWindowsRemovable()
  }
  return letters
    .filter((letter) => windowsRemovable.has(letter))
    .map((letter) => ({
      id: `usb:${letter}`,
      mount: `${letter}:\\`,
      name: windowsRemovable.get(letter).label || `Drive ${letter}:`,
      fs: windowsRemovable.get(letter).fs,
    }))
}

async function probeMacDrives() {
  const names = await readdir('/Volumes').catch(() => [])
  const drives = []
  for (const name of names) {
    const mount = join('/Volumes', name)
    let stdout
    try {
      ;({ stdout } = await execFileAsync('diskutil', ['info', mount], { timeout: 8000 }))
    } catch {
      continue
    }
    const field = (label) => {
      const match = stdout.match(new RegExp(`^\\s*${label}:\\s*(.+)$`, 'm'))
      return match ? match[1].trim() : ''
    }
    const protocol = field('Protocol')
    const removable = field('Removable Media')
    if (!/USB/i.test(protocol) && !/^Removable/i.test(removable)) continue
    drives.push({
      id: `usb:${mount}`,
      mount: `${mount}/`,
      name: field('Volume Name') || name,
      fs: field('File System Personality'),
    })
  }
  return drives
}

async function refreshDrives() {
  const candidates = process.platform === 'win32'
    ? await probeWindowsDrives()
    : process.platform === 'darwin'
      ? await probeMacDrives()
      : []
  const next = new Map()
  for (const drive of candidates) {
    try {
      const stats = await statfs(drive.mount)
      next.set(drive.id, {
        ...drive,
        freeBytes: Number(stats.bavail) * Number(stats.bsize),
        totalBytes: Number(stats.blocks) * Number(stats.bsize),
      })
    } catch {
      continue
    }
  }
  usbDrives = next
  usbSignature = [...next.keys()].sort().join('|')
  return next
}

// The renderer never sees mount paths. It only gets id, name, filesystem and space.
function publicDrives() {
  return [...usbDrives.values()].map(({ mount: _mount, ...drive }) => drive)
}

async function listUsbDrives() {
  await refreshDrives()
  return publicDrives()
}

function requireDrive(driveId) {
  const drive = usbDrives.get(String(driveId))
  if (!drive) throw new Error('USB drive is not connected.')
  return drive
}

function pushToWindow(channel, payload) {
  const win = deps.getWindow()
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
}

function startUsbWatch() {
  if (watchTimer) return
  const tick = async () => {
    if (polling) return
    polling = true
    try {
      const before = usbSignature
      await refreshDrives()
      if (usbSignature !== before) pushToWindow('dj-studio:usb-changed', publicDrives())
    } catch {
      // Drive polling is best-effort; the next tick retries.
    } finally {
      polling = false
    }
  }
  tick()
  watchTimer = setInterval(tick, USB_POLL_MS)
}

// ---------- export ----------

function sanitizeCues(list) {
  const cues = Array.isArray(list) ? list : []
  return cues
    .filter((cue) => cue && Number.isInteger(cue.num) && cue.num >= 0 && cue.num <= 7
      && Number.isFinite(cue.sec) && cue.sec >= 0)
    .slice(0, 8)
    .map((cue) => ({ num: cue.num, sec: cue.sec }))
}

const finiteOr = (value, fallback = 0) => (Number.isFinite(Number(value)) ? Number(value) : fallback)

// Analysis values sent by the renderer for Serato tags and ANLZ files. Anything malformed becomes a safe default.
function sanitizeAnalysis(input) {
  const source = input && typeof input === 'object' ? input : {}
  return {
    bpm: Math.min(300, Math.max(0, finiteOr(source.bpm))),
    firstBeat: Math.max(0, finiteOr(source.firstBeat)),
    durationSec: Math.max(0, finiteOr(source.durationSec)),
    cues: sanitizeCues(source.cues),
    preview: Array.isArray(source.preview)
      ? source.preview.slice(0, 400).map((value) => Math.min(255, Math.max(0, Math.round(finiteOr(value)))))
      : [],
  }
}

async function exportCopyTrack({ driveId, folder, fileName, sourceId, bytes, serato }) {
  await refreshDrives()
  const drive = requireDrive(driveId)
  const artistDir = safeSegment(folder || 'Unknown Artist')
  const name = safeFileName(fileName)
  const dir = join(drive.mount, 'BYOM_MUSIC', artistDir)
  const dest = join(dir, name)
  assertInside(drive.mount, dest)

  let source = null
  if (sourceId) {
    source = registry.get(String(sourceId))
    if (!source) throw new Error('Unknown track.')
  }
  const data = source ? null : toBuffer(bytes)
  const formatExt = extname(source ? source.path : name).toLowerCase()

  // Serato tags go only into the exported copy on the USB. The source file is never modified.
  let tagged = null
  if (serato && SERATO_TAGGABLE.has(formatExt)) {
    const original = source ? await readFile(source.path) : data
    const options = sanitizeAnalysis(serato)
    tagged = formatExt === '.mp3' ? applySeratoId3(original, options) : applySeratoAiff(original, options)
  }

  const size = tagged ? tagged.length : source ? source.size : data.length
  if (size > MAX_WRITE_BYTES) throw new Error('Track is too large to copy.')
  if (drive.freeBytes < size + MIN_FREE_MARGIN_BYTES) throw new Error('Not enough free space on the USB drive.')

  await mkdir(dir, { recursive: true })
  if (tagged) await writeFile(dest, tagged)
  else if (source) await copyFile(source.path, dest)
  else await writeFile(dest, data)
  return { relPath: `BYOM_MUSIC/${artistDir}/${name}`, size }
}

// ---------- library persistence ----------

function libraryFile() {
  return join(deps.getUserDataPath(), 'dj-studio', 'library.json')
}

// Returns the saved renderer state plus the ids whose files are no longer on disk. Paths never leave the main process.
async function loadLibrary() {
  let raw
  try {
    raw = await readFile(libraryFile(), 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return { state: null, missing: [] }
    throw error
  }
  if (raw.length > LIBRARY_MAX_BYTES) throw new Error('Library file is too large to load.')

  let data
  try {
    data = JSON.parse(raw)
  } catch {
    return { state: null, missing: [], error: 'Library file is unreadable and was ignored.' }
  }
  if (!data || data.version !== LIBRARY_VERSION || !data.state || typeof data.state !== 'object') {
    return { state: null, missing: [] }
  }

  const missing = []
  const files = data.files && typeof data.files === 'object' ? data.files : {}
  for (const [id, entry] of Object.entries(files)) {
    if (!TRACK_ID_PATTERN.test(id) || !entry || typeof entry.path !== 'string') continue
    const info = await stat(entry.path).catch(() => null)
    if (info && info.isFile()) {
      registry.set(id, { path: entry.path, size: info.size })
    } else {
      persistedFiles.set(id, { path: entry.path, size: Number(entry.size) || 0 })
      missing.push(id)
    }
  }
  return { state: data.state, missing }
}

// The renderer sends state with desktopId references only. Paths are stored here, in the main process file.
async function saveLibrary({ state }) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('Invalid library state.')
  const tracks = Array.isArray(state.tracks) ? state.tracks.slice(0, MAX_TRACKS) : []
  const files = {}
  for (const track of tracks) {
    const id = track && track.desktopId
    if (typeof id !== 'string' || !TRACK_ID_PATTERN.test(id)) continue
    const entry = registry.get(id) || persistedFiles.get(id)
    if (entry) files[id] = { path: entry.path, size: entry.size }
  }

  const json = JSON.stringify({
    version: LIBRARY_VERSION,
    savedAt: new Date().toISOString(),
    state: { ...state, tracks },
    files,
  })
  if (json.length > LIBRARY_MAX_BYTES) throw new Error('Library is too large to save.')

  const target = libraryFile()
  await mkdir(dirname(target), { recursive: true })
  const temp = `${target}.${process.pid}.tmp`
  await writeFile(temp, json, 'utf8')
  await rename(temp, target)
  return { tracks: tracks.length }
}


function isSafeRelPath(relPath) {
  return typeof relPath === 'string'
    && relPath.startsWith('BYOM_MUSIC/')
    && relPath.split('/').every((segment) => segment && segment !== '.' && segment !== '..')
}

const escapeXml = (value) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/"/g, '&quot;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')

// file://localhost URL for a path on the drive. Windows drive letters stay unencoded (E:/...).
function driveFileUrl(drive, relPath) {
  const base = drive.mount.replace(/\\/g, '/').replace(/\/+$/, '')
  const encodedBase = base
    .split('/')
    .map((segment) => (/^[A-Za-z]:$/.test(segment) || segment === '' ? segment : encodeURIComponent(segment)))
    .join('/')
  const prefix = encodedBase.startsWith('/') ? encodedBase : `/${encodedBase}`
  return `file://localhost${prefix}/${relPath.split('/').map(encodeURIComponent).join('/')}`
}

const KIND_BY_EXT = { mp3: 'MP3 File', wav: 'WAV File', aif: 'AIFF File', aiff: 'AIFF File' }

function buildRekordboxXml(drive, tracks, playlists, ids) {
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<DJ_PLAYLISTS Version="1.0.0">',
    '  <PRODUCT Name="BYOM DJ Studio" Version="1.0" Company="BYOM"/>',
    `  <COLLECTION Entries="${tracks.length}">`,
  ]
  for (const track of tracks) {
    const ext = extname(track.relPath).slice(1).toLowerCase()
    const attrs = [
      `TrackID="${ids.get(track.relPath)}"`,
      `Name="${escapeXml(track.title)}"`,
      `Artist="${escapeXml(track.artist)}"`,
      `Album="${escapeXml(track.album)}"`,
      `Kind="${KIND_BY_EXT[ext] || 'Audio File'}"`,
      `AverageBpm="${track.bpm ? Number(track.bpm).toFixed(2) : '0.00'}"`,
      `Tonality="${escapeXml(track.key)}"`,
      `TotalTime="${Math.round(Number(track.durationSec) || 0)}"`,
      `Location="${escapeXml(driveFileUrl(drive, track.relPath))}"`,
    ]
    const cues = (Array.isArray(track.cues) ? track.cues : [])
      .filter((cue) => Number.isInteger(cue.num) && cue.num >= 0 && cue.num <= 7 && Number.isFinite(cue.sec))
    if (track.bpm || cues.length) {
      lines.push(`    <TRACK ${attrs.join(' ')}>`)
      if (track.bpm) lines.push(`      <TEMPO Inizio="0.000" Bpm="${Number(track.bpm).toFixed(2)}" Metro="4/4" Battito="1"/>`)
      for (const cue of cues) {
        const letter = String.fromCharCode(65 + cue.num)
        lines.push(`      <POSITION_MARK Name="${letter}" Type="0" Start="${cue.sec.toFixed(3)}" Num="${cue.num}"/>`)
      }
      lines.push('    </TRACK>')
    } else {
      lines.push(`    <TRACK ${attrs.join(' ')}/>`)
    }
  }
  lines.push('  </COLLECTION>', '  <PLAYLISTS>', '    <NODE Type="0" Name="ROOT" Count="1">')
  lines.push(`      <NODE Type="0" Name="BYOM" Count="${playlists.length}">`)
  for (const playlist of playlists) {
    const keys = playlist.relPaths.filter((path) => ids.has(path))
    lines.push(`        <NODE Type="1" Name="${escapeXml(playlist.name)}" KeyType="0" Entries="${keys.length}">`)
    for (const path of keys) lines.push(`          <TRACK Key="${ids.get(path)}"/>`)
    lines.push('        </NODE>')
  }
  lines.push('      </NODE>', '    </NODE>', '  </PLAYLISTS>', '</DJ_PLAYLISTS>', '')
  return lines.join('\n')
}

// Serato crate: TLV chunks (4-char tag, big-endian length) with UTF-16BE strings.
// Layout follows the publicly documented crate structure and has not been verified against Serato DJ Pro.
function tlv(tag, data) {
  const header = Buffer.alloc(8)
  header.write(tag, 0, 4, 'latin1')
  header.writeUInt32BE(data.length, 4)
  return Buffer.concat([header, data])
}

const utf16be = (value) => swapUtf16(Buffer.from(value, 'utf16le'))

function buildSeratoCrate(relPaths) {
  return Buffer.concat([
    tlv('vrsn', utf16be('1.0/Serato ScratchLive Crate')),
    ...relPaths.map((path) => tlv('otrk', tlv('ptrk', utf16be(path)))),
  ])
}

async function exportWriteLibrary({ driveId, tracks, playlists }) {
  await refreshDrives()
  const drive = requireDrive(driveId)
  const libraryTracks = (Array.isArray(tracks) ? tracks : []).slice(0, MAX_TRACKS)
  if (libraryTracks.some((track) => !isSafeRelPath(track.relPath))) throw new Error('Invalid track path.')

  const ids = new Map()
  libraryTracks.forEach((track, index) => ids.set(track.relPath, index + 1))
  const safePlaylists = (Array.isArray(playlists) ? playlists : [])
    .map((playlist, index) => ({
      id: index + 1,
      name: safeFileName(playlist.name),
      relPaths: (Array.isArray(playlist.relPaths) ? playlist.relPaths : []).filter((path) => ids.has(path)),
    }))
    .filter((playlist) => playlist.relPaths.length > 0)

  await writeFile(join(drive.mount, 'BYOM_rekordbox.xml'), buildRekordboxXml(drive, libraryTracks, safePlaylists, ids), 'utf8')

  // Pioneer: export.pdb plus one ANLZ analysis file per track.
  const pdbTracks = []
  for (const track of libraryTracks) {
    const id = ids.get(track.relPath)
    const ext = extname(track.relPath).slice(1).toLowerCase()
    const size = await stat(join(drive.mount, track.relPath)).then((info) => info.size, () => 0)
    const analysis = sanitizeAnalysis({
      bpm: track.bpm,
      firstBeat: track.firstBeat,
      durationSec: track.durationSec,
      cues: track.cues,
      preview: track.preview,
    })
    const anlzDir = join(drive.mount, anlzRelDir(id))
    await mkdir(anlzDir, { recursive: true })
    await writeFile(join(anlzDir, 'ANLZ0000.DAT'), buildAnlzFile({
      path: `/${track.relPath}`,
      bpm: analysis.bpm,
      firstBeat: analysis.firstBeat,
      durationSec: analysis.durationSec,
      cues: analysis.cues,
      preview: analysis.preview,
    }))
    pdbTracks.push({
      id,
      title: track.title,
      artist: track.artist,
      genre: track.genre,
      key: track.key,
      bpm: analysis.bpm,
      durationSec: Math.round(analysis.durationSec),
      rating: Math.min(5, Math.max(0, Math.round(finiteOr(track.rating)))),
      fileName: basename(track.relPath),
      filePath: `/${track.relPath}`,
      fileSize: size,
      fileType: fileTypeFor(ext),
      sampleRate: 44100,
      sampleDepth: ext === 'wav' || ext === 'aif' || ext === 'aiff' ? 24 : 16,
      analyzePath: `/${anlzRelDir(id)}/ANLZ0000.DAT`,
    })
  }
  const pioneerDir = join(drive.mount, 'PIONEER', 'rekordbox')
  await mkdir(pioneerDir, { recursive: true })
  const pdbPlaylists = safePlaylists.map((playlist) => ({
    id: playlist.id,
    name: playlist.name,
    trackIds: playlist.relPaths.map((path) => ids.get(path)),
  }))
  await writeFile(join(pioneerDir, 'export.pdb'), buildExportPdb({ tracks: pdbTracks, playlists: pdbPlaylists }))

  const crateDir = join(drive.mount, '_Serato_', 'Subcrates')
  await mkdir(crateDir, { recursive: true })
  for (const playlist of safePlaylists) {
    await writeFile(join(crateDir, `${playlist.name}.crate`), buildSeratoCrate(playlist.relPaths))
  }
  return {
    xmlPath: 'BYOM_rekordbox.xml',
    pdbPath: 'PIONEER/rekordbox/export.pdb',
    tracks: libraryTracks.length,
    crates: safePlaylists.length,
  }
}

export {
  exportCopyTrack,
  exportWriteLibrary,
  listUsbDrives,
  loadLibrary,
  pickAndScanFolder,
  readTrack,
  saveLibrary,
  saveRender,
  startUsbWatch,
}

