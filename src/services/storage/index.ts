import { createGameCard, getProgress, TOTAL_TASKS } from '../../data/game'
import type { City, GameState, Photos, TaskId } from '../../types/game'

const DATABASE = 'photobingo'
const VERSION = 1
const GAME_STORE = 'game'
const PHOTO_STORE = 'photos'
const GAME_KEY = 'current'

type StoredGame = Pick<GameState, 'selectedCity' | 'card'> & { version: number }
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

    let blocked = false

    request.onupgradeneeded = event => {
      if (event.oldVersion < 1) {
        request.result.createObjectStore(GAME_STORE)
        request.result.createObjectStore(PHOTO_STORE, { keyPath: 'taskId' })
      }
    }
    request.onblocked = () => {
      blocked = true
      reject(new Error('Закрой другие вкладки с игрой и попробуй снова.'))
    }
    request.onerror = () => {
      reject(new Error('Не удалось открыть локальное хранилище. Проверь настройки браузера.'))
    }
    request.onsuccess = () => {
      const database = request.result
      database.onversionchange = () => database.close()
      if (blocked) {
        database.close()
        return
      }
      resolve(database)
    }
  })
}

function writeGame(store: IDBObjectStore, { selectedCity, card }: GameState): void {
  const record: StoredGame = { version: VERSION, selectedCity, card }
  store.put(record, GAME_KEY)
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
            selectedCity: record?.selectedCity ?? null,
            card: record?.card ?? null,
            photos,
          }, gameStore, photoStore)
        } catch (failure) {
          error = failure
          transaction.abort()
        }
      }

      transaction.oncomplete = () => resolve(result)
      transaction.onerror = event => {
        const request = event.target as IDBRequest | null
        error ??= request?.error
      }
      transaction.onabort = () => {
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

export function saveCity(city: City): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore) => {
    if (state.card || state.selectedCity === city) return state
    const nextState = { ...state, selectedCity: city }
    writeGame(gameStore, nextState)
    return nextState
  })
}

export function startGame(city: City): Promise<GameState> {
  return runGameTransaction('readwrite', (state, gameStore) => {
    if (state.card) return state
    const nextState = { ...state, selectedCity: city, card: createGameCard(city) }
    writeGame(gameStore, nextState)
    return nextState
  })
}

function writePhoto(
  taskId: TaskId,
  photo: Blob,
  storedPhoto: StoredPhoto['photo'] = photo,
): Promise<{ state: GameState; completedNow: boolean }> {
  return runGameTransaction('readwrite', (state, gameStore, photoStore) => {
    if (!state.card?.taskIds.includes(taskId)) throw new Error('Задание не найдено.')
    if (!photo.size) throw new Error('Файл фотографии пуст. Выбери другое фото.')

    const photos = { ...state.photos, [taskId]: photo }
    const completedNow = !state.card.congratulated && getProgress(photos) === TOTAL_TASKS
    const card = completedNow ? { ...state.card, congratulated: true } : state.card
    const nextState = { ...state, card, photos }

    const record: StoredPhoto = { taskId, photo: storedPhoto }
    photoStore.put(record)
    if (completedNow) writeGame(gameStore, nextState)
    return { state: nextState, completedNow }
  })
}

export async function savePhoto(
  taskId: TaskId,
  photo: Blob,
): Promise<{ state: GameState; completedNow: boolean }> {
  try {
    return await writePhoto(taskId, photo)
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
    return writePhoto(taskId, photo, { bytes, type: photo.type })
  }
}

export function removePhoto(taskId: TaskId): Promise<GameState> {
  return runGameTransaction('readwrite', (state, _gameStore, photoStore) => {
    if (!state.photos[taskId]) return state
    const photos = { ...state.photos }
    delete photos[taskId]
    photoStore.delete(taskId)
    return { ...state, photos }
  })
}
