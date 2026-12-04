import type { City, GameCard, Instrument, Photos, TaskId } from '../types/game'
import { INSTRUMENT_TASKS, TASKS } from './tasks'

const TASK_IDS = Object.keys(TASKS) as TaskId[]
const FIRST_ROW_LENGTH = 3

export const TOTAL_TASKS = TASK_IDS.length

export function createGameCard(city: City, random = Math.random): GameCard {
  const instrumentRoll = random()
  let instrument: Instrument = 'piano'
  if (instrumentRoll < 0.4) {
    instrument = 'violin'
  } else if (instrumentRoll < 0.8) {
    instrument = 'wind'
  }

  const firstRow = TASK_IDS.slice(0, FIRST_ROW_LENGTH)
  const shuffled = TASK_IDS.slice(FIRST_ROW_LENGTH)

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1))
    const task = shuffled[index]
    shuffled[index] = shuffled[swapIndex]
    shuffled[swapIndex] = task
  }

  return { city, taskIds: [...firstRow, ...shuffled], instrument, congratulated: false }
}

export function getTaskText(taskId: TaskId, instrument: Instrument): string {
  return taskId === 'music' ? INSTRUMENT_TASKS[instrument] : TASKS[taskId]
}

export function getProgress(photos: Photos): number {
  return TASK_IDS.filter(taskId => photos[taskId]).length
}
