// Binary writers for DJ USB exports: Pioneer rekordbox DeviceSQL (export.pdb), ANLZ analysis files (.DAT),
// and Serato ID3v2 GEOB tags. Layouts follow the public rekordbox (Deep Symmetry) and Serato tag documentation.
// They are NOT verified against Pioneer CDJ/XDJ hardware or Serato DJ Pro. Treat them as best-effort output.

const PAGE_SIZE = 4096
const PAGE_HEADER = 0x28
const GROUP_ROWS = 16
const GROUP_BYTES = 36
const TABLE_COUNT = 20
const FLAG_INDEX = 0x64
const FLAG_DATA = 0x34
const NO_PAGE = 0xffffffff
const TRACK_ROW_HEADER = 0x88
const PREVIEW_BYTES = 400
const SERATO_MIN_PAYLOAD = 470

const TABLE = { tracks: 0, genres: 1, artists: 2, keys: 5, playlistTree: 7, playlistEntries: 8 }

// Camelot code to musical key name, as rekordbox displays it.
const CAMELOT_NAMES = {
  '1A': 'Abm', '1B': 'B', '2A': 'Ebm', '2B': 'F#', '3A': 'Bbm', '3B': 'Db',
  '4A': 'Fm', '4B': 'Ab', '5A': 'Cm', '5B': 'Eb', '6A': 'Gm', '6B': 'Bb',
  '7A': 'Dm', '7B': 'F', '8A': 'Am', '8B': 'C', '9A': 'Em', '9B': 'G',
  '10A': 'Bm', '10B': 'D', '11A': 'F#m', '11B': 'A', '12A': 'C#m', '12B': 'E',
}
const FILE_TYPES = { mp3: 1, m4a: 4, flac: 5, wav: 11, aif: 12, aiff: 12 }
// Same palette as the Hot Cue colors in the DJ Studio renderer.
const CUE_RGB = [
  [239, 68, 68], [245, 158, 11], [16, 185, 129], [56, 189, 248],
  [167, 139, 250], [244, 114, 182], [250, 204, 21], [52, 211, 153],
]

const pad4 = (buf) => {
  const extra = (4 - (buf.length % 4)) % 4
  return extra ? Buffer.concat([buf, Buffer.alloc(extra)]) : buf
}
const u32 = (value) => {
  const buf = Buffer.alloc(4)
  buf.writeUInt32LE(clampUint(value, 0xffffffff), 0)
  return buf
}
const clampUint = (value, max) => Math.min(max, Math.max(0, Math.round(Number(value) || 0)))
const hex8 = (value) => clampUint(value, 0xffffffff).toString(16).toUpperCase().padStart(8, '0')

// Short ASCII strings use a one-byte header ((length + 1) << 1 | 1). Everything else uses the long UTF-16LE form.
function dbString(value) {
  const text = String(value ?? '').slice(0, 500)
  if (/^[\x20-\x7e]*$/.test(text) && text.length <= 126) {
    const body = Buffer.from(text, 'latin1')
    return Buffer.concat([Buffer.from([((body.length + 1) << 1) | 1]), body])
  }
  const body = Buffer.from(text, 'utf16le')
  const header = Buffer.alloc(4)
  header[0] = 0x90
  header.writeUInt16LE(Math.min(body.length + 4, 0xffff), 1)
  return Buffer.concat([header, body])
}

// ---------- DeviceSQL export.pdb ----------

function trackRow(track) {
  const strings = Array.from({ length: 21 }, () => '')
  strings[14] = track.analyzePath
  strings[17] = track.title
  strings[19] = track.fileName
  strings[20] = track.filePath
  const encoded = strings.map(dbString)
  const offsets = []
  let cursor = TRACK_ROW_HEADER
  for (const piece of encoded) {
    offsets.push(cursor)
    cursor += piece.length
  }
  const row = Buffer.alloc(cursor)
  row.writeUInt16LE(0x24, 0)
  row.writeUInt32LE(clampUint(track.sampleRate, 0xffffffff), 0x08)
  row.writeUInt32LE(clampUint(track.fileSize, 0xffffffff), 0x10)
  row.writeUInt32LE(track.keyId, 0x20)
  row.writeUInt32LE(clampUint(track.bpm * 100, 0xffffffff), 0x38)
  row.writeUInt32LE(track.genreId, 0x3c)
  row.writeUInt32LE(track.artistId, 0x44)
  row.writeUInt32LE(track.id, 0x48)
  row.writeUInt16LE(track.sampleDepth, 0x52)
  row.writeUInt16LE(clampUint(track.durationSec, 0xffff), 0x54)
  row.writeUInt8(clampUint(track.rating * 51, 0xff), 0x59)
  row.writeUInt16LE(track.fileType, 0x5a)
  row.writeUInt16LE(3, 0x5c)
  offsets.forEach((offset, i) => row.writeUInt16LE(offset, 0x5e + 2 * i))
  encoded.forEach((piece, i) => piece.copy(row, offsets[i]))
  return pad4(row)
}

