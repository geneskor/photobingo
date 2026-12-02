import { Icon } from './Icon'

type Props = {
  title: string
  backLabel: string
  onBack: () => void
  heading?: boolean
}

export function ScreenHeader({ title, backLabel, onBack, heading }: Props) {
  return (
    <header className="screen-header">
      <button className="icon-button" type="button" onClick={onBack} aria-label={backLabel}>
        <Icon name="arrow-left" />
      </button>
      {heading
        ? <h1 className="screen-title" tabIndex={-1} data-screen-heading>{title}</h1>
        : <span className="wordmark">{title}</span>}
    </header>
  )
}
