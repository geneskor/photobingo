import { Component, type ReactNode } from 'react'
import { EVENT } from '../data/event'

export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <main className="app-shell">
        <section className="screen startup-screen">
          <h1 className="screen-title">{EVENT.title}</h1>
          <p className="notice notice-error" role="alert">Произошла ошибка. Перезагрузи игру, чтобы продолжить.</p>
          <button type="button" className="primary-button" onClick={() => window.location.reload()}>Перезагрузить игру</button>
        </section>
      </main>
    )
  }
}
