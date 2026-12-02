const CANVAS_WIDTH = 2000
const HEADER_SPACE = 278
const FOOTER_SPACE = 230
const COLUMN_GAP = 104
const ROW_GAP = 94
const FRAME_WIDTHS = [0, 1300, 780, 520]
const FRAME_ANGLES = [-3.1, 2.4, -2.2, 2.8, -2.7, 2.4]

const ROWS_BY_PHOTO_COUNT: readonly (readonly number[])[] = [
  [],
  [1],
  [2],
  [3],
  [2, 2],
  [3, 2],
  [3, 3],
  [2, 3, 2],
  [3, 2, 3],
  [3, 3, 3],
  [3, 2, 3, 2],
  [3, 3, 3, 2],
  [3, 3, 3, 3],
]

export type CollageFrame = {
  centerX: number
  centerY: number
  width: number
  height: number
  rotation: number
}

export type CollageLayout = {
  width: number
  height: number
  frames: CollageFrame[]
}

export function calculateCollageLayout(photoCount: number): CollageLayout {
  const rows = ROWS_BY_PHOTO_COUNT[photoCount]
  if (!rows?.length) {
    throw new RangeError('Для коллажа нужно от 1 до 12 фотографий.')
  }

  const frameWidth = FRAME_WIDTHS[Math.max(...rows)]
  const frameHeight = Math.round(frameWidth * 1.14)
  const frames: CollageFrame[] = []

  rows.forEach((columns, row) => {
    const centerY = HEADER_SPACE + frameHeight / 2 + row * (frameHeight + ROW_GAP)
    for (let column = 0; column < columns; column += 1) {
      const centerX = CANVAS_WIDTH / 2 + (column - (columns - 1) / 2) * (frameWidth + COLUMN_GAP)
      const angle = FRAME_ANGLES[frames.length % FRAME_ANGLES.length]
      frames.push({
        centerX,
        centerY,
        width: frameWidth,
        height: frameHeight,
        rotation: angle * Math.PI / 180,
      })
    }
  })

  return {
    width: CANVAS_WIDTH,
    height: HEADER_SPACE + FOOTER_SPACE + rows.length * frameHeight + (rows.length - 1) * ROW_GAP,
    frames,
  }
}
