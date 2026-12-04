import { useEffect, useMemo, useRef, useState } from 'react'
import { ResetGameDialog } from './components/ResetGameDialog'
import { EVENT, getTaskHeading } from './data/event'
import { getProgress, getTaskText, TOTAL_TASKS } from './data/game'
import { useGameNavigation, type GameRoute } from './hooks/useGameNavigation'
import { useOfflineStatus } from './hooks/useOfflineStatus'
import { Board } from './screens/Board'
import { ChooseCity } from './screens/ChooseCity'
import { Collage } from './screens/Collage'
import { Finish } from './screens/Finish'
import { Task } from './screens/Task'
import { Welcome } from './screens/Welcome'
import { loadGame, removePhoto, resetGame, saveCity, savePhoto, startGame } from './services/storage'
import type { City, GameState, TaskId } from './types/game'

function latestGame(current: GameState | null, incoming: GameState): GameState {
  return current && current.revision >= incoming.revision ? current : incoming
}

function orderedPhotos(game: GameState | null) {
  const photos: Blob[] = []
  const labels: string[] = []
  if (game?.card) {
    for (const id of game.card.taskIds) {
      const photo = game.photos[id]
      if (!photo) continue
      photos.push(photo)
      labels.push(getTaskText(id, game.card.instrument))
    }
  }
  return { photos, labels }
}

function canShowRoute(game: GameState, route: GameRoute): boolean {
  if (!game.card) return route.screen === 'welcome' || route.screen === 'city'
  switch (route.screen) {
    case 'welcome':
    case 'city':
      return false
    case 'task':
      return game.card.taskIds.includes(route.taskId)
    case 'finish':
      return getProgress(game.photos) === TOTAL_TASKS
    default:
      return true
  }
}

