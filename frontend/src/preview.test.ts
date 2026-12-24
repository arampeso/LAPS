import { expect, test } from 'vitest'
import { fileType, formatCell, isPlainText, replaceBullets } from './preview.ts'

test('knows files by their ending', () => {
  expect(fileType('Preise.2026.DOCX')).toBe('docx')
  expect([isPlainText('a.TXT'), isPlainText('a.pptx')]).toEqual([true, false])
})

test.each([
  [null, ''],
  [1234.5, '1.234,5'],
  [new Date('2026-12-24T00:00:00Z'), '24.12.2026'],
  ['<b>', '<b>'],
])('writes the cell %s like Excel in German', (value, expected) => {
  expect(formatCell(value)).toBe(expected)
})

test('replaces bullets that browsers cannot show', () => {
  expect(replaceBullets('"\uf0b7 a \uf0fc \uf0ff"')).toBe('"• a ✓ •"')
})
