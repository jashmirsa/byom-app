// Saves a blob as a file. Uses a direct download, falling back to the native share sheet where downloads are blocked.
export async function saveBlob(blob, filename) {
  const file = new File([blob], filename, { type: blob.type })
  const canDownload = 'download' in HTMLAnchorElement.prototype
  if (!canDownload || navigator.standalone === true) {
    if (await shareFile(file)) return
  }

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// Resolves true when the file was shared, or when the user dismissed the share sheet.
async function shareFile(file) {
  if (!navigator.canShare?.({ files: [file] })) return false
  try {
    await navigator.share({ files: [file], title: file.name })
    return true
  } catch (error) {
    return error?.name === 'AbortError'
  }
}

// Renders a detached copy at a fixed width, so the export ignores the viewport size and any clipping parents.
export async function withExportClone(element, width, render) {
  if (!element) throw new Error('Nothing to export')
  const host = document.createElement('div')
  host.setAttribute('aria-hidden', 'true')
  host.style.cssText = `position:fixed;left:-100000px;top:0;width:${width}px;pointer-events:none`
  const clone = element.cloneNode(true)
  clone.style.width = `${width}px`
  host.appendChild(clone)
  document.body.appendChild(host)
  try {
    await document.fonts?.ready
    return await render(clone)
  } finally {
    host.remove()
  }
}
