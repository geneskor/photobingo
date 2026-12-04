import { describe, expect, it } from 'vitest'
import { getTaskHeading } from '../src/data/event'
import { createGameCard, getProgress, getTaskText, TOTAL_TASKS } from '../src/data/game'
import type { Photos } from '../src/types/game'

describe('игровая карточка', () => {
  it('сохраняет город и первые три задания в заданном порядке', () => {
    const moscow = createGameCard('moscow', () => 0)
    const vyksa = createGameCard('vyksa', () => 0.99)

    expect(moscow.city).toBe('moscow')
    expect(vyksa.city).toBe('vyksa')
    expect(getTaskHeading(moscow.city)).toBe('Найди человека из Выксы, который…')
    expect(getTaskHeading(vyksa.city)).toBe('Найди человека из Москвы, который…')
    expect(moscow.congratulated).toBe(false)
    for (const card of [moscow, vyksa]) {
      expect(card.taskIds).toHaveLength(12)
      expect(new Set(card.taskIds).size).toBe(12)
      expect(card.taskIds.slice(0, 3)).toEqual(['eyes', 'clothes', 'birthday'])
    }
  })

  it('перемешивает оставшиеся девять заданий без повторов и пропусков', () => {
    const ordered = createGameCard('moscow', () => 0.99).taskIds.slice(3)
    const shuffled = createGameCard('moscow', () => 0).taskIds.slice(3)

    expect(shuffled).not.toEqual(ordered)
    expect(ordered).toHaveLength(9)
    expect(new Set(shuffled)).toEqual(new Set(ordered))
  })

  it.each([
    [0, 'violin', 'Играет на скрипичном инструменте.'],
    [0.3999, 'violin', 'Играет на скрипичном инструменте.'],
    [0.4, 'wind', 'Играет на духовом инструменте.'],
    [0.7999, 'wind', 'Играет на духовом инструменте.'],
    [0.8, 'piano', 'Играет на фортепиано.'],
    [0.99, 'piano', 'Играет на фортепиано.'],
  ])('выбирает одну формулировку музыкального задания при random = %s', (value, instrument, task) => {
    const card = createGameCard('moscow', () => value)

    expect(card.instrument).toBe(instrument)
    expect(card.taskIds.filter(taskId => taskId === 'music')).toHaveLength(1)
    expect(getTaskText('music', card.instrument)).toBe(task)
  })
})

describe('прогресс', () => {
  it('считает вклад фотографии только в её клетку, даже после замены', () => {
    const photos: Photos = {}
    expect(getProgress(photos)).toBe(0)

    photos.eyes = new Blob(['первая фотография'])
    expect(getProgress(photos)).toBe(1)

    photos.eyes = new Blob(['замена'])
    expect(getProgress(photos)).toBe(1)

    photos.birthday = new Blob(['другая клетка'])
    expect(getProgress(photos)).toBe(2)

    delete photos.eyes
    expect(getProgress(photos)).toBe(1)
  })

  it('возвращает 12 для полностью заполненной карточки', () => {
    const photos: Photos = {}
    for (const taskId of createGameCard('vyksa').taskIds) photos[taskId] = new Blob(['фотография'])

    expect(TOTAL_TASKS).toBe(12)
    expect(getProgress(photos)).toBe(TOTAL_TASKS)
  })
})
