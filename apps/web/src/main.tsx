import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import '@/shared/i18n'
import { App } from '@/app/App'
import { UpdatePrompt } from '@/shared/node/UpdatePrompt'
import { bootstrap } from '@/shared/session/session'

async function start() {
  if (import.meta.env.VITE_MOCK === '1') {
    const { worker } = await import('@/shared/api/mocks/browser')
    await worker.start({ onUnhandledRequest: 'bypass' })
  }
  void bootstrap()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <UpdatePrompt />
      <App />
    </StrictMode>,
  )
}

void start()
