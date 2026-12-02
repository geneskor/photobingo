import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { useObjectUrl } from '../hooks/useObjectUrl'
import { generateCollage, saveCollage } from '../services/collage'

type Props = {
  photos: readonly Blob[]
  onBack: () => void
}

export function Collage({ photos, onBack }: Props) {
  const [image, setImage] = useState<Blob | null>(null)
  const [buildError, setBuildError] = useState<string | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const previewUrl = useObjectUrl(image)

  useEffect(() => {
    const controller = new AbortController()

    void generateCollage(photos, controller.signal).then((blob) => {
      if (!controller.signal.aborted) setImage(blob)
    }).catch(() => {
      if (!controller.signal.aborted) setBuildError('Коллаж не удалось собрать. Попробуй ещё раз.')
    })

    return () => controller.abort()
  }, [photos, attempt])

  async function save() {
    if (!image || !previewUrl || saving) return
    setSaving(true)
    setSaveError(null)
    try {
      await saveCollage(image, previewUrl)
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Не удалось сохранить коллаж. Попробуй ещё раз.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="screen collage-screen">
      <ScreenHeader title="Твой коллаж" backLabel="К игровой карточке" onBack={onBack} heading />
      <div className="collage-preview">
        {previewUrl ? <img src={previewUrl} alt="Предпросмотр фотоколлажа" /> :
          buildError ? <p className="notice notice-error" role="alert">{buildError}</p> :
          <p className="loading" role="status">Собираем коллаж…</p>}
      </div>
      <div className="screen-actions">
        {saveError && <p className="notice notice-error" role="alert">{saveError}</p>}
        {buildError ? (
          <button type="button" className="primary-button" onClick={() => {
            setBuildError(null)
            setAttempt(attempt + 1)
          }}>
            Повторить
          </button>
        ) : (
          <button type="button" className="primary-button" onClick={() => void save()} disabled={!previewUrl || saving}>
            <Icon name="download" />
            Сохранить фотографию
          </button>
        )}
        <button type="button" className="text-button" onClick={onBack}>Вернуться к игре</button>
      </div>
    </section>
  )
}