// Near artist row: subtype 0x60, id at 4, name offset byte at 9 (the name always starts at byte 10).
function artistRow(id, name) {
  const head = Buffer.alloc(10)
  head.writeUInt16LE(0x60, 0)
  head.writeUInt32LE(id, 4)
  head[9] = 10
  return pad4(Buffer.concat([head, dbString(name)]))
}

// Packs rows into data pages. Each page is returned as a list of rows that fit together with its row index.
function packRows(rows) {
  const chunks = []
  let current = []
  let used = 0
  for (const row of rows) {
    if (row.length > PAGE_SIZE - PAGE_HEADER - GROUP_BYTES) throw new Error('Row is too large for a DeviceSQL page.')
    const groups = Math.ceil((current.length + 1) / GROUP_ROWS)
    if (PAGE_HEADER + used + row.length + groups * GROUP_BYTES > PAGE_SIZE) {
      chunks.push(current)
      current = []
      used = 0
    }
    current.push(row)
    used += row.length
  }
  chunks.push(current)
  return chunks
}

function renderPage({ index, type, flags, next, rows }) {
  const page = Buffer.alloc(PAGE_SIZE)
  const count = rows.length
  page.writeUInt32LE(index, 4)
  page.writeUInt32LE(type, 8)
  page.writeUInt32LE(next, 0x0c)
  page.writeUInt32LE(1, 0x14)
  // Row offset count (low 13 bits) and row count (11 bits above it), packed into 3 bytes.
  page.writeUIntLE((count & 0x1fff) | ((count & 0x7ff) << 13), 0x18, 3)
  page[0x1b] = flags

  const groups = Math.ceil(count / GROUP_ROWS)
  let pos = PAGE_HEADER
  for (let g = 0; g < groups; g += 1) {
    const groupStart = PAGE_SIZE - GROUP_BYTES * (g + 1)
    let presence = 0
    for (let slot = 0; slot < GROUP_ROWS; slot += 1) {
      const k = g * GROUP_ROWS + slot
      if (k >= count) break
      // Row offsets are stored in reverse order inside each 36-byte group.
      page.writeUInt16LE(pos - PAGE_HEADER, groupStart + 2 * (GROUP_ROWS - 1 - slot))
      presence |= 1 << slot
      rows[k].copy(page, pos)
      pos += rows[k].length
    }
    page.writeUInt16LE(presence, groupStart + 32)
    page.writeUInt16LE(0, groupStart + 34)
  }
  page.writeUInt16LE(PAGE_SIZE - groups * GROUP_BYTES - pos, 0x1c)
  page.writeUInt16LE(pos - PAGE_HEADER, 0x1e)
  return page
}

function assembleDatabase(rowsByType) {
  const out = [null]
  const tables = []
  let next = 1
  for (let type = 0; type < TABLE_COUNT; type += 1) {
    const chunks = packRows(rowsByType[type] || [])
    const indexPage = next
    next += 1
    const dataPages = chunks.map(() => {
      next += 1
      return next - 1
    })
    out[indexPage] = renderPage({ index: indexPage, type, flags: FLAG_INDEX, next: dataPages[0], rows: [] })
    chunks.forEach((rows, i) => {
      out[dataPages[i]] = renderPage({
        index: dataPages[i],
        type,
        flags: FLAG_DATA,
        next: dataPages[i + 1] ?? NO_PAGE,
        rows,
      })
    })
    tables.push({ type, first: indexPage, last: dataPages[dataPages.length - 1], empty: next })
  }

  const header = Buffer.alloc(PAGE_SIZE)
  header.writeUInt32LE(PAGE_SIZE, 4)
  header.writeUInt32LE(TABLE_COUNT, 8)
  header.writeUInt32LE(next, 0x0c)
  header.writeUInt32LE(1, 0x14)
  tables.forEach((table, i) => {
    const offset = 0x1c + 16 * i
    header.writeUInt32LE(table.type, offset)
    header.writeUInt32LE(table.empty, offset + 4)
    header.writeUInt32LE(table.first, offset + 8)
    header.writeUInt32LE(table.last, offset + 12)
  })
  out[0] = header
  return Buffer.concat(out)
}