export default function App() {
  const [game, setGame] = useState<GameState | null>(null)
  const [cityError, setCityError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [retrying, setRetrying] = useState(false)
  const [announcedRevision, setAnnouncedRevision] = useState(0)
  const [cityBusy, setCityBusy] = useState(false)
  const cityWrite = useRef(false)
  const gameChannel = useRef<BroadcastChannel | null>(null)
  const shell = useRef<HTMLElement>(null)

  const { entry, current, navigate, back } = useGameNavigation()
  const offlineStatus = useOfflineStatus()
  const { photos, labels } = useMemo(() => orderedPhotos(game), [game])
  const card = game?.card
  const updating = retrying || (!!game && game.revision < announcedRevision)
  const fallback = card ? 'board' : 'welcome'
  const finishNeedsRefresh = entry.route.screen === 'finish' && updating && !!loadError
  const valid = !!game && game.round === entry.round && canShowRoute(game, entry.route) && !finishNeedsRefresh
  const screen = valid ? entry.route.screen : fallback
  const taskId = entry.route.screen === 'task' ? entry.route.taskId : null
  const collageFromFinish = entry.route.screen === 'collage' && entry.route.fromFinish
  const primaryScreen = screen === 'task' || screen === 'reset' ? 'board' : screen
  const previousScreen = useRef(primaryScreen)

  useEffect(() => {
    let active = true
    let read = 0
    const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('photobingo-game') : null
    gameChannel.current = channel

    function refresh() {
      const request = ++read
      void loadGame().then((restored) => {
        if (!active || request !== read) return
        setRetrying(false)
        setLoadError(null)
        setGame((existing) => latestGame(existing, restored))
      }).catch((reason: unknown) => {
        if (active && request === read) {
          setRetrying(false)
          setLoadError(reason instanceof Error ? reason.message : 'Не удалось открыть сохранённую игру.')
        }
      })
    }

    function receiveUpdate({ data }: MessageEvent<unknown>) {
      if (typeof data !== 'number' || !Number.isSafeInteger(data)) return
      setAnnouncedRevision((known) => Math.max(known, data))
      refresh()
    }

    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') refresh()
    }

    function refreshAfterRestore(event: PageTransitionEvent) {
      if (event.persisted) refresh()
    }

    channel?.addEventListener('message', receiveUpdate)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refreshAfterRestore)
    document.addEventListener('visibilitychange', refreshWhenVisible)
    refresh()

    return () => {
      active = false
      gameChannel.current = null
      channel?.close()
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refreshAfterRestore)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [attempt])

  useEffect(() => {
    if (game && !valid) {
      navigate({ screen: fallback }, game.round, entry.round === game.round ? 'replace' : 'root')
    }
  }, [entry.round, fallback, game, navigate, valid])

  useEffect(() => {
    if (primaryScreen === previousScreen.current) return
    previousScreen.current = primaryScreen
    window.scrollTo(0, 0)
    shell.current?.querySelector<HTMLElement>('[data-screen-heading]')?.focus({ preventScroll: true })
  }, [primaryScreen])

  function retryLoad() {
    setLoadError(null)
    setRetrying(true)
    setAttempt((value) => value + 1)
  }

  function applySavedGame(updated: GameState) {
    setLoadError(null)
    setGame((existing) => latestGame(existing, updated))
    gameChannel.current?.postMessage(updated.revision)
  }

  async function updateCity(city: City, createCard: boolean) {
    if (!game || cityWrite.current) return
    cityWrite.current = true
    setCityBusy(true)
    setCityError(null)
    try {
      const updated = await (createCard ? startGame(city, game.round) : saveCity(city, game.round))
      applySavedGame(updated)
      if (updated.card && current.current === entry) navigate({ screen: 'board' }, updated.round, 'replace')
    } catch (reason) {
      setCityError(reason instanceof Error ? reason.message : 'Не удалось сохранить город. Попробуй ещё раз.')
    } finally {
      cityWrite.current = false
      setCityBusy(false)
    }
  }

  async function confirmPhoto(id: TaskId, photo: Blob, round: number) {
    const { state, completedNow } = await savePhoto(round, id, photo)
    applySavedGame(state)
    if (current.current !== entry) return
    if (completedNow) navigate({ screen: 'finish', celebrate: true }, round, 'replace')
    else back({ screen: 'board' }, round)
  }

  async function deletePhoto(id: TaskId, round: number) {
    applySavedGame(await removePhoto(round, id))
    if (current.current === entry) back({ screen: 'board' }, round)
  }

  async function confirmReset(round: number) {
    const cleared = await resetGame(round)
    applySavedGame(cleared)
    setCityError(null)
    navigate({ screen: 'welcome' }, cleared.round, 'root')
  }

  return (
    <main className="app-shell" ref={shell}>
      {!game ? (
        <section className="screen startup-screen">
          <p className="event-label">{EVENT.citiesLabel}</p>
          <h1 className="screen-title">{EVENT.title}</h1>
          {loadError ? <>
            <p className="notice notice-error" role="alert">{loadError}</p>
            <button type="button" className="primary-button" onClick={retryLoad}>Попробовать ещё раз</button>
          </> : <p className="loading" role="status">Открываем игру…</p>}
        </section>
      ) : (
        <>
          {screen === 'welcome' && <Welcome onStart={() => navigate({ screen: 'city' }, game.round)} />}
          {screen === 'city' && (
            <ChooseCity
              city={game.selectedCity}
              busy={cityBusy}
              error={cityError}
              onBack={() => { if (!cityWrite.current) back({ screen: 'welcome' }, game.round) }}
              onChoose={(city) => void updateCity(city, false)}
              onContinue={() => { if (game.selectedCity) void updateCity(game.selectedCity, true) }}
            />
          )}
          {primaryScreen === 'board' && card && (
            <Board
              card={card}
              photos={game.photos}
              loadError={loadError}
              updating={updating}
              offlineStatus={offlineStatus}
              onRetryLoad={retryLoad}
              onTask={(id) => navigate({ screen: 'task', taskId: id }, game.round)}
              onCollage={() => navigate({ screen: 'collage', fromFinish: false }, game.round)}
              onReset={() => navigate({ screen: 'reset' }, game.round)}
            />
          )}
          {screen === 'collage' && entry.route.screen === 'collage' && (
            <Collage
              photos={photos}
              photoLabels={labels}
              updating={updating}
              loadError={loadError}
              onRetryLoad={retryLoad}
              backLabel={collageFromFinish ? 'К поздравлению' : 'К игровой карточке'}
              onBack={() => back({ screen: 'board' }, game.round)}
              onBoard={() => back({ screen: 'board' }, game.round, collageFromFinish ? 2 : 1)}
            />
          )}
          {screen === 'finish' && entry.route.screen === 'finish' && (
            <Finish
              celebrate={entry.route.celebrate}
              onCollage={() => navigate({ screen: 'collage', fromFinish: true }, game.round)}
              onBack={() => back({ screen: 'board' }, game.round)}
            />
          )}
          {screen === 'task' && card && taskId !== null && (
            <Task
              key={taskId}
              prompt={getTaskHeading(card.city)}
              title={getTaskText(taskId, card.instrument)}
              photo={game.photos[taskId]}
              onSave={(photo) => confirmPhoto(taskId, photo, game.round)}
              onRemove={() => deletePhoto(taskId, game.round)}
              onClose={() => back({ screen: 'board' }, game.round)}
            />
          )}
          {screen === 'reset' && (
            <ResetGameDialog
              onCancel={() => back({ screen: 'board' }, game.round)}
              onReset={() => confirmReset(game.round)}
            />
          )}
        </>
      )}
    </main>
  )
}
