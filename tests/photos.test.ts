import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { encodeJpeg, PHOTO_TIMEOUT, PHOTO_TIMEOUT_MESSAGE, validatePhoto, validatePhotoDimensions } from '../src/services/photos'

describe('проверка фотографии', () => {
  it('отклоняет пустые файлы', () => {
    expect(() => validatePhoto(new Blob())).toThrow('Файл фотографии пуст')
  })

  it('отклоняет файл свыше 32 МБ', () => {
    const megabyte = new Blob([new Uint8Array(1024 * 1024)])
    const limit = new Blob(Array.from({ length: 32 }, () => megabyte))

    expect(() => validatePhoto(limit)).not.toThrow()
    expect(() => validatePhoto(new Blob([limit, 'a']))).toThrow('Файл слишком большой')
  })

  it('принимает горизонтальные и вертикальные фотографии в пределах 64 Мп', () => {
    expect(() => validatePhotoDimensions(8000, 8000)).not.toThrow()
    expect(() => validatePhotoDimensions(4000, 6000)).not.toThrow()
    expect(() => validatePhotoDimensions(6000, 4000)).not.toThrow()
  })

  it('отклоняет фотографии с нулевой стороной или разрешением выше 64 Мп', () => {
    expect(() => validatePhotoDimensions(0, 100)).toThrow('Не удалось определить размер')
    expect(() => validatePhotoDimensions(8000, 8001)).toThrow('Разрешение фото превышает 64 Мп')
  })
})

describe('ожидание кодирования фотографии', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal('window', globalThis)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('завершается ошибкой по тайм-ауту, даже если браузер не вызвал колбэк', async () => {
    const canvas = { toBlob: vi.fn() } as unknown as HTMLCanvasElement
    const response = expect(encodeJpeg(canvas, 0.88, 'Ошибка JPEG')).rejects.toThrow(PHOTO_TIMEOUT_MESSAGE)

    await vi.advanceTimersByTimeAsync(PHOTO_TIMEOUT)
    await response
    expect(vi.getTimerCount()).toBe(0)
  })

  it('снимает таймер при отмене операции', async () => {
    const canvas = { toBlob: vi.fn() } as unknown as HTMLCanvasElement
    const controller = new AbortController()
    const response = expect(encodeJpeg(canvas, 0.88, 'Ошибка JPEG', controller.signal)).rejects.toMatchObject({ name: 'AbortError' })

    controller.abort()
    await response
    expect(vi.getTimerCount()).toBe(0)
  })
})
