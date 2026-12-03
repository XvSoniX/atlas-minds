import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('', { url: 'http://localhost:3000' })
global.window = dom.window
global.localStorage = dom.window.localStorage

const vite = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), server: { middlewareMode: true, hmr: false }, appType: 'custom' })
try {
  const { getAvailableClinics } = await vite.ssrLoadModule('@/features/clinician/components/OrgGate')
  const { responseMessage } = await vite.ssrLoadModule('@/services/api/response-message')
  const calls = []
  global.fetch = async (path) => {
    calls.push(path)
    const data = {
      '/api/v1/auth/organization-applications': [
        { id: 'managed', name: 'کلینیک مدیر', kind: 'CLINIC', status: 'APPROVED' },
        { id: 'pending', name: 'در انتظار', kind: 'CLINIC', status: 'PENDING' },
        { id: 'school', name: 'مدرسه', kind: 'SCHOOL', status: 'APPROVED' },
      ],
      '/api/v1/auth/clinic-memberships': [
        { clinicId: 'managed', status: 'ACTIVE' },
        { clinicId: 'member', status: 'ACTIVE' },
        { clinicId: 'terminated', status: 'TERMINATED' },
      ],
      '/api/v1/consulting/orgs/member': { id: 'member', name: 'کلینیک همکار' },
    }
    return path in data ? Response.json(data[path]) : Response.json({ detail: 'سرویس در دسترس نیست' }, { status: 503 })
  }
  assert.deepEqual(await getAvailableClinics(false, true, true), [{ id: 'managed', name: 'کلینیک مدیر' }, { id: 'member', name: 'کلینیک همکار' }])
  assert(!calls.includes('/api/v1/consulting/orgs/terminated'))
  assert.equal(calls.filter((path) => path === '/api/v1/consulting/orgs/member').length, 1)
  assert.deepEqual(await getAvailableClinics(false, false, false), [])
  await assert.rejects(getAvailableClinics(true, false, false), /سرویس در دسترس نیست/)
  assert.equal(await responseMessage(Response.json({ detail: [{ msg: 'فیلد نامعتبر است' }] }, { status: 422 })), 'فیلد نامعتبر است')
  assert.match(await responseMessage(new Response('', { status: 403 })), /اجازه/)
  console.log('Clinic selection and API error messages verified')
} finally {
  await vite.close()
}
