import { EVENT } from '../data/event'
import { TOTAL_TASKS } from '../data/game'

type Props = {
  onCollage: () => void
  onBack: () => void
}

const pieces = Array.from({ length: 16 }, (_, index) => index)

export function Finish({ onCollage, onBack }: Props) {
  return (
    <section className="screen finish-screen">
      <p className="event-label">{EVENT.citiesLabel}</p>
      <div className="finish-content">
        <div className="finish-art">
          <img className="screen-art" src={`${import.meta.env.BASE_URL}illustrations/celebration.svg`} alt="" />
          <div className="confetti" aria-hidden="true">
            {pieces.map((index) => <span key={index} />)}
          </div>
        </div>
        <h1 className="screen-title" tabIndex={-1} data-screen-heading>Все задания выполнены!</h1>
        <p className="finish-copy">{TOTAL_TASKS} новых знакомств. {TOTAL_TASKS} совместных фотографий.</p>
      </div>
      <div className="screen-actions">
        <button type="button" className="primary-button" onClick={onCollage}>Посмотреть коллаж</button>
        <button type="button" className="text-button" onClick={onBack}>Вернуться к карточке</button>
      </div>
    </section>
  )
}
