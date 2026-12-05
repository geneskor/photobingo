const MAX_SOURCE_PIXELS = 64_000_000

export function validatePhotoDimensions(width: number, height: number): void {
  if (!width || !height) throw new Error('Не удалось определить размер фотографии.')
  if (width * height > MAX_SOURCE_PIXELS) {
    throw new Error('Разрешение фото превышает 64 Мп. Выбери снимок меньшего размера.')
  }
}
