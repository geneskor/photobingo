import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { EVENT } from '../data/event'
import type { City } from '../types/game'

const options: readonly City[] = ['moscow', 'vyksa']

type Props = {
  city: City | null
  busy: boolean
  error: string | null
  onChoose: (city: City) => void
  onContinue: () => void
  onBack: () => void
}

export function ChooseCity({ city, busy, error, onChoose, onContinue, onBack }: Props) {
  return (
    <section className="screen city-screen">
      <ScreenHeader title={EVENT.title} backLabel="К приветствию" onBack={onBack} />
      <div className="city-content">
        <img className="screen-art" src={`${import.meta.env.BASE_URL}illustrations/route.svg`} alt="" />
        <h1 className="screen-title" id="city-heading" tabIndex={-1} data-screen-heading>Откуда ты?</h1>
        <div className="city-list" role="radiogroup" aria-labelledby="city-heading">
          {options.map((option) => (
            <label key={option} className={`city-option${city === option ? ' is-selected' : ''}`}>
              <input
                type="radio"
                className="visually-hidden"
                name="city"
                value={option}
                checked={city === option}
                onChange={() => onChoose(option)}
                aria-disabled={busy}
              />
              <Icon name="pin" />
              <span>{EVENT.cities[option]}</span>
              <span className="city-indicator" aria-hidden="true">
                {city === option && <Icon name="check" />}
              </span>
            </label>
          ))}
        </div>
      </div>
      <div className="screen-actions">
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <button type="button" className="primary-button" onClick={onContinue} disabled={!city || busy}>
          Продолжить
        </button>
      </div>
    </section>
  )
}