// tracks: [{ id, title, artist, genre, key, bpm, durationSec, rating, fileName, filePath, fileSize, fileType,
//            sampleRate, sampleDepth, analyzePath }]; playlists: [{ id, name, trackIds }]
export function buildExportPdb({ tracks, playlists }) {
  const artists = new Map()
  const genres = new Map()
  const keys = new Map()
  const intern = (map, name) => {
    if (!name) return 0
    if (!map.has(name)) map.set(name, map.size + 1)
    return map.get(name)
  }
  const trackRows = tracks.map((track) => trackRow({
    ...track,
    artistId: intern(artists, track.artist),
    genreId: intern(genres, track.genre),
    keyId: intern(keys, CAMELOT_NAMES[String(track.key).toUpperCase()] || track.key),
  }))

  const rows = Array.from({ length: TABLE_COUNT }, () => [])
  rows[TABLE.tracks] = trackRows
  rows[TABLE.genres] = [...genres].map(([name, id]) => Buffer.concat([u32(id), dbString(name)]))
  rows[TABLE.artists] = [...artists].map(([name, id]) => artistRow(id, name))
  rows[TABLE.keys] = [...keys].map(([name, id]) => Buffer.concat([u32(id), u32(id), dbString(name)]))
  rows[TABLE.playlistTree] = playlists.map((playlist, i) => pad4(Buffer.concat([
    u32(0), u32(0), u32(i + 1), u32(playlist.id), u32(0), dbString(playlist.name),
  ])))
  const entries = []
  for (const playlist of playlists) {
    for (const trackId of playlist.trackIds) {
      entries.push(Buffer.concat([u32(entries.length + 1), u32(trackId), u32(playlist.id)]))
    }
  }
  rows[TABLE.playlistEntries] = entries
  return assembleDatabase(rows.map((list) => list.map(pad4)))
}

export function fileTypeFor(ext) {
  return FILE_TYPES[ext] || 0
}

// Relative directory for a track's analysis files. The folder name is the track id in hex.
export function anlzRelDir(trackId) {
  return `PIONEER/USBANLZ/P000/${hex8(trackId)}`
}

// ---------- ANLZ .DAT (big-endian) ----------

const utf16be = (value) => {
  const le = Buffer.from(`${value}\u0000`, 'utf16le')
  for (let i = 0; i + 1 < le.length; i += 2) {
    const first = le[i]
    le[i] = le[i + 1]
    le[i + 1] = first
  }
  return le
}

function pathSection(path) {
  const text = utf16be(path)
  const head = Buffer.alloc(0x10)
  head.write('PPTH', 0, 'latin1')
  head.writeUInt32BE(0x10, 4)
  head.writeUInt32BE(0x10 + text.length, 8)
  head.writeUInt32BE(text.length, 0x0c)
  return Buffer.concat([head, text])
}

// Constant-tempo beat grid: one entry per beat from firstBeat until the end of the track.
function beatSection({ bpm, firstBeat, durationSec }) {
  const beats = []
  if (bpm > 0 && durationSec > 0) {
    const period = 60 / bpm
    const count = Math.min(0xffff, Math.max(0, Math.floor((durationSec - firstBeat) / period) + 1))
    for (let i = 0; i < count; i += 1) {
      const entry = Buffer.alloc(8)
      entry.writeUInt16BE(i % 4 + 1, 0)
      entry.writeUInt16BE(clampUint(bpm * 100, 0xffff), 2)
      entry.writeUInt32BE(clampUint((firstBeat + i * period) * 1000, 0xffffffff), 4)
      beats.push(entry)
    }
  }
  const head = Buffer.alloc(0x18)
  head.write('PQTZ', 0, 'latin1')
  head.writeUInt32BE(0x18, 4)
  head.writeUInt32BE(0x18 + 8 * beats.length, 8)
  head.writeUInt32BE(beats.length, 0x14)
  return Buffer.concat([head, ...beats])
}

