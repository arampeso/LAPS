import { expect, test } from 'vitest'
import { fitImage } from './image.ts'

test.each([
  ['square', 1000, 1000, 1, 1000],
  ['too tall', 900, 1600, 0.8, 1280],
  ['too wide', 3000, 1000, 1.91, 1440],
])('fits a %s picture into the format of Instagram', (_, width, height, ratio, areaWidth) => {
  const size = fitImage(width, height, true)
  expect(size.areaWidth / size.areaHeight).toBeCloseTo(ratio, 2)
  expect(size.areaWidth).toBe(areaWidth)
  // The picture itself is neither cut nor stretched.
  expect(size.width / size.height).toBeCloseTo(width / height, 1)
  expect(size.width).toBeLessThanOrEqual(size.areaWidth)
  expect(size.height).toBeLessThanOrEqual(size.areaHeight)
})

test('adds no border for Facebook', () => {
  const size = fitImage(900, 1600, false)
  expect([size.areaWidth, size.areaHeight]).toEqual([size.width, size.height])
})
