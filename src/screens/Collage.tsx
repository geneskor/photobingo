import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { useObjectUrl } from '../hooks/useObjectUrl'
import { generateCollage, saveCollage, type CollageResult } from '../services/collage'

type Props = {
  photos: readonly Blob[]
  photoLabels: readonly string[]
  updating: boolean
  loadError: string | null
  onRetryLoad: () => void
  backLabel: string
  onBack: () => void
  onBoard: () => void
}

type Preview = { photos: readonly Blob[] } & ({ result: CollageResult; error?: never } | { error: string; result?: never })

export function Collage({ photos, photoLabels, updating, loadError, onRetryLoad, backLabel, onBack, onBoard }: Props) {
  const [preview, setPreview] = useState<Preview | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [downloadOnly, setDownloadOnly] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const currentPreview = !updating && preview?.photos === photos ? preview : null
  const image = currentPreview?.result?.image
  const skipped = currentPreview?.result?.skipped ?? []
  const previewError = loadError ?? currentPreview?.error
  const previewUrl = useObjectUrl(image)

  useEffect(() => {
    if (updating || loadError || photos.length === 0) return

    const controller = new AbortController()

    void generateCollage(photos, controller.signal).then((result) => {
      if (!controller.signal.aborted) setPreview({ photos, result })
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setPreview({ photos, error: reason instanceof Error ? reason.message : 'Коллаж не удалось собрать. Попробуй ещё раз.' })
      }
    })

    return () => controller.abort()
  }, [photos, attempt, updating, loadError])

  async function save() {
    if (!image || !previewUrl || previewError || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      const outcome = await saveCollage(image, previewUrl, !downloadOnly)
      if (outcome === 'share-interrupted') setDownloadOnly(true)
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Не удалось сохранить коллаж. Попробуй ещё раз.')
    } finally {
      setSaving(false)
    }
  }

  function retry() {
    if (loadError) {
      onRetryLoad()
    } else {
      setPreview(null)
      setAttempt((current) => current + 1)
    }
  }

  let previewContent
  if (previewError) {
    previewContent = <p className="notice notice-error" role="alert">{previewError}</p>
  } else if (previewUrl) {
    previewContent = <img src={previewUrl} alt="Предпросмотр фотоколлажа" />
  } else if (skipped.length) {
    previewContent = <p className="notice">Замени или удали проблемные снимки, чтобы собрать коллаж.</p>
  } else if (updating) {
    previewContent = <p className="loading" role="status">Обновляем фотографии…</p>
  } else if (photos.length === 0) {
    previewContent = <p className="notice">Добавь фотографию в карточку, чтобы собрать коллаж.</p>
  } else {
    previewContent = <p className="loading" role="status">Собираем коллаж…</p>
  }

  return (
    <section className="screen collage-screen">
      <ScreenHeader title="Твой коллаж" backLabel={backLabel} onBack={onBack} heading />
      <div className="collage-preview">{previewContent}</div>
      {skipped.length > 0 && (
        <div className="notice" role="status">
          <p>{image ? 'Коллаж собран из доступных снимков. Часть фотографий не удалось открыть.' : 'Эти фотографии не удалось открыть.'}</p>
          <ul>{[...skipped].sort((a, b) => a - b).map((index) => <li key={index}>{photoLabels[index]}</li>)}</ul>
        </div>
      )}
      <div className="screen-actions collage-save-actions">
        {saveError && <p className="notice notice-error" role="alert">{saveError}</p>}
        {previewError ? (
          <button type="button" className="primary-button" onClick={retry}>
            Повторить
          </button>
        ) : (
          <button type="button" className="primary-button" onClick={() => void save()} disabled={!previewUrl || saving}>
            <Icon name="download" />
            {downloadOnly ? 'Скачать JPEG' : 'Сохранить фотографию'}
          </button>
        )}
      </div>
      <button type="button" className="text-button collage-back" onClick={onBoard}>Вернуться к игре</button>
    </section>
  )
}
