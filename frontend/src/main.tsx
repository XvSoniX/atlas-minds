import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/index.css'
import { App } from '@/app/App'

const container = document.getElementById('root')

async function render() {
  if (!container) return

  if (import.meta.env.DEV && window.location.pathname === '/dev/report-samples') {
    const { default: ReportSamples } = await import('@/app/dev-panels/ReportSamples')
    createRoot(container).render(<StrictMode><ReportSamples /></StrictMode>)
    return
  }

  // Dev-only design preview lives outside the app router so it can mount the
  // panel routes in its own memory router with sample payloads.
  if (import.meta.env.DEV && window.location.pathname.startsWith('/dev/panels')) {
    const { default: DevPanels } = await import('@/app/dev-panels/DevPanels')
    createRoot(container).render(
      <StrictMode>
        <DevPanels />
      </StrictMode>,
    )
    return
  }

  if (import.meta.env.DEV && import.meta.env.VITE_ENABLE_PANEL_PREVIEW === 'true') {
    // While the gateway routes are still being registered, answer the panel endpoints from
    // the sample payloads whenever the real service is unreachable.
    const { installPreviewStubs } = await import('@/app/dev-panels/preview-data')
    installPreviewStubs({ auth: false, fallbackOnly: true })
  }

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

void render()
