import { EVENT } from '../data/event'

type Props = {
  onStart: () => void
}

export function Welcome({ onStart }: Props) {
  return (
    <section className="screen welcome-screen">
      <p className="event-label">{EVENT.citiesLabel}</p>
      <div className="welcome-cover">
        <img className="screen-art" src={`${import.meta.env.BASE_URL}illustrations/cover.svg`} alt="" />
        <h1 className="screen-title" tabIndex={-1} data-screen-heading>{EVENT.title}</h1>
      </div>
      <div className="screen-actions">
        <button type="button" className="primary-button" onClick={onStart}>Начать игру</button>
      </div>
    </section>
  )
}