// Hot cues A to H (hot cue numbers 1 to 8) in a PCOB section.
function cueSection(cues) {
  const entries = cues.map(({ num, sec }) => {
    const entry = Buffer.alloc(0x38)
    entry.write('PCPT', 0, 'latin1')
    entry.writeUInt32BE(0x1c, 4)
    entry.writeUInt32BE(0x38, 8)
    entry.writeUInt32BE(num + 1, 0x0c)
    entry.writeUInt32BE(clampUint(sec * 1000, 0xffffffff), 0x1c)
    entry.writeUInt32BE(0xffffffff, 0x20)
    return entry
  })
  const head = Buffer.alloc(0x18)
  head.write('PCOB', 0, 'latin1')
  head.writeUInt32BE(0x18, 4)
  head.writeUInt32BE(0x18 + 0x38 * entries.length, 8)
  head.writeUInt32BE(1, 0x0c)
  head.writeUInt16BE(entries.length, 0x14)
  return Buffer.concat([head, ...entries])
}

// Waveform preview: 400 bytes, height in the low 5 bits and whiteness in the high 3 bits.
function waveSection(preview) {
  const body = Buffer.alloc(PREVIEW_BYTES)
  if (Array.isArray(preview)) {
    for (let i = 0; i < PREVIEW_BYTES && i < preview.length; i += 1) body[i] = clampUint(preview[i], 0xff)
  }
  const head = Buffer.alloc(0x14)
  head.write('PWAV', 0, 'latin1')
  head.writeUInt32BE(0x14, 4)
  head.writeUInt32BE(0x14 + PREVIEW_BYTES, 8)
  head.writeUInt32BE(1, 0x0c)
  head.writeUInt32BE(PREVIEW_BYTES, 0x10)
  return Buffer.concat([head, body])
}

export function buildAnlzFile({ path, bpm, firstBeat, durationSec, cues, preview }) {
  const body = Buffer.concat([
    pathSection(path),
    beatSection({ bpm, firstBeat, durationSec }),
    cueSection(cues),
    waveSection(preview),
  ])
  const header = Buffer.alloc(0x1c)
  header.write('PMAI', 0, 'latin1')
  header.writeUInt32BE(0x1c, 4)
  header.writeUInt32BE(0x1c + body.length, 8)
  return Buffer.concat([header, body])
}

// ---------- Serato ----------

// Serato stores markers as base64 text after a two-byte version prefix. The payload is padded to a minimum length.
export function seratoMarkers2(cues) {
  const entries = cues.map(({ num, sec }) => {
    const name = Buffer.from(`Cue ${String.fromCharCode(65 + num)}\u0000`, 'utf8')
    const [r, g, b] = CUE_RGB[num]
    const data = Buffer.concat([
      Buffer.from([0x00, num]),
      Buffer.from(u32BE(clampUint(sec * 1000, 0xffffffff))),
      Buffer.from([0x00, 0x00, r, g, b, 0x00, 0x00]),
      name,
    ])
    return Buffer.concat([Buffer.from('CUE\u0000', 'latin1'), Buffer.from(u32BE(data.length)), data])
  })
  const encoded = Buffer.from(Buffer.concat(entries).toString('base64'), 'latin1')
  const payload = Buffer.concat([Buffer.from([0x01, 0x01]), encoded])
  return payload.length >= SERATO_MIN_PAYLOAD
    ? payload
    : Buffer.concat([payload, Buffer.alloc(SERATO_MIN_PAYLOAD - payload.length)])
}

// Beat grid: a non-terminal marker at the first beat and a terminal marker carrying the BPM.
export function seratoBeatGrid({ bpm, firstBeat, durationSec }) {
  if (!(bpm > 0) || !(durationSec > 0)) return null
  const period = 60 / bpm
  const beatsToEnd = Math.max(0, Math.floor((durationSec - firstBeat) / period))
  const first = Buffer.alloc(8)
  first.writeFloatBE(firstBeat, 0)
  first.writeUInt32BE(beatsToEnd, 4)
  const terminal = Buffer.alloc(8)
  terminal.writeFloatBE(durationSec, 0)
  terminal.writeFloatBE(bpm, 4)
  return Buffer.concat([Buffer.from([0x01, 0x00]), Buffer.from(u32BE(2)), first, terminal, Buffer.from([0x00])])
}

function u32BE(value) {
  const buf = Buffer.alloc(4)
  buf.writeUInt32BE(clampUint(value, 0xffffffff), 0)
  return buf
}

