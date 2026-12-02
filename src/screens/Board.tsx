import { Icon } from '../components/Icon'
import { EVENT, getTaskHeading } from '../data/event'
import { TOTAL_TASKS, getProgress, getTaskText } from '../data/game'
import { useObjectUrl } from '../hooks/useObjectUrl'
import type { GameCard, GameState, TaskId } from '../types/game'

type Props = {
  card: GameCard
  photos: GameState['photos']
  onTask: (taskId: TaskId) => void
  onCollage: () => void
}

function Cell({ photo, text, onOpen }: { photo?: Blob; text: string; onOpen: () => void }) {
  const url = useObjectUrl(photo)

  return (
    <button
      type="button"
      className={`bingo-cell${photo ? ' is-filled' : ''}`}
      aria-label={photo ? `Открыть фото. ${text}` : text}
      onClick={onOpen}
    >
      {photo ? (url && <img className="cell-photo" src={url} alt="" draggable={false} />) : (
        <>
          <Icon name="camera" />
          <span className="cell-text">{text}</span>
        </>
      )}
    </button>
  )
}

export function Board({ card, photos, onTask, onCollage }: Props) {
  const progress = getProgress(photos)

  return (
    <section className="screen board-screen">
      <header className="board-header">
        <p className="event-label">{EVENT.citiesLabel}</p>
        <h1 className="screen-title" tabIndex={-1} data-screen-heading>{EVENT.title}</h1>
      </header>
      <div className="progress-panel">
        <div className="progress-meta">
          <span className="progress-label" id="progress-label">Твой прогресс</span>
          <span className="progress-value" role="status">{progress} / {TOTAL_TASKS}</span>
        </div>
        <progress className="progress-bar" aria-labelledby="progress-label" value={progress} max={TOTAL_TASKS} />
      </div>
      <h2 className="board-prompt" id="board-prompt">{getTaskHeading(card.city)}</h2>
      <div className="bingo-grid" role="group" aria-labelledby="board-prompt">
        {card.taskIds.map((id) => (
          <Cell key={id} text={getTaskText(id, card.instrument)} photo={photos[id]} onOpen={() => onTask(id)} />
        ))}
      </div>
      <div className="screen-actions">
        <button type="button" className="primary-button" onClick={onCollage} disabled={progress === 0}>
          <Icon name="download" />
          Скачать коллаж
        </button>
      </div>
    </section>
  )
}
