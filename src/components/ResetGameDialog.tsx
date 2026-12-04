import { useLayoutEffect, useRef, useState } from 'react'

export function ResetGameDialog({ onCancel, onReset }: {
  onCancel: () => void
  onReset: () => Promise<void>
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    cancel.current?.focus()
    return () => element?.close()
  }, [])

  async function reset() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await onReset()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сбросить игру. Попробуй ещё раз.')
      setBusy(false)
    }
  }

  return (
    <dialog
      className="task-dialog"
      ref={dialog}
      aria-labelledby="reset-title"
      aria-describedby="reset-description"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <div className="dialog-content" aria-busy={busy}>
        <h2 className="task-title" id="reset-title">Начать игру заново?</h2>
        <p id="reset-description">Карточка, прогресс и все фотографии этой игры будут удалены из браузера.</p>
        {error && <p className="notice notice-error" role="alert">{error}</p>}
        <div className="photo-actions">
          <button type="button" className="secondary-button" ref={cancel} disabled={busy} onClick={onCancel}>Отмена</button>
          <button type="button" className="danger-button" disabled={busy} onClick={() => void reset()}>
            {busy ? 'Сбрасываем игру…' : 'Удалить данные игры'}
          </button>
        </div>
      </div>
    </dialog>
  )
}
