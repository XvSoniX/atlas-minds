/**
 * Dev-only design preview: `/dev/panels/admin`, `/dev/panels/clinician`, ...
 *
 * `main.tsx` mounts this module directly (outside the app router) when the URL
 * starts with `/dev/panels`, so the real panel routes can run in their own
 * memory router with the sample payloads from `preview-data.ts`.
 */
import { useMemo } from 'react'
import { createMemoryRouter } from 'react-router'
import { AppProvider } from '../provider'
import { AppRouter } from '../router'
import { appRoutes } from '../routes'
import { installPreviewStubs } from './preview-data'
import './dev-panels.css'

// Must run before the previewed route mounts and starts fetching.
installPreviewStubs()

const BASE = '/dev/panels'

function readTarget() {
  const rest = window.location.pathname.slice(BASE.length).replace(/^\/+/, '')
  return `/${rest || 'admin'}`
}

export default function DevPanels() {
  const target = readTarget()
  const router = useMemo(
    () => createMemoryRouter(appRoutes, { initialEntries: [target] }),
    [target],
  )

  return (
    <>
      <AppProvider>
        <AppRouter router={router} />
      </AppProvider>
      <div className="dev-panels-bar" dir="rtl">
        <strong>پیش‌نمایش طراحی</strong>
        <span>داده‌ی نمونه — فقط در حالت توسعه</span>
        <nav>
          <a href="/dev/panels/home">خانه</a>
          <a href="/dev/panels/profile">پروفایل</a>
          <a href="/dev/panels/admin">پنل ادمین</a>
          <a href="/dev/panels/clinician">میزکار مشاور</a>
        </nav>
      </div>
    </>
  )
}
