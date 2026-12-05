import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Icon } from '../components/Icon'
import { useObjectUrl } from '../hooks/useObjectUrl'
import { preparePhoto } from '../services/photos'

type Props = {
  prompt: string
  title: string
  photo?: Blob
  onSave: (photo: Blob) => Promise<void>
  onRemove: () => Promise<void>
  onClose: () => void
}

function openPicker(input: HTMLInputElement | null) {
  if (!input) return
  input.value = ''
  input.click()
}

export function Task({ prompt, title, photo, onSave, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const cancelRemoval = useRef<HTMLButtonElement>(null)
  const processing = useRef<AbortController | null>(null)
  const [picked, setPicked] = useState<Blob | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const url = useObjectUrl(preparing ? null : picked ?? photo)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => () => processing.current?.abort(), [])

  useLayoutEffect(() => {
    if (confirmRemoval) cancelRemoval.current?.focus()
  }, [confirmRemoval])

  async function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    if (!file || busy) return

    processing.current?.abort()
    const controller = new AbortController()
    processing.current = controller
    setPicked(null)
    setPreparing(true)
    setError(null)
    try {
      const prepared = await preparePhoto(file, controller.signal)
      if (!controller.signal.aborted) setPicked(prepared)
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Не удалось открыть выбранную фотографию.')
      }
    } finally {
      if (processing.current === controller) {
        processing.current = null
        setPreparing(false)
      }
    }
  }

  async function save() {
    if (!picked || preparing || busy) return
    setBusy('save')
    setError(null)
    try {
      await onSave(picked)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить фотографию. Попробуй ещё раз.')
    } finally {
      setBusy(null)
    }
  }

  async function remove() {
    if (busy) return
    setBusy('remove')
    setError(null)
    try {
      await onRemove()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось удалить фотографию. Попробуй ещё раз.')
      setBusy(null)
    }
  }

  return (
    <dialog
      className="task-dialog"
      ref={dialog}
      aria-labelledby="task-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <div className="dialog-content" aria-busy={!!busy}>
        <header className="dialog-header">
          <span>Задание</span>
          <button type="button" className="icon-button" autoFocus aria-label="Закрыть задание" onClick={onClose} disabled={!!busy}>
            <Icon name="x" />
          </button>
        </header>
        <p className="task-prompt">{prompt}</p>
        <h2 className="task-title" id="task-title">{title}</h2>
        <div className={`photo-preview${url ? ' has-photo' : ''}`}>
          {preparing ? (
            <div className="placeholder" role="status">Обрабатываем фото…</div>
          ) : url ? (
            <img
              src={url}
              alt={picked ? 'Предпросмотр выбранной фотографии' : 'Сохранённая фотография'}
              onError={() => {
                if (picked) setPicked(null)
                setError('Не удалось показать фотографию. Попробуй выбрать её снова.')
              }}
            />
          ) : <div className="placeholder"><Icon name="camera" /></div>}
        </div>
        <input ref={camera} className="photo-input" type="file" accept="image/*" capture="user" onChange={selectPhoto} hidden />
        <input ref={gallery} className="photo-input" type="file" accept="image/*,.heic,.heif" onChange={selectPhoto} hidden />
        {error && <p className="notice notice-error" role="alert">{error}</p>}

        {confirmRemoval ? (
          <div className="dialog-confirmation">
            <p>Удалить фотографию из этой клетки?</p>
            <div className="photo-actions">
              <button type="button" className="secondary-button" ref={cancelRemoval} onClick={() => setConfirmRemoval(false)} disabled={!!busy}>
                Отмена
              </button>
              <button type="button" className="danger-button" onClick={() => void remove()} disabled={!!busy}>
                {busy === 'remove' ? 'Удаляем…' : 'Удалить'}
              </button>
            </div>
          </div>
        ) : (
          <div className="photo-actions">
            {picked && (
              <button type="button" className="primary-button" onClick={() => void save()} disabled={!!busy}>
                <Icon name="check" />
                {busy === 'save' ? 'Сохраняем…' : 'Подтвердить фото'}
              </button>
            )}
            {(!photo || choosing || preparing || picked) ? (
              <>
                <button type="button" className={picked ? 'secondary-button' : 'primary-button'} onClick={() => openPicker(camera.current)} disabled={!!busy}>
                  <Icon name="camera" />
                  Сделать фото
                </button>
                <button type="button" className="secondary-button" onClick={() => openPicker(gallery.current)} disabled={!!busy}>
                  <Icon name="image" />
                  Выбрать из галереи
                </button>
                {photo && (
                  <button type="button" className="text-button" disabled={!!busy} onClick={() => {
                    processing.current?.abort()
                    processing.current = null
                    setPreparing(false)
                    setPicked(null)
                    setChoosing(false)
                    setError(null)
                  }}>
                    Отменить замену
                  </button>
                )}
              </>
            ) : (
              <>
                <button type="button" className="primary-button" onClick={() => setChoosing(true)}>
                  <Icon name="replace" />
                  Заменить фотографию
                </button>
                <button type="button" className="text-button delete-photo" onClick={() => setConfirmRemoval(true)}>
                  <Icon name="trash" />
                  Удалить фотографию
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </dialog>
  )
}