const syncsafe = (n) => Buffer.from([(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f])
const syncsafeRead = (buf, offset) =>
  (buf[offset] << 21) | (buf[offset + 1] << 14) | (buf[offset + 2] << 7) | buf[offset + 3]

const SERATO_DESCRIPTIONS = ['Serato BeatGrid', 'Serato Markers2']

// Reads an existing ID3v2.3 or v2.4 tag so its frames can be kept. Other versions are dropped (not copied).
function readExistingId3(buf) {
  if (buf.length < 10 || buf.toString('latin1', 0, 3) !== 'ID3') return { version: 0, frames: [], audioStart: 0 }
  const version = buf[3]
  const size = syncsafeRead(buf, 6)
  const hasFooter = version === 4 && Boolean(buf[5] & 0x10)
  const audioStart = 10 + size + (hasFooter ? 10 : 0)
  if (version !== 3 && version !== 4) return { version, frames: [], audioStart }

  const end = 10 + size
  let pos = 10
  if (buf[5] & 0x40) pos += version === 4 ? syncsafeRead(buf, 10) : 4 + buf.readUInt32BE(10)
  const frames = []
  while (pos + 10 <= end) {
    const id = buf.toString('latin1', pos, pos + 4)
    if (!/^[A-Z0-9]{4}$/.test(id)) break
    const frameSize = version === 4 ? syncsafeRead(buf, pos + 4) : buf.readUInt32BE(pos + 4)
    const next = pos + 10 + frameSize
    if (frameSize <= 0 || next > end) break
    frames.push(buf.subarray(pos, next))
    pos = next
  }
  return { version, frames, audioStart }
}

const isSeratoFrame = (frame) =>
  frame.toString('latin1', 0, 4) === 'GEOB'
  && SERATO_DESCRIPTIONS.some((description) => frame.toString('latin1', 10, 200).includes(`${description}\u0000`))

function geobFrame(version, description, payload) {
  const body = Buffer.concat([
    Buffer.from([0x00]),
    Buffer.from('application/octet-stream\u0000', 'latin1'),
    Buffer.from([0x00]),
    Buffer.from(`${description}\u0000`, 'latin1'),
    payload,
  ])
  const head = Buffer.alloc(10)
  head.write('GEOB', 0, 'latin1')
  if (version === 4) syncsafe(body.length).copy(head, 4)
  else head.writeUInt32BE(body.length, 4)
  return Buffer.concat([head, body])
}

// Rewrites an MP3 with Serato GEOB tags. Existing frames are kept, and any previous Serato tags are replaced.
// Only the exported USB copy is changed. The source file is never modified.
export function applySeratoId3(mp3, { bpm, firstBeat, durationSec, cues }) {
  const existing = readExistingId3(mp3)
  const version = existing.version === 3 ? 3 : 4
  const beatGrid = seratoBeatGrid({ bpm, firstBeat, durationSec })
  const geobs = [
    beatGrid ? geobFrame(version, 'Serato BeatGrid', beatGrid) : null,
    geobFrame(version, 'Serato Markers2', seratoMarkers2(cues)),
  ].filter(Boolean)
  const body = Buffer.concat([...existing.frames.filter((frame) => !isSeratoFrame(frame)), ...geobs])
  const header = Buffer.alloc(10)
  header.write('ID3', 0, 'latin1')
  header[3] = version
  syncsafe(body.length).copy(header, 6)
  return Buffer.concat([header, body, mp3.subarray(existing.audioStart)])
}

// AIFF keeps ID3 in an 'ID3 ' chunk. Existing Serato tags are replaced and other chunks are kept as-is.
export function applySeratoAiff(aiff, options) {
  if (aiff.length < 12 || aiff.toString('latin1', 0, 4) !== 'FORM' || aiff.toString('latin1', 8, 12) !== 'AIFF') {
    throw new Error('Not an AIFF file.')
  }
  const chunks = []
  let existingTag = Buffer.alloc(0)
  let pos = 12
  while (pos + 8 <= aiff.length) {
    const id = aiff.toString('latin1', pos, pos + 4)
    const size = aiff.readUInt32BE(pos + 4)
    const padded = size + (size & 1)
    const data = aiff.subarray(pos + 8, Math.min(aiff.length, pos + 8 + size))
    if (id === 'ID3 ') existingTag = data
    else chunks.push(aiff.subarray(pos, Math.min(aiff.length, pos + 8 + padded)))
    pos += 8 + padded
  }
  const tag = applySeratoId3(existingTag, options)
  const tagChunk = Buffer.concat([
    Buffer.from('ID3 ', 'latin1'),
    u32BE(tag.length),
    tag,
    Buffer.alloc(tag.length & 1),
  ])
  const body = Buffer.concat([Buffer.from('AIFF', 'latin1'), ...chunks, tagChunk])
  const header = Buffer.alloc(8)
  header.write('FORM', 0, 'latin1')
  header.writeUInt32BE(body.length, 4)
  return Buffer.concat([header, body])
}
