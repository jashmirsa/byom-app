import { app, BrowserWindow, dialog, ipcMain, net, protocol, session, shell, WebContentsView } from 'electron'
import { spawn } from 'node:child_process'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { allowPluginFrameSource, createPluginManager, PLUGIN_SCHEME, PLUGIN_SCHEME_PRIVILEGES } from './pluginManager.js'
import {
  configureDjStudio,
  exportCopyTrack,
  exportWriteLibrary,
  loadLibrary,
  saveLibrary,
  listUsbDrives,
  pickAndScanFolder,
  readTrack,
  resolveRegisteredTrackPath,
  saveRender,
  startUsbWatch,
} from './djStudio.js'

const electronDir = fileURLToPath(new URL('.', import.meta.url))
let repositoryRoot
let activeGitProcess = null
let gitBusy = false
let mainWindow = null
let pluginManager = null

// Must run before app ready so the plugin scheme can be loaded by iframes.
// byom-media streams registered DJ Studio audio files (stream + fetch) to the plugin iframe, with CORS for its opaque origin.
const MEDIA_SCHEME = 'byom-media'
protocol.registerSchemesAsPrivileged([
  PLUGIN_SCHEME_PRIVILEGES,
  { scheme: MEDIA_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
])

const PRODUCTION_HOST = 'byom.co.za'

function getTrustedInternalUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    const isByomHost = url.hostname === PRODUCTION_HOST || url.hostname.endsWith(`.${PRODUCTION_HOST}`)
    if (isByomHost && ['https:', 'http:'].includes(url.protocol)) {
      if (app.isPackaged && url.protocol === 'http:') url.protocol = 'https:'
      return url.href
    }
    if (!app.isPackaged && url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname) && url.port === '5173') {
      return url.href
    }
    return null
  } catch {
    return null
  }
}

function openExternalUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) return
    void shell.openExternal(url.href).catch((error) => console.error('Could not open external URL:', error))
  } catch {
    // Ignore invalid or unsupported navigation targets.
  }
}

async function getRepositoryRoot() {
  if (process.env.BYOM_REPOSITORY_PATH) return process.env.BYOM_REPOSITORY_PATH
  if (repositoryRoot) return repositoryRoot
  try {
    const saved = JSON.parse(await readFile(join(app.getPath('userData'), 'command-center.json'), 'utf8'))
    if (typeof saved.repositoryRoot === 'string' && saved.repositoryRoot) repositoryRoot = saved.repositoryRoot
  } catch {
    // No repository has been selected in this installation yet.
  }
  return repositoryRoot || (app.isPackaged ? process.cwd() : resolve(electronDir, '..'))
}

function sendGitLog(event, line, stream = 'stdout') {
  if (!event.sender.isDestroyed()) event.sender.send('git:log', { line, stream })
}

function runGit(event, args) {
  return new Promise((resolveResult) => {
    let stdout = ''
    let stderr = ''
    let buffer = { stdout: '', stderr: '' }
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      activeGitProcess = null
      resolveResult({ ...result, stdout, stderr })
    }
    getRepositoryRoot().then((cwd) => {
      const child = spawn('git', args, { cwd, windowsHide: true, shell: false })
      activeGitProcess = child

      const readLines = (chunk, stream) => {
        const text = chunk.toString()
        if (stream === 'stdout') stdout += text
        else stderr += text
        buffer[stream] += text
        const lines = buffer[stream].split(/\r?\n/)
        buffer[stream] = lines.pop() ?? ''
        for (const line of lines) if (line) sendGitLog(event, line, stream)
      }

      child.stdout.on('data', (chunk) => readLines(chunk, 'stdout'))
      child.stderr.on('data', (chunk) => readLines(chunk, 'stderr'))
      child.on('error', (error) => {
        sendGitLog(event, `Could not start Git: ${error.message}`, 'error')
        finish({ ok: false, error: error.message, code: null })
      })
      child.on('close', (code) => {
        for (const stream of ['stdout', 'stderr']) {
          if (buffer[stream]) sendGitLog(event, buffer[stream], stream)
        }
        finish({ ok: code === 0, error: code === 0 ? null : `Git exited with code ${code}.`, code })
      })
    }).catch((error) => finish({ ok: false, error: error.message, code: null }))
  })
}

