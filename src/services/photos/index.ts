const MAX_FILE_BYTES = 32 * 1024 * 1024
const MAX_SOURCE_PIXELS = 64_000_000
const MAX_SIDE = 1600
const JPEG_QUALITY = 0.88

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

export async function decodePhoto(blob: Blob): Promise<DecodedPhoto> {
  const source = new Image()
  const url = URL.createObjectURL(blob)

  function dispose() {
    source.removeAttribute('src')
    URL.revokeObjectURL(url)
  }

  try {
    await new Promise<void>((resolve, reject) => {
      source.onload = () => resolve()
      source.onerror = () => reject(new Error(
        'Не удалось открыть фото. Попробуй другое изображение в формате JPEG или PNG.',
      ))
      source.src = url
    })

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

export async function preparePhoto(file: File): Promise<Blob> {
  validatePhoto(file)
  const { source, width, height, dispose } = await decodePhoto(file)
  const canvas = document.createElement('canvas')

  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Не удалось подготовить фото в этом браузере.')

    return await new Promise<Blob>((resolve, reject) => {
      try {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        context.imageSmoothingQuality = 'high'
        context.drawImage(source, 0, 0, canvas.width, canvas.height)
        canvas.toBlob(photo => {
          if (photo) resolve(photo)
          else reject(new Error('Не удалось обработать фото. Попробуй другой снимок.'))
        }, 'image/jpeg', JPEG_QUALITY)
      } catch {
        reject(new Error('Не удалось обработать фото. Попробуй другой снимок.'))
      }
    })
  } finally {
    dispose()
    canvas.width = 1
    canvas.height = 1
  }
}
