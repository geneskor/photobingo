import { EVENT } from '../../data/event'
import { decodePhoto, encodeJpeg } from '../photos'
import { calculateCollageLayout, type CollageFrame, type CollageLayout } from './layout'

type Tape = 'sage' | 'clay'

function drawPaper(context: CanvasRenderingContext2D, { width, height }: CollageLayout) {
  context.fillStyle = '#EDE5D4'
  context.fillRect(0, 0, width, height)

  context.lineWidth = 2
  context.strokeStyle = '#BFB299'
  context.strokeRect(39, 39, width - 78, height - 78)

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#3A5142'
  context.font = '72px Georgia, "Times New Roman", serif'
  context.fillText(EVENT.citiesLabel, width / 2, 137, width - 220)

  const centerX = width / 2
  const titleRuleY = 205

  context.beginPath()
  context.moveTo(centerX - 115, titleRuleY)
  context.lineTo(centerX - 20, titleRuleY)
  context.moveTo(centerX + 20, titleRuleY)
  context.lineTo(centerX + 115, titleRuleY)
  context.stroke()

  context.fillStyle = '#A96C50'
  context.beginPath()
  context.moveTo(centerX, titleRuleY - 5)
  context.lineTo(centerX + 5, titleRuleY)
  context.lineTo(centerX, titleRuleY + 5)
  context.lineTo(centerX - 5, titleRuleY)
  context.closePath()
  context.fill()

  context.save()
  context.translate(centerX, height - 114)
  context.rotate(-2 * Math.PI / 180)
  context.lineWidth = 3
  context.strokeRect(-164, -44, 328, 88)
  context.font = '55px Georgia, "Times New Roman", serif'
  context.fillStyle = '#4D5545'
  context.fillText(EVENT.date, 0, 0, 276)
  context.restore()
}

function drawTape(context: CanvasRenderingContext2D, width: number, top: number, tape: Tape) {
  const halfWidth = Math.min(width * 0.19, 160)
  const halfHeight = Math.min(width * 0.044, 29)
  const edge = Math.max(4, halfHeight * 0.23)

  context.save()
  context.translate(0, top + halfHeight * 0.35)
  context.rotate((tape === 'sage' ? -7 : 8) * Math.PI / 180)
  context.fillStyle = tape === 'sage' ? 'rgba(144, 162, 125, 0.64)' : 'rgba(196, 146, 117, 0.63)'
  context.beginPath()
  context.moveTo(-halfWidth, -halfHeight)
  context.lineTo(halfWidth, -halfHeight)
  context.lineTo(halfWidth - edge, -halfHeight / 3)
  context.lineTo(halfWidth, halfHeight / 3)
  context.lineTo(halfWidth - edge, halfHeight)
  context.lineTo(-halfWidth, halfHeight)
  context.lineTo(-halfWidth + edge, halfHeight / 3)
  context.lineTo(-halfWidth, -halfHeight / 3)
  context.closePath()
  context.fill()
  context.restore()
}

function drawPhoto(
  context: CanvasRenderingContext2D,
  frame: CollageFrame,
  source: HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
  tape?: Tape,
) {
  const tileX = -frame.width / 2
  const tileY = -frame.height / 2
  const padding = Math.round(frame.width * 0.051)
  const photoSide = frame.width - 2 * padding
  const cropSide = Math.min(sourceWidth, sourceHeight)

  context.save()
  context.translate(frame.centerX, frame.centerY)
  context.rotate(frame.rotation)
  context.shadowColor = 'rgba(58, 45, 28, 0.25)'
  context.shadowBlur = frame.width * 0.037
  context.shadowOffsetY = frame.width * 0.021
  context.fillStyle = '#FFFDF6'
  context.fillRect(tileX, tileY, frame.width, frame.height)
  context.shadowColor = 'transparent'
  context.strokeStyle = '#DFD9CB'
  context.lineWidth = 1.25
  context.strokeRect(tileX, tileY, frame.width, frame.height)
  context.drawImage(
    source,
    (sourceWidth - cropSide) / 2,
    (sourceHeight - cropSide) / 2,
    cropSide,
    cropSide,
    tileX + padding,
    tileY + padding,
    photoSide,
    photoSide,
  )

  if (tape) drawTape(context, frame.width, tileY, tape)
  context.restore()
}

function checkCancelled(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Создание коллажа отменено.', 'AbortError')
  }
}

export type CollageResult = {
  image: Blob | null
  skipped: number[]
}

async function renderCollage(photos: readonly { blob: Blob; index: number }[], signal?: AbortSignal): Promise<CollageResult> {
  checkCancelled(signal)
  const layout = calculateCollageLayout(photos.length)
  const canvas = document.createElement('canvas')

  try {
    canvas.width = layout.width
    canvas.height = layout.height
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) {
      throw new Error('В этом браузере не удалось создать коллаж.')
    }

    drawPaper(context, layout)
    context.imageSmoothingQuality = 'high'

    const skipped: number[] = []
    for (const [index, frame] of layout.frames.entries()) {
      checkCancelled(signal)
      const source = photos[index]
      const photo = await decodePhoto(source.blob, signal).catch(() => {
        checkCancelled(signal)
        skipped.push(source.index)
        return null
      })
      if (!photo) continue

      const tape = index === 0 ? 'sage' : index === photos.length - 1 ? 'clay' : undefined
      try {
        checkCancelled(signal)
        drawPhoto(context, frame, photo.source, photo.width, photo.height, tape)
      } finally {
        photo.dispose()
      }
    }

    if (skipped.length) return { image: null, skipped }

    const image = await encodeJpeg(canvas, 0.92, 'Не удалось создать изображение коллажа.', signal)
    checkCancelled(signal)
    return { image, skipped }
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}

export async function generateCollage(photos: readonly Blob[], signal?: AbortSignal): Promise<CollageResult> {
  if (photos.length === 0) throw new RangeError('Для коллажа нужно хотя бы одно фото.')
  let remaining = photos.map((blob, index) => ({ blob, index }))
  const skipped: number[] = []

  while (remaining.length) {
    const result = await renderCollage(remaining, signal)
    if (result.image) return { image: result.image, skipped }

    // A second pass recomposes the good photos without leaving blank frames.
    skipped.push(...result.skipped)
    remaining = remaining.filter(({ index }) => !result.skipped.includes(index))
  }

  return { image: null, skipped }
}
