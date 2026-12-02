import { describe, expect, it } from 'vitest'
import { calculateCollageLayout, type CollageFrame } from '../src/services/collage/layout'

function frameBounds(frame: CollageFrame) {
  const cosine = Math.abs(Math.cos(frame.rotation))
  const sine = Math.abs(Math.sin(frame.rotation))
  const halfWidth = (frame.width * cosine + frame.height * sine) / 2
  const halfHeight = (frame.width * sine + frame.height * cosine) / 2

  return {
    left: frame.centerX - halfWidth,
    top: frame.centerY - halfHeight,
    right: frame.centerX + halfWidth,
    bottom: frame.centerY + halfHeight,
  }
}

describe('calculateCollageLayout', () => {
  const photoCounts = Array.from({ length: 12 }, (_, index) => index + 1)

  it.each(photoCounts)('fits %i photos in centered rows without overlapping frames', (photoCount) => {
    const layout = calculateCollageLayout(photoCount)

    expect(layout.frames).toHaveLength(photoCount)
    expect(layout.width).toBeGreaterThanOrEqual(1800)
    expect(layout.width).toBeLessThanOrEqual(2400)

    const rows = new Map<number, CollageFrame[]>()
    for (const frame of layout.frames) {
      const row = rows.get(frame.centerY) ?? []
      row.push(frame)
      rows.set(frame.centerY, row)
    }

    for (const row of rows.values()) {
      const center = row.reduce((sum, frame) => sum + frame.centerX, 0) / row.length
      expect(center).toBeCloseTo(layout.width / 2)
      expect(row.length).toBeLessThanOrEqual(3)
    }

    const bounds = layout.frames.map(frameBounds)
    for (const [index, frame] of bounds.entries()) {
      expect(frame.left).toBeGreaterThan(0)
      expect(frame.top).toBeGreaterThan(0)
      expect(frame.right).toBeLessThan(layout.width)
      expect(frame.bottom).toBeLessThan(layout.height)

      for (const other of bounds.slice(index + 1)) {
        expect(
          frame.right < other.left || other.right < frame.left
          || frame.bottom < other.top || other.bottom < frame.top,
        ).toBe(true)
      }
    }
  })

  it('uses a deterministic three-column, four-row layout for a full card', () => {
    const layout = calculateCollageLayout(12)

    expect(new Set(layout.frames.map((frame) => frame.centerX)).size).toBe(3)
    expect(new Set(layout.frames.map((frame) => frame.centerY)).size).toBe(4)
    expect(calculateCollageLayout(12)).toEqual(layout)
    expect(layout.frames.some((frame) => frame.rotation < 0)).toBe(true)
    expect(layout.frames.some((frame) => frame.rotation > 0)).toBe(true)
  })

  it.each([0, -1, 13, 1.5, Number.NaN])('rejects invalid photo count %s', (photoCount) => {
    expect(() => calculateCollageLayout(photoCount)).toThrow(RangeError)
  })
})
