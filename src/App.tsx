import { useEffect, useMemo, useRef, useState } from 'react'
import { EVENT, getTaskHeading } from './data/event'
import { getTaskText } from './data/game'
import { Board } from './screens/Board'
import { ChooseCity } from './screens/ChooseCity'
import { Collage } from './screens/Collage'
import { Finish } from './screens/Finish'
import { Task } from './screens/Task'
import { Welcome } from './screens/Welcome'
import { loadGame, removePhoto, saveCity, savePhoto, startGame } from './services/storage'
import type { City, GameState, TaskId } from './types/game'

type Screen = 'welcome' | 'city' | 'board' | 'collage' | 'finish'

function orderedPhotos(game: GameState | null): Blob[] {
  return game?.card?.taskIds.flatMap((id) => {
    const photo = game.photos[id]
    return photo ? [photo] : []
  }) ?? []
}

export default function App() {
  const [game, setGame] = useState<GameState | null>(null)
  const [screen, setScreen] = useState<Screen>('welcome')
  const [task, setTask] = useState<TaskId | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [initialError, setInitialError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [cityBusy, setCityBusy] = useState(false)
  const cityWrite = useRef(false)
  const shell = useRef<HTMLElement>(null)
  const previousScreen = useRef(screen)
  const photos = useMemo(() => orderedPhotos(game), [game])

  useEffect(() => {
    let active = true
    void loadGame().then((restored) => {
      if (!active) return
      setGame(restored)
      if (restored.card) setScreen('board')
    }).catch((reason: unknown) => {
      if (active) {
        setInitialError(reason instanceof Error ? reason.message : 'Не удалось открыть сохранённую игру.')
      }
    })
    return () => { active = false }
  }, [attempt])

  useEffect(() => {
    if (screen === previousScreen.current) return
    previousScreen.current = screen
    window.scrollTo(0, 0)
    shell.current?.querySelector<HTMLElement>('[data-screen-heading]')?.focus({ preventScroll: true })
  }, [screen])

  async function updateCity(city: City, createCard: boolean) {
    if (cityWrite.current) return
    cityWrite.current = true
    setCityBusy(true)
    setError(null)
    try {
      const updated = await (createCard ? startGame(city) : saveCity(city))
      setGame(updated)
      if (updated.card) setScreen('board')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить город. Попробуй ещё раз.')
    } finally {
      cityWrite.current = false
      setCityBusy(false)
    }
  }

  async function confirmPhoto(id: TaskId, photo: Blob) {
    const { state, completedNow } = await savePhoto(id, photo)
    setGame(state)
    setTask(null)
    if (completedNow) setScreen('finish')
  }

  async function deletePhoto(id: TaskId) {
    setGame(await removePhoto(id))
    setTask(null)
  }

  const card = game?.card
  const toBoard = () => setScreen('board')
  const toCollage = () => setScreen('collage')

  return (
    <main className="app-shell" ref={shell}>
      {!game ? (
        <section className="screen startup-screen">
          <p className="event-label">{EVENT.citiesLabel}</p>
          <h1 className="screen-title">{EVENT.title}</h1>
          {initialError ? <>
            <p className="notice notice-error" role="alert">{initialError}</p>
            <button type="button" className="primary-button" onClick={() => {
              setInitialError(null)
              setAttempt(attempt + 1)
            }}>
              Попробовать ещё раз
            </button>
          </> : <p className="loading" role="status">Открываем игру…</p>}
        </section>
      ) : (
        <>
          {screen === 'welcome' && <Welcome onStart={() => setScreen('city')} />}
          {screen === 'city' && (
            <ChooseCity
              city={game.selectedCity}
              busy={cityBusy}
              error={error}
              onBack={() => { if (!cityWrite.current) setScreen('welcome') }}
              onChoose={(city) => void updateCity(city, false)}
              onContinue={() => { if (game.selectedCity) void updateCity(game.selectedCity, true) }}
            />
          )}
          {screen === 'board' && card && <Board card={card} photos={game.photos} onTask={setTask} onCollage={toCollage} />}
          {screen === 'collage' && <Collage photos={photos} onBack={toBoard} />}
          {screen === 'finish' && <Finish onCollage={toCollage} onBack={toBoard} />}
          {card && task !== null && (
            <Task
              key={task}
              prompt={getTaskHeading(card.city)}
              title={getTaskText(task, card.instrument)}
              photo={game.photos[task]}
              onSave={(photo) => confirmPhoto(task, photo)}
              onRemove={() => deletePhoto(task)}
              onClose={() => setTask(null)}
            />
          )}
        </>
      )}
    </main>
  )
}
