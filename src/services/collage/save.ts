import { EVENT } from '../../data/event'

export const COLLAGE_FILENAME = `${EVENT.title}-${EVENT.date}.jpg`

export async function saveCollage(
  blob: Blob,
  previewUrl: string,
  useShare = true,
): Promise<'handled' | 'share-interrupted'> {
  if (useShare && window.matchMedia('(pointer: coarse)').matches && typeof navigator.share === 'function') {
    try {
      const files = [new File([blob], COLLAGE_FILENAME, { type: blob.type })]
      if (navigator.canShare?.({ files })) {
        await navigator.share({ files })
        return 'handled'
      }
    } catch {
      // The same browser error can mean cancellation or no available apps.
      // Offer a fresh tap for downloading instead of assuming either outcome.
      return 'share-interrupted'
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
      return 'handled'
    } catch {
      URL.revokeObjectURL(downloadUrl)
    } finally {
      link.remove()
    }
  }

  window.location.assign(previewUrl)
  return 'handled'
}
