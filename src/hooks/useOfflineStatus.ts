import { useEffect, useState } from 'react'

export function useOfflineStatus(): string {
  const available = import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext
  const [status, setStatus] = useState(!available
    ? 'Офлайн-режим доступен в собранной версии по HTTPS.'
    : navigator.serviceWorker.controller ? 'Игра готова к работе офлайн.' : 'Готовим офлайн-режим…')

  useEffect(() => {
    if (!available) return

    let active = true
    const serviceWorker = navigator.serviceWorker
    const timeout = window.setTimeout(() => {
      if (!serviceWorker.controller) setStatus('Офлайн-режим пока не готов. Проверь подключение.')
    }, 30_000)

    function updateStatus() {
      if (!serviceWorker.controller) return
      window.clearTimeout(timeout)
      setStatus('Игра готова к работе офлайн.')
    }

    serviceWorker.addEventListener('controllerchange', updateStatus)
    updateStatus()
    const worker = new URL('sw.js', document.baseURI)
    void serviceWorker.register(worker, { updateViaCache: 'none' }).catch(() => {
      if (active && !serviceWorker.controller) {
        window.clearTimeout(timeout)
        setStatus('Не удалось подготовить офлайн-режим. Открой игру с интернетом ещё раз.')
      }
    })

    return () => {
      active = false
      window.clearTimeout(timeout)
      serviceWorker.removeEventListener('controllerchange', updateStatus)
    }
  }, [available])

  return status
}
