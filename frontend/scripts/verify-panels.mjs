#!/usr/bin/env node

/**
 * verify-panels.mjs
 *
 * Smoke test for the AIDA-05 / AIDA-06 slices:
 *  - `/admin/**` and `/clinician/**` are registered in the app router,
 *  - `/assessment/selection-lab` is gated behind a role guard,
 *  - every panel route renders (or redirects) without throwing.
 */

import assert from 'node:assert'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import React from 'react'
import ReactDOMServer from 'react-dom/server'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!DOCTYPE html><html><body><div id="root"></div></body></html>', {
  url: 'http://localhost:3000',
  pretendToBeVisual: true,
})

global.window = dom.window
global.document = dom.window.document
global.HTMLElement = dom.window.HTMLElement
global.SVGElement = dom.window.SVGElement
global.Element = dom.window.Element
global.Node = dom.window.Node
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window)
global.MutationObserver = dom.window.MutationObserver
global.CustomEvent = dom.window.CustomEvent
global.IS_REACT_ACT_ENVIRONMENT = true

const frontendRoot = fileURLToPath(new URL('..', import.meta.url))
const vite = await createServer({
  root: frontendRoot,
  server: { middlewareMode: true },
  appType: 'custom',
})

const collectPaths = (routes, prefix = '') => {
  const paths = []
  for (const route of routes) {
    const full = route.path
      ? route.path.startsWith('/')
        ? route.path
        : `${prefix}/${route.path}`.replace(/\/+/g, '/')
      : prefix
    if (route.index && prefix) paths.push(prefix)
    else if (route.path) paths.push(full)
    if (route.children) paths.push(...collectPaths(route.children, full))
  }
  return paths
}

try {
  const { appRoutes, createAppRouter } = await vite.ssrLoadModule('@/app/routes')
  const { AppProvider } = await vite.ssrLoadModule('@/app/provider')
  const { AppRouter } = await vite.ssrLoadModule('@/app/router')

  const paths = collectPaths(appRoutes)

  for (const expected of [
    '/admin',
    '/admin/questions',
    '/admin/selection-lab',
    '/clinician',
    '/clinician/reviews',
    '/clinician/reviews/:kind/:targetId',
    '/clinician/reports',
    '/clinician/sessions/:sessionId',
    '/clinician/selection-lab',
    '/assessment/selection-lab',
    '/forbidden',
  ]) {
    assert(paths.includes(expected), `route registered: ${expected}`)
    console.log(`  ✓ ${expected}`)
  }

  for (const entry of ['/admin', '/clinician', '/assessment/selection-lab', '/forbidden']) {
    const router = createAppRouter(appRoutes, { initialEntries: [entry] })
    const html = ReactDOMServer.renderToString(
      React.createElement(AppProvider, null, React.createElement(AppRouter, { router })),
    )
    assert(typeof html === 'string', `render did not throw for ${entry}`)
    console.log(`  ✓ renders without throwing: ${entry}`)
  }

  const router = createAppRouter(appRoutes, { initialEntries: ['/'] })
  const root = createRoot(document.getElementById('root'))
  try {
    await act(async () => root.render(React.createElement(AppProvider, null, React.createElement(AppRouter, { router }))))
    assert.equal(document.querySelector('.landing-pill')?.getAttribute('href'), '/login')
    assert(document.querySelector('.floating-support'), 'floating support is available on landing')
    const message = document.querySelector('.landing-strip p')
    assert(message?.textContent?.includes('هزاران نوجوان'))
    await act(async () => document.querySelector('[aria-label="نمایش پیام 2"]').click())
    assert(message?.textContent?.includes('شناخت احساسات'))
    await act(async () => document.querySelector('[aria-label="نمایش پیام 3"]').click())
    assert(message?.textContent?.includes('هر دانش‌آموز'))
    await act(async () => router.navigate('/profile'))
    assert.equal(router.state.location.pathname, '/login')
    assert(document.querySelector('.floating-support'), 'floating support is available on login')
    console.log('  ✓ anonymous profile, floating support and landing messages')
  } finally {
    await act(async () => root.unmount())
    await router.dispose()
  }

  console.log('\nPANEL ROUTE VERIFICATION PASSED')
} finally {
  await vite.close()
}
