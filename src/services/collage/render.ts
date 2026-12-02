import { EVENT } from '../../data/event'
import { decodePhoto } from '../photos'
import { calculateCollageLayout, type CollageFrame, type CollageLayout } from './layout'

function drawPaper(context: CanvasRenderingContext2D, { width, height }: CollageLayout) {
  context.fillStyle = '#E9E2D3'
  context.fillRect(0, 0, width, height)

  context.lineWidth = 2
  context.strokeStyle = '#BEB6A1'
  context.strokeRect(39, 39, width - 78, height - 78)

  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillStyle = '#35473A'
  context.font = '72px Georgia, "Times New Roman", serif'
  context.fillText(EVENT.citiesLabel, width / 2, 137, width - 220)

  const centerX = width / 2
  const titleRuleY = 205
  const dateY = height - 114

  context.beginPath()
  context.moveTo(centerX - 115, titleRuleY)
  context.lineTo(centerX - 20, titleRuleY)
  context.moveTo(centerX + 20, titleRuleY)
  context.lineTo(centerX + 115, titleRuleY)
  context.moveTo(centerX - 243, dateY)
  context.lineTo(centerX - 142, dateY)
  context.moveTo(centerX + 142, dateY)
  context.lineTo(centerX + 243, dateY)
  context.stroke()

  context.fillStyle = '#A96C50'
  context.beginPath()
  context.moveTo(centerX, titleRuleY - 5)
  context.lineTo(centerX + 5, titleRuleY)
  context.lineTo(centerX, titleRuleY + 5)
  context.lineTo(centerX - 5, titleRuleY)
  context.closePath()
  context.fill()

  context.font = '44px Georgia, "Times New Roman", serif'
  context.fillStyle = '#4D5545'
  context.fillText(EVENT.date, centerX, dateY)
}

function drawPhoto(
  context: CanvasRenderingContext2D,
  frame: CollageFrame,
  source: HTMLImageElement,
  sourceWidth: number,
  sourceHeight: number,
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
  context.fillStyle = '#FFFEFB'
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
  context.restore()
}

function checkCancelled(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Создание коллажа отменено.', 'AbortError')
  }
}

function encodeCollage(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob)
        return
      }

      reject(new Error('Не удалось создать изображение коллажа.'))
    }, 'image/jpeg', 0.92)
  })
}

export async function generateCollage(photos: readonly Blob[], signal?: AbortSignal): Promise<Blob> {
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

    for (const [index, frame] of layout.frames.entries()) {
      checkCancelled(signal)
      const photo = await decodePhoto(photos[index])
      try {
        checkCancelled(signal)
        drawPhoto(context, frame, photo.source, photo.width, photo.height)
      } finally {
        photo.dispose()
      }
    }

    const collage = await encodeCollage(canvas)
    checkCancelled(signal)
    return collage
  } finally {
    canvas.width = 0
    canvas.height = 0
  }
}
