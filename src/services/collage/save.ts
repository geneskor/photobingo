import { EVENT } from '../../data/event'

export const COLLAGE_FILENAME = `${EVENT.title}-${EVENT.date}.jpg`

export async function saveCollage(blob: Blob, previewUrl: string): Promise<void> {
  if (window.matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function') {
    try {
      const files = [new File([blob], COLLAGE_FILENAME, { type: blob.type })]
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files })
        return
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
    }
  }

  const link = document.createElement('a')
  if ('download' in link) {
    // Keep the file available even if the participant closes the preview while
    // a mobile browser still has the download prompt open.
    const downloadUrl = URL.createObjectURL(blob)
    window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000)
    link.href = downloadUrl
    link.download = COLLAGE_FILENAME
    document.body.append(link)
    try {
      link.click()
      return
    } catch {
      URL.revokeObjectURL(downloadUrl)
    } finally {
      link.remove()
    }
  }

  window.location.assign(previewUrl)
}
