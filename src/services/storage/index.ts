import { createGameCard, getProgress, TOTAL_TASKS } from '../../data/game'
import type { City, GameState, Photos, TaskId } from '../../types/game'

const DATABASE = 'photobingo'
const VERSION = 1
const GAME_STORE = 'game'
const PHOTO_STORE = 'photos'
const GAME_KEY = 'current'
const STORAGE_TIMEOUT = 15_000

type StoredGame = Pick<GameState, 'selectedCity' | 'card'> & { version: number; revision?: number; round?: number }
type StoredPhoto = {
  taskId: TaskId
  photo: Blob | { bytes: ArrayBuffer; type: string }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = window.indexedDB.open(DATABASE, VERSION)
    } catch {
      reject(new Error('Локальное хранилище в этом браузере недоступно.'))
      return
    }

    let failed = false
    const timer = window.setTimeout(() => fail('Хранилище не ответило. Попробуй ещё раз.'), STORAGE_TIMEOUT)

    function fail(message: string) {
      failed = true
      window.clearTimeout(timer)
      reject(new Error(message))
    }

    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) {
        request.result.createObjectStore(GAME_STORE)
        request.result.createObjectStore(PHOTO_STORE, { keyPath: 'taskId' })
      }
    }
    request.onblocked = () => {
      fail('Закрой другие вкладки с игрой и попробуй снова.')
    }
    request.onerror = () => {
      fail('Не удалось открыть локальное хранилище. Проверь настройки браузера.')
    }
    request.onsuccess = () => {
      const database = request.result
      window.clearTimeout(timer)
      database.onversionchange = () => database.close()
      if (failed) {
        database.close()
        return
      }
      resolve(database)
    }
  })
}

function writeGame(store: IDBObjectStore, { selectedCity, card, revision, round }: GameState): void {
  const record: StoredGame = { version: VERSION, selectedCity, card, revision, round }
  store.put(record, GAME_KEY)
}

function requireRound(state: GameState, round: number): void {
  if (state.round !== round) throw new Error('В другой вкладке начали новую игру. Открой новую карточку.')
}

async function runGameTransaction<T>(
  mode: 'readonly' | 'readwrite',
  apply: (state: GameState, gameStore: IDBObjectStore, photoStore: IDBObjectStore) => T,
): Promise<T> {
  const database = await openDatabase()
  const failureMessage = mode === 'readwrite'
    ? 'Не удалось сохранить изменения. Попробуй ещё раз.'
    : 'Не удалось загрузить сохранённую игру. Попробуй открыть её ещё раз.'

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction([GAME_STORE, PHOTO_STORE], mode)
      const gameStore = transaction.objectStore(GAME_STORE)
      const photoStore = transaction.objectStore(PHOTO_STORE)
      const gameRequest = gameStore.get(GAME_KEY)
      const photosRequest = photoStore.getAll()
      let result: T
      let error: unknown
      const timer = window.setTimeout(() => {
        try {
          transaction.abort()
          error = new Error('Хранилище не ответило. Попробуй ещё раз.')
        } catch {
          // A finished transaction can still deliver its completion event.
        }
      }, STORAGE_TIMEOUT)

      // Queue any writes while the final read's success callback keeps the transaction active.
      photosRequest.onsuccess = () => {
        try {
          const record = gameRequest.result as StoredGame | undefined
          if (record && record.version !== VERSION) {
            throw new Error('Сохранённая игра создана в другой версии приложения.')
          }

          const photos: Photos = {}
          const storedPhotos = photosRequest.result as StoredPhoto[]
          for (const { taskId, photo } of storedPhotos) {
            photos[taskId] = photo instanceof Blob ? photo : new Blob([photo.bytes], { type: photo.type })
          }

          result = apply({
            revision: record?.revision ?? 0,
            round: record?.round ?? 0,
            selectedCity: record?.selectedCity ?? null,
            card: record?.card ?? null,
            photos,
          }, gameStore, photoStore)
        } catch (failure) {
          error = failure
          transaction.abort()
        }
      }

      transaction.oncomplete = () => {
        window.clearTimeout(timer)
        resolve(result)
      }
      transaction.onerror = event => {
        const request = event.target as IDBRequest | null
        error ??= request?.error
      }
      transaction.onabort = () => {
        window.clearTimeout(timer)
        const failure = error ?? transaction.error
        if (failure instanceof DOMException && failure.name === 'QuotaExceededError') {
          reject(new Error('На устройстве недостаточно места, чтобы сохранить фото.'))
          return
        }
        if (error instanceof Error && !(error instanceof DOMException)) {
          reject(error)
          return
        }
        reject(new Error(failureMessage, { cause: failure }))
      }
    })
  } catch (error) {
    if (error instanceof DOMException) throw new Error(failureMessage, { cause: error })
    throw error
  } finally {
    database.close()
  }
}

