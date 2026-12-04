import type { CSSProperties } from 'react'
import { EVENT } from '../data/event'
import { TOTAL_TASKS } from '../data/game'

type Props = {
  celebrate?: boolean
  onCollage: () => void
  onBack: () => void
}

const lanes = 30

const pieces = Array.from({ length: 180 }, (_, index) => {
  const lane = index % lanes
  const wave = Math.floor(index / lanes)
  const spin = 230 + (index * 43) % 360

  return {
    '--start': `${2 + lane * 3.25 + ((index * 17) % 10) * 0.22}%`,
    '--size': `${5 + (index * 7) % 5}px`,
    '--delay': `${wave * 95 + (index * 47) % 170}ms`,
    '--duration': `${1280 + (index * 191) % 980}ms`,
    '--drift': `${((index * 29) % 85) - 42}px`,
    '--spin': `${index % 2 === 0 ? spin : -spin}deg`,
  } as CSSProperties
})

export function Finish({ celebrate = true, onCollage, onBack }: Props) {
  return (
    <section className="screen finish-screen">
      <p className="event-label">{EVENT.citiesLabel}</p>
      <div className="finish-content">
        <div className="finish-art">
          <img className="screen-art" src={`${import.meta.env.BASE_URL}illustrations/celebration.svg`} alt="" />
        </div>
        <h1 className="screen-title" tabIndex={-1} data-screen-heading>Все задания выполнены!</h1>
        <p className="finish-copy">{TOTAL_TASKS} новых знакомств. {TOTAL_TASKS} совместных фотографий.</p>
      </div>
      <div className="screen-actions">
        <button type="button" className="primary-button" onClick={onCollage}>Посмотреть коллаж</button>
        <button type="button" className="text-button" onClick={onBack}>Вернуться к карточке</button>
      </div>
      {celebrate && (
        <div className="confetti" aria-hidden="true">
          {pieces.map((style, index) => <span key={index} style={style} />)}
        </div>
      )}
    </section>
  )
}
