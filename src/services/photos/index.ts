const MAX_FILE_BYTES = 32 * 1024 * 1024
const MAX_SOURCE_PIXELS = 64_000_000
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.88
export const PHOTO_TIMEOUT = 20_000
export const PHOTO_TIMEOUT_MESSAGE = 'Обработка фотографии заняла слишком много времени. Попробуй ещё раз.'

interface DecodedPhoto {
  source: HTMLImageElement
  width: number
  height: number
  dispose: () => void
}

export function validatePhoto(file: Blob): void {
  if (!file.size) throw new Error('Файл фотографии пуст. Выбери другое фото.')
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('Файл слишком большой. Выбери фото размером до 32 МБ.')
  }
}

export function validatePhotoDimensions(width: number, height: number): void {
  if (!width || !height) throw new Error('Не удалось определить размер фотографии.')
  if (width * height > MAX_SOURCE_PIXELS) {
    throw new Error('Разрешение фото превышает 64 Мп. Выбери снимок меньшего размера.')
  }
}

function waitForPhoto<T>(
  start: (resolve: (value: T) => void, reject: (error: unknown) => void) => void,
  signal?: AbortSignal,
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason)
      return
    }

    let settled = false
    const timer = window.setTimeout(() => fail(new Error(PHOTO_TIMEOUT_MESSAGE)), PHOTO_TIMEOUT)

    function finish() {
      if (settled) return false
      settled = true
      window.clearTimeout(timer)
      signal?.removeEventListener('abort', abort)
      return true
    }

    function fail(error: unknown) {
      if (finish()) reject(error)
    }

    function abort() {
      fail(signal?.reason)
    }

    signal?.addEventListener('abort', abort, { once: true })
    try {
      start((value) => { if (finish()) resolve(value) }, fail)
    } catch (error) {
      fail(error)
    }
  })
}

export async function decodePhoto(blob: Blob, signal?: AbortSignal): Promise<DecodedPhoto> {
  const source = new Image()
  const url = URL.createObjectURL(blob)

  function dispose() {
    source.removeAttribute('src')
    URL.revokeObjectURL(url)
  }

  try {
    await waitForPhoto<void>((resolve, reject) => {
      source.onload = () => resolve()
      source.onerror = () => reject(new Error(
        'Не удалось открыть фото. Попробуй другое изображение в формате JPEG или PNG.',
      ))
      source.src = url
    }, signal)

    const { naturalWidth: width, naturalHeight: height } = source
    validatePhotoDimensions(width, height)

    return { source, width, height, dispose }
  } catch (error) {
    dispose()
    throw error
  } finally {
    source.onload = null
    source.onerror = null
  }
}

export function encodeJpeg(canvas: HTMLCanvasElement, quality: number, message: string, signal?: AbortSignal): Promise<Blob> {
  return waitForPhoto((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error(message))
    }, 'image/jpeg', quality)
  }, signal)
}

export async function preparePhoto(file: File, signal?: AbortSignal): Promise<Blob> {
  validatePhoto(file)
  const { source, width, height, dispose } = await decodePhoto(file, signal)
  const canvas = document.createElement('canvas')

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Не удалось подготовить фото в этом браузере.')

    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingQuality = 'high'
    context.drawImage(source, 0, 0, canvas.width, canvas.height)
    return await encodeJpeg(canvas, JPEG_QUALITY, 'Не удалось обработать фото. Попробуй другой снимок.', signal)
  } finally {
    dispose()
    canvas.width = 1
    canvas.height = 1
  }
}
