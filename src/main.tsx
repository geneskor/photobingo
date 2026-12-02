import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/app.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    const worker = new URL('sw.js', document.baseURI)
    void navigator.serviceWorker.register(worker, { updateViaCache: 'none' }).catch((error: unknown) => {
      console.warn('Офлайн-кэш Фотобинго не удалось подготовить.', error)
    })
  }, { once: true })
}