async function hasGitRepository() {
  const projectRoot = await getRepositoryRoot()
  try {
    await access(join(projectRoot, '.git'))
    return projectRoot
  } catch {
    return null
  }
}

ipcMain.handle('git:choose-repository', async () => {
  const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] })
  if (result.canceled || !result.filePaths[0]) return { ok: false, cancelled: true }
  const selected = result.filePaths[0]
  try {
    await access(join(selected, '.git'))
  } catch {
    return { ok: false, error: 'Select the root folder of a Git checkout. Its .git entry was not found.' }
  }
  const settingsPath = join(app.getPath('userData'), 'command-center.json')
  try {
    await mkdir(app.getPath('userData'), { recursive: true })
    await writeFile(settingsPath, JSON.stringify({ repositoryRoot: selected }, null, 2), 'utf8')
    repositoryRoot = selected
    return { ok: true, repositoryRoot }
  } catch (error) {
    return { ok: false, error: `Could not save the repository location: ${error.message}` }
  }
})

ipcMain.handle('git:get-status', async (event) => {
  const projectRoot = await hasGitRepository()
  if (!projectRoot) {
    const candidate = await getRepositoryRoot()
    return {
      ok: false,
      branch: 'Unavailable',
      isClean: false,
      files: [],
      repositoryRoot: candidate,
      error: `No local Git repository found at ${candidate}. Choose a local checkout folder to use Git from this app.`,
    }
  }
  const result = await runGit(event, ['status', '--short', '--branch'])
  const lines = result.stdout.split(/\r?\n/).filter(Boolean)
  const branchLine = lines.find((line) => line.startsWith('## ')) ?? ''
  const branch = branchLine.slice(3).split('...')[0] || 'Detached HEAD'
  const files = lines.filter((line) => !line.startsWith('## ')).map((line) => line.slice(3).trim())
  return { ok: result.ok, branch, isClean: result.ok && files.length === 0, files, error: result.error, repositoryRoot: projectRoot }
})

ipcMain.handle('git:pull', async (event) => {
  if (gitBusy) return { ok: false, error: 'Another Git operation is already running.' }
  if (!(await hasGitRepository())) return { ok: false, error: `No local Git repository found at ${await getRepositoryRoot()}. Choose a local checkout folder first.` }
  gitBusy = true
  sendGitLog(event, '$ git pull', 'command')
  try {
    const result = await runGit(event, ['pull'])
    if (!result.ok && /no tracking information|no upstream branch/i.test(`${result.stderr}\n${result.stdout}`)) {
      result.error = 'This branch has no upstream configured. Set an upstream branch before pulling.'
    }
    return result
  } finally {
    gitBusy = false
  }
})

ipcMain.handle('git:push-live', async (event, commitMessage) => {
  if (gitBusy) return { ok: false, error: 'Another Git operation is already running.' }
  if (typeof commitMessage !== 'string' || !commitMessage.trim() || commitMessage.length > 500) {
    return { ok: false, error: 'Enter a commit message between 1 and 500 characters.' }
  }
  if (!(await hasGitRepository())) return { ok: false, error: `No local Git repository found at ${await getRepositoryRoot()}. Choose a local checkout folder first.` }
  gitBusy = true
  try {
    for (const [label, args] of [
      ['$ git add .', ['add', '.']],
      [`$ git commit -m ${JSON.stringify(commitMessage.trim())}`, ['commit', '-m', commitMessage.trim()]],
      ['$ git push origin HEAD', ['push', 'origin', 'HEAD']],
    ]) {
      sendGitLog(event, label, 'command')
      const result = await runGit(event, args)
      if (!result.ok) {
        const output = `${result.stderr}\n${result.stdout}`
        if (args[0] === 'commit' && /nothing to commit|working tree clean/i.test(output)) {
          result.error = 'Nothing to commit: the working tree has no staged changes.'
        } else if (args[0] === 'push' && /no upstream|set-upstream/i.test(output)) {
          result.error = 'Could not push because this branch has no upstream. The configured push target is origin HEAD.'
        }
        return result
      }
    }
    return { ok: true, error: null }
  } finally {
    gitBusy = false
  }
})

