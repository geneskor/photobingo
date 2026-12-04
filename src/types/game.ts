import type { INSTRUMENT_TASKS, TASKS } from '../data/tasks'

export type City = 'moscow' | 'vyksa'
export type TaskId = keyof typeof TASKS
export type Instrument = keyof typeof INSTRUMENT_TASKS
export type Photos = Partial<Record<TaskId, Blob>>

export interface GameCard {
  city: City
  taskIds: TaskId[]
  instrument: Instrument
  congratulated: boolean
}

export interface GameState {
  revision: number
  round: number
  selectedCity: City | null
  card: GameCard | null
  photos: Photos
}
