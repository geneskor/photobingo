import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { Icon } from '../components/Icon'
import { useObjectUrl } from '../hooks/useObjectUrl'
import { PHOTO_TIMEOUT, PHOTO_TIMEOUT_MESSAGE, preparePhoto, validatePhoto, validatePhotoDimensions } from '../services/photos'

type Props = {
  prompt: string
  title: string
  photo?: Blob
  onSave: (photo: Blob) => Promise<void>
  onRemove: () => Promise<void>
  onClose: () => void
}

export function Task({ prompt, title, photo, onSave, onRemove, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const gallery = useRef<HTMLInputElement>(null)
  const cancelRemoval = useRef<HTMLButtonElement>(null)
  const processing = useRef<AbortController | null>(null)
  const [picked, setPicked] = useState<File | null>(null)
  const [decoded, setDecoded] = useState<File | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [confirmRemoval, setConfirmRemoval] = useState(false)
  const [busy, setBusy] = useState<'save' | 'remove' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const url = useObjectUrl(picked ?? photo)

  useLayoutEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])

  useEffect(() => () => processing.current?.abort(), [])

  useEffect(() => {
    if (!picked || picked === decoded) return

    const timer = window.setTimeout(() => {
      setPicked(null)
      setError(PHOTO_TIMEOUT_MESSAGE)
    }, PHOTO_TIMEOUT)
    return () => window.clearTimeout(timer)
  }, [picked, decoded])

  useLayoutEffect(() => {
    if (confirmRemoval) cancelRemoval.current?.focus()
  }, [confirmRemoval])

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return

    setError(null)
    try {
      validatePhoto(file)
      setDecoded(null)
      setPicked(file)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось открыть выбранную фотографию.')
    }
  }

  async function save() {
    if (!picked || picked !== decoded || busy) return
    const controller = new AbortController()
    processing.current = controller
    setBusy('save')
    setError(null)
    try {
      const photo = await preparePhoto(picked, controller.signal)
      if (!controller.signal.aborted) await onSave(photo)
    } catch (reason) {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : 'Не удалось сохранить фотографию. Попробуй ещё раз.')
      }
    } finally {
      if (!controller.signal.aborted) setBusy(null)
      processing.current = null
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
          {url ? (
            <img
              src={url}
              alt={picked ? 'Предпросмотр выбранной фотографии' : 'Сохранённая фотография'}
              onLoad={(event) => {
                if (!picked) return
                const { naturalWidth, naturalHeight } = event.currentTarget
                try {
                  validatePhotoDimensions(naturalWidth, naturalHeight)
                  setDecoded(picked)
                } catch (reason) {
                  setPicked(null)
                  setError(reason instanceof Error ? reason.message : 'Не удалось открыть выбранную фотографию.')
                }
              }}
              onError={() => {
                if (picked) {
                  setPicked(null)
                  setDecoded(null)
                }
                setError('Не удалось открыть фотографию. Выбери другой файл, например JPEG или PNG.')
              }}
            />
          ) : <div className="placeholder"><Icon name="camera" /></div>}
        </div>
        <input ref={camera} className="photo-input" type="file" accept="image/*" capture="user" onChange={selectPhoto} hidden />
        <input ref={gallery} className="photo-input" type="file" accept="image/*" onChange={selectPhoto} hidden />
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
              <button type="button" className="primary-button" onClick={() => void save()} disabled={!!busy || picked !== decoded}>
                <Icon name="check" />
                {busy === 'save' ? 'Сохраняем…' : 'Подтвердить фото'}
              </button>
            )}
            {(!photo || choosing || picked) ? (
              <>
                <button type="button" className={picked ? 'secondary-button' : 'primary-button'} onClick={() => camera.current?.click()} disabled={!!busy}>
                  <Icon name="camera" />
                  Сделать фото
                </button>
                <button type="button" className="secondary-button" onClick={() => gallery.current?.click()} disabled={!!busy}>
                  <Icon name="image" />
                  Выбрать из галереи
                </button>
                {photo && (
                  <button type="button" className="text-button" disabled={!!busy} onClick={() => {
                    setPicked(null)
                    setDecoded(null)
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