const SOCIAL_PARTITION = 'persist:byom-social'
let socialView = null
let socialBounds = { x: 0, y: 0, width: 0, height: 0 }

// Returns a normalised http(s) href, or null for anything else.
function normalizeWebUrl(rawUrl) {
  try {
    const url = new URL(rawUrl)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch {
    return null
  }
}

function isMainWindowSender(event) {
  return Boolean(mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents)
}

function sendSocialNavigation(view) {
  if (!mainWindow || mainWindow.isDestroyed() || view.webContents.isDestroyed()) return
  mainWindow.webContents.send('social-view:navigated', {
    url: view.webContents.getURL(),
    canGoBack: view.webContents.canGoBack(),
    canGoForward: view.webContents.canGoForward(),
  })
}

let socialHeadersConfigured = false

// Desktop-only: lets the main window's pages embed byom-plugin: iframes. The web build and browsers are unaffected.
function configureMainWindowPluginFrames() {
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders }
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === 'content-security-policy') {
        responseHeaders[key] = responseHeaders[key].map(allowPluginFrameSource)
      }
    }
    callback({ responseHeaders })
  })
}

// Scoped to the social partition only, so the rest of the app keeps its own security headers.
function configureSocialSession() {
  if (socialHeadersConfigured) return
  socialHeadersConfigured = true
  session.fromPartition(SOCIAL_PARTITION).webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders }
    for (const key of Object.keys(responseHeaders)) {
      const name = key.toLowerCase()
      if (name === 'x-frame-options') {
        delete responseHeaders[key]
      } else if (name === 'content-security-policy' || name === 'content-security-policy-report-only') {
        responseHeaders[key] = responseHeaders[key].map((policy) => policy.replace(/frame-ancestors[^;]*;?/gi, ''))
      }
    }
    callback({ responseHeaders })
  })
}

