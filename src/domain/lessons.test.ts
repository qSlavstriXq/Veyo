import { expect, test } from 'vitest'
import { correct, grammarStart, lessons } from './lessons'

test('saved grammar question numbers retain their answers', () => {
  expect(grammarStart).toBe(8)
  const answers = ['checks', 'an', 'landed', 'left', 'will', 'closed']
  expect(lessons.length).toBeGreaterThanOrEqual(8 + answers.length)
  answers.forEach((answer, i) => {
    expect(correct(8 + i, ' ' + answer.toUpperCase() + ' ')).toBe(true)
    expect(correct(8 + i, '9')).toBe(false)
  })
})