export function loadGame(): Promise<GameState> {
  return runGameTransaction('readonly', state => state)
}

export function saveCity(city: City, round: number): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore) => {
    requireRound(state, round)
    if (state.card || state.selectedCity === city) return state
    const nextState = { ...state, selectedCity: city, revision: state.revision + 1 }
    writeGame(gameStore, nextState)
    return nextState
  })
}

export function startGame(city: City, round: number): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore) => {
    requireRound(state, round)
    if (state.card) return state
    const nextState = { ...state, selectedCity: city, card: createGameCard(city), revision: state.revision + 1 }
    writeGame(gameStore, nextState)
    return nextState
  })
}

function writePhoto(
  round: number,
  taskId: TaskId,
  photo: Blob,
  storedPhoto: StoredPhoto['photo'] = photo,
): Promise<{ state: GameState; completedNow: boolean }> {
  return runGameTransaction('readwrite', (state, gameStore, photoStore) => {
    requireRound(state, round)
    if (!state.card?.taskIds.includes(taskId)) throw new Error('Задание не найдено.')
    if (!photo.size) throw new Error('Файл фотографии пуст. Выбери другое фото.')

    const photos = { ...state.photos, [taskId]: photo }
    const completedNow = !state.card.congratulated && getProgress(photos) === TOTAL_TASKS
    const card = completedNow ? { ...state.card, congratulated: true } : state.card
    const nextState = { ...state, card, photos, revision: state.revision + 1 }

    const record: StoredPhoto = { taskId, photo: storedPhoto }
    photoStore.put(record)
    writeGame(gameStore, nextState)
    return { state: nextState, completedNow }
  })
}

export async function savePhoto(
  round: number,
  taskId: TaskId,
  photo: Blob,
): Promise<{ state: GameState; completedNow: boolean }> {
  try {
    return await writePhoto(round, taskId, photo)
  } catch (error) {
    const cause = error instanceof Error ? error.cause : undefined
    // Some WebKit storage modes fail to serialize Blob records but accept the same bytes.
    if (!(cause instanceof DOMException && cause.name === 'UnknownError'
      && cause.message.includes('Error preparing Blob/File data to be stored in object store'))) {
      throw error
    }

    let bytes: ArrayBuffer
    try {
      bytes = await photo.arrayBuffer()
    } catch {
      throw error
    }
    return writePhoto(round, taskId, photo, { bytes, type: photo.type })
  }
}

export function removePhoto(round: number, taskId: TaskId): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore, photoStore) => {
    requireRound(state, round)
    if (!state.photos[taskId]) return state
    const photos = { ...state.photos }
    delete photos[taskId]
    photoStore.delete(taskId)
    const nextState = { ...state, photos, revision: state.revision + 1 }
    writeGame(gameStore, nextState)
    return nextState
  })
}

export function resetGame(round: number): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore, photoStore) => {
    requireRound(state, round)
    const cleared: GameState = {
      revision: state.revision + 1,
      round: state.round + 1,
      selectedCity: null,
      card: null,
      photos: {},
    }
    photoStore.clear()
    writeGame(gameStore, cleared)
    return cleared
  })
}