function ensureSocialView() {
  if (socialView && !socialView.webContents.isDestroyed()) return socialView

  configureSocialSession()
  // Persistent partition keeps Instagram, TikTok and YouTube logins across restarts. No preload is attached to web content.
  const view = new WebContentsView({
    webPreferences: {
      partition: SOCIAL_PARTITION,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  view.webContents.setUserAgent(`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`)
  view.setVisible(false)

  const blockNonWebNavigation = (event, url) => {
    if (!normalizeWebUrl(url)) event.preventDefault()
  }
  view.webContents.on('will-navigate', blockNonWebNavigation)
  view.webContents.on('will-redirect', blockNonWebNavigation)
  view.webContents.on('did-navigate', () => sendSocialNavigation(view))
  view.webContents.on('did-navigate-in-page', () => sendSocialNavigation(view))
  view.webContents.setWindowOpenHandler(({ url }) => {
    const webUrl = normalizeWebUrl(url)
    if (webUrl) void view.webContents.loadURL(webUrl).catch((error) => console.error('Social view failed to load:', error))
    return { action: 'deny' }
  })

  mainWindow.contentView.addChildView(view)
  socialView = view
  return view
}

function setSocialBounds(rect) {
  const toPx = (value) => Math.max(0, Math.round(Number(value) || 0))
  socialBounds = { x: toPx(rect?.x), y: toPx(rect?.y), width: toPx(rect?.width), height: toPx(rect?.height) }
  if (socialView && !socialView.webContents.isDestroyed()) socialView.setBounds(socialBounds)
}

ipcMain.handle('social-view:open', (event, rawUrl) => {
  if (!isMainWindowSender(event)) return { ok: false, error: 'Untrusted request.' }
  const url = normalizeWebUrl(rawUrl)
  if (!url) return { ok: false, error: 'Only http and https links can be opened here.' }
  const view = ensureSocialView()
  view.setBounds(socialBounds)
  view.setVisible(true)
  if (view.webContents.getURL() !== url) {
    void view.webContents.loadURL(url).catch((error) => console.error('Social view failed to load:', error))
  }
  return { ok: true, error: null }
})

ipcMain.on('social-view:bounds', (event, rect) => {
  if (isMainWindowSender(event)) setSocialBounds(rect)
})

ipcMain.on('social-view:nav', (event, action) => {
  if (!isMainWindowSender(event) || !socialView || socialView.webContents.isDestroyed()) return
  const { webContents } = socialView
  if (action === 'back' && webContents.canGoBack()) webContents.goBack()
  else if (action === 'forward' && webContents.canGoForward()) webContents.goForward()
  else if (action === 'reload') webContents.reload()
})

ipcMain.on('social-view:hide', (event) => {
  if (isMainWindowSender(event) && socialView && !socialView.webContents.isDestroyed()) socialView.setVisible(false)
})

// Renderer-triggered plugin sync. Bundle downloads are checked against signed Supabase URLs, SHA-256 and manifest.
ipcMain.handle('plugins:sync', async (event, entries) => {
  if (!isMainWindowSender(event)) return { ok: false, error: 'Untrusted request.', installed: [], errors: [] }
  try {
    const result = await pluginManager.sync(entries)
    return { ok: true, error: null, ...result }
  } catch (error) {
    return { ok: false, error: error.message, installed: await pluginManager.listInstalled(), errors: [] }
  }
})

ipcMain.handle('plugins:list', async (event) => {
  if (!isMainWindowSender(event)) return []
  return pluginManager.listInstalled()
})

// Installs a .byom-plugin the user activated from the Install page. Bytes are verified against the license SHA-256.
ipcMain.handle('plugins:install', async (event, payload) => {
  if (!isMainWindowSender(event)) return { ok: false, error: 'Untrusted request.', installed: [] }
  try {
    const bytes = payload?.bytes
    if (!(bytes instanceof Uint8Array) && !(bytes instanceof ArrayBuffer)) throw new Error('No plugin bundle was provided.')
    const result = await pluginManager.installBundle({
      entry: {
        slug: payload?.entry?.slug,
        version: payload?.entry?.version,
        sha256_hash: payload?.entry?.sha256_hash,
      },
      bytes,
    })
    return { ok: true, error: null, ...result }
  } catch (error) {
    return { ok: false, error: error.message, installed: await pluginManager.listInstalled() }
  }
})

// DJ Studio file, USB and export handlers. Every call is checked against the main window sender.
// Errors are thrown so the renderer receives the real message.
function guardDjStudio(event) {
  if (!isMainWindowSender(event)) throw new Error('Untrusted request.')
}

ipcMain.handle('dj-studio:list-usb-drives', async (event) => {
  guardDjStudio(event)
  return listUsbDrives()
})

ipcMain.handle('dj-studio:pick-and-scan-folder', async (event) => {
  guardDjStudio(event)
  return pickAndScanFolder()
})

ipcMain.handle('dj-studio:read-track', async (event, id) => {
  guardDjStudio(event)
  return readTrack(id)
})

ipcMain.handle('dj-studio:save-render', async (event, payload) => {
  guardDjStudio(event)
  return saveRender(payload)
})

ipcMain.handle('dj-studio:export-copy-track', async (event, payload) => {
  guardDjStudio(event)
  return exportCopyTrack(payload)
})

ipcMain.handle('dj-studio:load-library', async (event) => {
  guardDjStudio(event)
  return loadLibrary()
})

ipcMain.handle('dj-studio:save-library', async (event, payload) => {
  guardDjStudio(event)
  return saveLibrary(payload)
})

ipcMain.handle('dj-studio:export-write-library', async (event, payload) => {
  guardDjStudio(event)
  return exportWriteLibrary(payload)
})

function createWindow() {
  const window = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 900,
    minHeight: 640,
    backgroundColor: '#09090b',
    title: 'BYOM',
    icon: app.isPackaged
      ? join(process.resourcesPath, 'build', 'icon.png')
      : join(app.getAppPath(), 'build', 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#09090b',
      symbolColor: '#f4f4f5',
      height: 36,
    },
    webPreferences: {
      preload: join(electronDir, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })
  mainWindow = window
  window.on('closed', () => {
    socialView = null
  })

  const openInternalUrl = (internalUrl) => {
    const target = new URL(internalUrl)
    const currentOrigin = new URL(window.webContents.getURL() || 'about:blank').origin
    if (currentOrigin !== target.origin) {
      void window.loadURL(internalUrl)
      return
    }
    const path = `${target.pathname}${target.search}${target.hash}`
    void window.webContents
      .executeJavaScript(`(() => {
        const idx = (window.history.state && window.history.state.idx) || 0
        window.history.pushState({ usr: null, key: Math.random().toString(36).slice(2, 10), idx: idx + 1 }, '', ${JSON.stringify(path)})
        window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }))
      })()`)
      .catch(() => window.loadURL(internalUrl))
  }

  window.on('app-command', (_event, command) => {
    if (command === 'browser-backward' && window.webContents.canGoBack()) window.webContents.goBack()
  })

  window.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.alt && input.key === 'ArrowLeft' && window.webContents.canGoBack()) {
      event.preventDefault()
      window.webContents.goBack()
    }
  })

  window.webContents.setWindowOpenHandler(({ url }) => {
    const internalUrl = getTrustedInternalUrl(url)
    if (internalUrl) openInternalUrl(internalUrl)
    else openExternalUrl(url)
    return { action: 'deny' }
  })

  const handleNavigation = (event, url) => {
    if (getTrustedInternalUrl(url)) return
    event.preventDefault()
    openExternalUrl(url)
  }
  window.webContents.on('will-navigate', handleNavigation)
  window.webContents.on('will-redirect', handleNavigation)

  if (app.isPackaged) {
    window.loadURL('https://byom.co.za')
  } else {
    window.loadURL('http://localhost:5173')
  }
}

app.whenReady().then(() => {
  pluginManager = createPluginManager({ pluginsRoot: join(app.getPath('userData'), 'plugins') })
  protocol.handle(PLUGIN_SCHEME, (request) => pluginManager.handleRequest(request.url))
  protocol.handle(MEDIA_SCHEME, async (request) => {
    // Only byom-media://track/<registry id> is served. The id maps to a file the user already imported.
    const url = new URL(request.url)
    const id = url.pathname.replace(/^\/+/, '')
    const path = url.hostname === 'track' ? resolveRegisteredTrackPath(id) : null
    if (!path) return new Response('Not found', { status: 404 })
    const headers = new Headers()
    const range = request.headers.get('range')
    if (range) headers.set('range', range)
    const upstream = await net.fetch(pathToFileURL(path).toString(), { headers })
    const response = new Response(upstream.body, { status: upstream.status, headers: upstream.headers })
    response.headers.set('Access-Control-Allow-Origin', '*')
    response.headers.set('Access-Control-Expose-Headers', 'Content-Length, Content-Range, Accept-Ranges')
    return response
  })
  configureMainWindowPluginFrames()
  configureDjStudio({
    getWindow: () => mainWindow,
    getUserDataPath: () => app.getPath('userData'),
    dialog,
  })
  createWindow()
  startUsbWatch()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('before-quit', () => {
  if (activeGitProcess && !activeGitProcess.killed) activeGitProcess.kill()
})
